// Reads a Google document into chapters and scenes, and builds the requests
// that add headings and change text. Pure functions, no network.
//
// Layout of a document: one tab per chapter, one "Heading 2" per scene, the
// text below it. Positions are counted in UTF-16 units, like JavaScript does.

import { align, BREAK, GAP, isBreak, join, runs, split, tidy } from '../../public/js/prose.js';

const HEADING = 'HEADING_2';
const NOT_TEXT = new Set(['TITLE', 'SUBTITLE', 'HEADING_1']);

/** All tabs in the order the author sees them, nested ones included. */
export function readTabs(doc) {
  const out = [];
  const walk = (tabs, depth) => { for (const t of tabs || []) { out.push(readTab(t, depth)); walk(t.childTabs, depth + 1); } };
  walk(doc.tabs, 0);
  return out;
}

function readTab(t, depth) {
  const blocks = [];
  const add = (content, top) => {
    for (const el of content || []) {
      if (el.paragraph) {
        const w = words(el.paragraph.elements), style = el.paragraph.paragraphStyle?.namedStyleType || 'NORMAL_TEXT';
        blocks.push({ at: blocks.length, start: el.startIndex ?? 0, end: el.endIndex, style, head: el.paragraph.paragraphStyle?.headingId || '', ...w, top, simple: w.simple && top && !el.paragraph.positionedObjectIds?.length && style !== HEADING && !NOT_TEXT.has(style) });
      } else if (el.table) for (const r of el.table.tableRows || []) for (const c of r.tableCells || []) add(c.content, false);
      // Something that is not text, such as a section break in the middle
      else if (blocks.length) blocks.push({ at: blocks.length, start: el.startIndex ?? 0, end: el.endIndex, style: 'OTHER', head: '', text: '', raw: '', simple: false, top });
    }
  };
  const body = t.documentTab?.body?.content || [];
  add(body, true);
  const sections = [];
  let now = { head: '', title: '', paras: [], blocks: [] };
  sections.push(now);
  for (const b of blocks) {
    if (b.style === HEADING && b.plain.trim()) { now = { head: b.head, title: b.plain.trim().replace(/\s+/g, ' '), start: b.start, end: b.end, raw: b.raw, paras: [], blocks: [] }; sections.push(now); continue; }
    now.blocks.push(b);
    if (!NOT_TEXT.has(b.style) && b.text) now.paras.push(b);
  }
  // Places where a top-level paragraph ends: only there can a new one be appended
  const ends = new Set(body.filter((el) => el.paragraph).map((el) => el.endIndex));
  return { id: t.tabProperties.tabId, title: t.tabProperties.title || '', depth, index: t.tabProperties.index ?? 0, end: body.at(-1)?.endIndex ?? 2, last: blocks.at(-1), ends, blocks, sections: sections.map((s) => ({ ...s, text: s.paras.map((p) => p.text).join(GAP) })) };
}

/**
 * text: the paragraph as Federwerk stores it, without suggestions nobody
 * accepted yet. raw is what counts for positions, marks are the bold and
 * italic characters in it. simple: nothing in here but words.
 */
function words(elements = []) {
  const list = [], marks = [];
  let raw = '', simple = true;
  for (const e of elements) {
    const c = e.textRun?.content ?? '', style = e.textRun?.textStyle || {}, bits = (style.italic ? 1 : 0) + (style.bold ? 2 : 0);
    raw += c;
    for (let i = 0; i < c.length; i++) marks.push(bits);
    if (!e.textRun || e.textRun.suggestedInsertionIds?.length || e.textRun.suggestedDeletionIds?.length) simple = false;
    if (e.textRun?.suggestedInsertionIds?.length) continue;
    // The last line end belongs to the paragraph; others inside it are \v
    const own = e.person?.personProperties?.name || e.richLink?.richLinkProperties?.title || (e === elements.at(-1) ? c.replace(/\n$/, '') : c);
    list.push({ t: own.replace(/\u000b/g, '\n'), i: !!style.italic, b: !!style.bold });
  }
  const plain = list.map((r) => r.t).join('');
  return { plain, text: isBreak(plain) ? BREAK : tidy(join(list)).replace(/\n{2,}/g, '\n').trim(), raw: raw.replace(/\n$/, ''), marks, simple };
}

const oneLine = (s) => String(s || '').replace(/[\u0000-\u001f\u007f\ue000-\uf8ff]+/g, ' ').replace(/\s+/g, ' ').trim();
export const headingOf = (scene) => oneLine(scene.title) || 'Ohne Titel';
/** Tab titles stay short; Google refuses very long ones. */
export const tabTitle = (no, chapter) => { const t = `${no}. ${oneLine(chapter.title) || 'Ohne Titel'}`; return t.length > 50 ? t.slice(0, 49).trimEnd() + '…' : t; };

/** What Google gets for a stored paragraph: characters, and which of them are bold or italic. */
function rawOf(par) {
  let raw = '';
  const marks = [];
  for (const r of isBreak(par) ? [{ t: BREAK }] : runs(par)) {
    const t = r.t.replace(/[\u0000-\u0008\u000b-\u001f\ue000-\uf8ff]/g, '').replace(/\n/g, '\u000b');
    raw += t;
    for (let i = 0; i < t.length; i++) marks.push((r.i ? 1 : 0) + (r.b ? 2 : 0));
  }
  return { raw, marks };
}
/** Spaces and tabs around a paragraph are the author's way to indent, so they stay. */
function framed({ raw, marks }, old) {
  const lead = /^\s*/.exec(old)[0], tail = old.trim() ? /\s*$/.exec(old)[0] : '';
  return { raw: lead + raw + tail, marks: [...Array(lead.length).fill(0), ...marks, ...Array(tail.length).fill(0)] };
}
/** Requests that make characters bold or italic. from[i] is what they are now, or -1 if nobody knows. */
function styleRequests(tab, start, marks, from) {
  const out = [];
  for (let i = 0; i < marks.length;) {
    let j = i + 1;
    while (j < marks.length && marks[j] === marks[i] && (from[j] !== marks[j]) === (from[i] !== marks[i])) j++;
    if (from[i] !== marks[i]) out.push({ updateTextStyle: { textStyle: { italic: !!(marks[i] & 1), bold: !!(marks[i] & 2) }, fields: 'bold,italic', range: { startIndex: start + i, endIndex: start + j, tabId: tab.id } } });
    i = j;
  }
  return out;
}

/**
 * Requests that add headings (and text Federwerk already has) for new scenes.
 * adds: [{ title, text, before }], before is the position of the next heading
 * in this tab, or null for the end. Works from bottom to top, so positions
 * stay valid.
 */
export function insertRequests(tab, adds) {
  const spots = new Map();
  for (const a of adds) { const k = a.before ?? Infinity; spots.set(k, [...(spots.get(k) || []), a]); }
  const out = [];
  for (const [before, list] of [...spots].sort((a, b) => b[0] - a[0])) {
    let index, lead = '\n', tail = '';
    if (before === Infinity) { index = tab.end - 1; if (!tab.last?.raw) lead = ''; } else if (before > 1 && tab.ends.has(before)) index = before - 1; else { index = before; lead = ''; tail = '\n'; }
    let text = '';
    const heads = [], bodies = [], styles = [];
    list.forEach((a, i) => {
      if (i || lead) text += '\n';
      const title = oneLine(a.title), body = split(tidy(a.text)).map(rawOf);
      heads.push([index + text.length, index + text.length + title.length + 1]);
      text += title + '\n';
      const from = index + text.length;
      body.forEach((p, k) => { if (k) text += '\n'; styles.push(...styleRequests(tab, index + text.length, p.marks, p.marks.map(() => 0))); text += p.raw; });
      bodies.push([from, index + text.length + 1]);
    });
    text += tail;
    const range = ([startIndex, endIndex]) => ({ startIndex, endIndex, tabId: tab.id });
    out.push({ insertText: { text, location: { index, tabId: tab.id } } });
    out.push({ updateTextStyle: { textStyle: {}, fields: '*', range: range([heads[0][0], bodies.at(-1)[1] - 1]) } });
    for (const b of bodies) out.push({ updateParagraphStyle: { paragraphStyle: { namedStyleType: 'NORMAL_TEXT' }, fields: 'namedStyleType', range: range(b) } });
    for (const h of heads) out.push({ updateParagraphStyle: { paragraphStyle: { namedStyleType: HEADING }, fields: 'namedStyleType', range: range(h) } });
    out.push(...styles);
  }
  return out;
}

/** Requests that give headings a new title. The paragraph itself stays, so its id does too. */
export function renameRequests(tab, renames) {
  return [...renames].sort((a, b) => b.section.start - a.section.start).flatMap(({ section, title }) => [
    { insertText: { text: title, location: { index: section.start, tabId: tab.id } } },
    ...(section.raw.length ? [{ deleteContentRange: { range: { startIndex: section.start + title.length, endIndex: section.start + title.length + section.raw.length, tabId: tab.id } } }] : []),
  ]);
}

/**
 * Requests that turn the text of a scene into target, touching only what is
 * different: a corrected word keeps the comments and colours around it. paras
 * are the paragraphs the scene has in this tab, section is where new ones go.
 * locked is true if something could not be changed, such as a table.
 */
export function textRequests(tab, section, paras, target) {
  const rows = split(target), hit = align(paras.map((p) => p.text), rows), hunks = [], out = [];
  let locked = false;
  for (let i = 0, j = 0; ;) {
    let k = i;
    while (k < paras.length && hit[k] < 0) k++;
    const to = k < paras.length ? hit[k] : rows.length;
    if (k > i || to > j) hunks.push([i, k, j, to]);
    if (k >= paras.length) break;
    i = k + 1; j = to + 1;
  }
  // Does this author leave an empty line between paragraphs?
  let empty = 0, tight = 0;
  for (let i = 1; i < paras.length; i++) if (paras[i].at - paras[i - 1].at > 1) empty++; else tight++;
  const gap = empty > tight ? '\n\n' : '\n';
  const at = (startIndex, endIndex) => ({ startIndex, endIndex, tabId: tab.id });

  for (const [i, k, j, to] of hunks.reverse()) {
    const pairs = Math.min(k - i, to - j);
    if (k - i > pairs) remove(paras.slice(i + pairs, k), paras[k]);
    if (to - j > pairs) insert(rows.slice(j + pairs, to), pairs ? paras[i + pairs - 1] : paras[i - 1], paras[k]);
    for (let n = pairs - 1; n >= 0; n--) rewrite(paras[i + n], rows[j + n]);
  }
  return { requests: out, locked };

  function rewrite(p, row) {
    if (!p.simple) { locked = true; return; }
    const old = p.raw, now = framed(rawOf(row), old);
    let head = 0, tail = 0;
    while (head < old.length && head < now.raw.length && old[head] === now.raw[head]) head++;
    while (tail < old.length - head && tail < now.raw.length - head && old[old.length - 1 - tail] === now.raw[now.raw.length - 1 - tail]) tail++;
    // Never cut a character in half that takes two units
    if (head && /[\ud800-\udbff]/.test(old[head - 1])) head--;
    if (tail && /[\udc00-\udfff]/.test(old[old.length - tail])) tail--;
    const add = now.raw.slice(head, now.raw.length - tail), gone = old.length - head - tail, start = p.start + head;
    if (add) out.push({ insertText: { text: add, location: { index: start, tabId: tab.id } } });
    if (gone) out.push({ deleteContentRange: { range: at(start + add.length, start + add.length + gone) } });
    out.push(...styleRequests(tab, p.start, now.marks, now.marks.map((_, n) => (n < head ? p.marks[n] : n >= now.raw.length - tail ? p.marks[n - now.raw.length + old.length] : -1))));
  }

  function insert(list, prev, next) {
    const body = list.map(rawOf);
    let index, lead = '', tail = '', heading = false;
    const first = section.blocks[0], below = prev && tab.blocks[prev.at + 1];
    if (prev?.top) { index = prev.end - 1; lead = gap; } else if (prev && below?.top && below.style !== 'OTHER') { index = below.start; tail = gap; } else if (prev) { locked = true; return; } else if (first?.simple && !first.raw) index = first.start; else if (next?.top) { index = next.start; tail = gap; } else if (section.end && !first) { index = section.end - 1; lead = '\n'; heading = true; } else { locked = true; return; }
    let text = lead;
    const styles = [];
    body.forEach((p, n) => { if (n) text += gap; styles.push(...styleRequests(tab, index + text.length, p.marks, p.marks.map(() => -1))); text += p.raw; });
    out.push({ insertText: { text: text + tail, location: { index, tabId: tab.id } } });
    if (heading) out.push({ updateParagraphStyle: { paragraphStyle: { namedStyleType: 'NORMAL_TEXT' }, fields: 'namedStyleType', range: at(index + 1, index + text.length + 1) } }, { updateTextStyle: { textStyle: {}, fields: '*', range: at(index + 1, index + text.length) } });
    out.push(...styles);
  }

  function remove(list, next) {
    if (list.some((p) => !p.simple)) { locked = true; return; }
    const from = list[0], last = list.at(-1), between = tab.blocks.slice(from.at, next ? next.at : last.at + 1);
    if (between.every((b) => b.simple)) {
      // Up to the next paragraph of the scene; at its end an empty line stays
      if (next) out.push({ deleteContentRange: { range: at(from.start, next.start) } }); else out.push({ deleteContentRange: { range: at(from.start, last.end - 1) } });
      return;
    }
    for (const p of [...list].reverse()) if (p.raw.length) out.push({ deleteContentRange: { range: at(p.start, p.end - 1) } });
  }
}
