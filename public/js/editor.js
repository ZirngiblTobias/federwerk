// The text field of the writing view. The browser does the typing, undo and
// spell checking; this file keeps the markup clean, translates between the page
// and the stored text (see prose.js), underlines the names Federwerk knows, and
// brings in what others changed without moving the caret.

import { clamp, countWords } from './lib.js';
import { BREAK, GAP, inner, isBreak, join, quoteFor, runs, split, tidy, toHtml } from './prose.js';

const BLOCK = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'UL', 'OL', 'BLOCKQUOTE', 'PRE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'ASIDE', 'FIGURE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'DL', 'DT', 'DD']);
const SKIP = new Set(['STYLE', 'SCRIPT', 'HEAD', 'TITLE', 'META', 'LINK', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'IFRAME', 'OBJECT']);

/** Paragraphs of any markup, as lists of runs. own: text of this editor, where every space counts. */
function readBlocks(root, own = false) {
  const out = [];
  let now = null;
  const add = (t, i, b) => { if (!now) out.push(now = []); now.push({ t, i, b }); };
  const walk = (node, i, b) => {
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { const t = (own ? c.data : c.data.replace(/[ \t\r\n]+/g, ' ')).replace(/\u200b/g, ''); if (t && (now || own || t.trim())) add(t, i, b); continue; }
      if (c.nodeType !== 1 || SKIP.has(c.tagName.toUpperCase())) continue;
      if (c.tagName === 'BR') { add('\n', i, b); continue; }
      if (c.tagName === 'HR') { now = null; add(BREAK, false, false); now = null; continue; }
      const w = c.style?.fontWeight, st = c.style?.fontStyle;
      const bold = w ? w === 'bold' || w === 'bolder' || Number(w) >= 600 : b || c.tagName === 'B' || c.tagName === 'STRONG', italic = st ? st !== 'normal' : i || c.tagName === 'I' || c.tagName === 'EM';
      if (BLOCK.has(c.tagName)) { now = null; walk(c, italic, bold); now = null; } else walk(c, italic, bold);
    }
  };
  walk(root, false, false);
  return out;
}
const parText = (list) => { const t = list.map((r) => r.t).join(''); return t.trim() === BREAK ? BREAK : tidy(join(list)).replace(/\n{2,}/g, '\n'); };
/** The stored form of some markup, for example from the clipboard. */
export const fromMarkup = (html) => readBlocks(new DOMParser().parseFromString(html, 'text/html').body).map(parText).filter(Boolean).join(GAP);
/** Plain text as people copy it: one line per paragraph, or paragraphs with empty lines between. */
export const fromPlain = (text) => { const t = tidy(text); return (/\n\n/.test(t) ? t : t.replace(/\n/g, GAP)).replace(/\u00a0/g, ' ').split(GAP).map((p) => (isBreak(p) ? BREAK : join(runs(p)))).join(GAP); };

const NOT_HERE = /^(formatUnderline|formatStrikeThrough|formatSuperscript|formatSubscript|formatJustify|formatIndent|formatOutdent|formatFont|formatBlock|insertOrderedList|insertUnorderedList|insertHorizontalRule|insertLink)/;

/**
 * box: the element to write in. Options:
 *   save(text, pasted)  the author wrote something; pasted: words that came from the clipboard
 *   typed(words)        a moment after every keystroke
 *   names(text)         finds names: [{ id, start, end, color }]
 *   open(id)            somebody wants to see the entry behind a name
 *   quotes()            style of quotation marks
 *   next()              on to the next scene
 */
export function createEditor(box, { save, typed = () => {}, names = () => [], open = () => {}, quotes = () => 'low', next = () => {} }) {
  let el = null, id = '', stored = '', shown = '', timer = 0, since = 0, marking = 0, composing = false, late = null, pasted = 0;
  let marks = [];

  /* ------------------------------------------------------------- reading */

  const rows = () => [...el.children].map((p) => ({ el: p, text: readBlocks(p, true).map(parText).filter(Boolean).join(GAP) })).filter((r) => r.text);
  const read = () => rows().map((r) => r.text).join(GAP);

  /** Everything is a paragraph, and an empty page has one to start in. */
  function settle() {
    let stray = null;
    for (const c of [...el.childNodes]) {
      if (c.nodeType === 1 && c.tagName === 'P') { stray = null; continue; }
      if (c.nodeType === 1 && BLOCK.has(c.tagName)) { stray = null; const spot = caret(), t = document.createElement('template'); t.innerHTML = readBlocks(c, true).map((l) => `<p>${inner(join(l)) || '<br>'}</p>`).join('') || '<p><br></p>'; c.replaceWith(t.content); if (spot) place(spot); continue; }
      if (!stray) { stray = document.createElement('p'); c.before(stray); }
      const spot = holds(c) ? getSelection().getRangeAt(0).cloneRange() : null;
      stray.append(c);
      if (spot) select(spot);
    }
    if (!el.firstElementChild) { el.innerHTML = '<p><br></p>'; if (document.activeElement === el) place({ row: 0, off: 0 }); }
    for (const p of el.children) p.classList.toggle('sb', isBreak(p.textContent));
    el.classList.toggle('fresh', el.children.length === 1 && !el.textContent);
  }
  const holds = (node) => { const s = getSelection(); return s.rangeCount > 0 && node.contains(s.anchorNode); };

  /* ---------------------------------------------------------- the caret */

  const select = (range) => { const s = getSelection(); s.removeAllRanges(); s.addRange(range); };
  /** Where the caret is: paragraph and characters from its start. */
  function caret() {
    const s = getSelection();
    if (!s.rangeCount || !el.contains(s.focusNode)) return null;
    const p = s.focusNode === el ? el.children[Math.min(s.focusOffset, el.children.length - 1)] : [...el.children].find((c) => c.contains(s.focusNode));
    if (!p) return null;
    const r = document.createRange();
    r.selectNodeContents(p);
    if (s.focusNode !== el) r.setEnd(s.focusNode, s.focusOffset); else r.collapse(true);
    return { row: [...el.children].indexOf(p), off: r.toString().length, p };
  }
  function place({ row, off }) {
    const p = el.children[clamp(row, 0, el.children.length - 1)];
    if (!p) return;
    const r = document.createRange(), walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    let left = off, node = null, last = null;
    while ((node = walk.nextNode())) { last = node; if (left <= node.data.length) break; left -= node.data.length; }
    if (node) r.setStart(node, left); else if (last) r.setStart(last, last.data.length); else r.setStart(p, 0);
    r.collapse(true);
    select(r);
  }
  /** Text before the caret in its paragraph. */
  const before = () => { const s = getSelection(), c = caret(); if (!c) return ''; const r = document.createRange(); r.selectNodeContents(c.p); const g = s.getRangeAt(0); r.setEnd(g.startContainer, g.startOffset); return r.toString(); };

  /* ------------------------------------------------------------- writing */

  const insert = (text) => document.execCommand('insertText', false, text);
  /** Replaces the last n characters before the caret, so that undo brings them back. */
  function swap(n, text) {
    const s = getSelection();
    for (let i = 0; i < n; i++) s.modify('extend', 'backward', 'character');
    insert(text);
  }

  function onBefore(ev) {
    if (NOT_HERE.test(ev.inputType)) { ev.preventDefault(); return; }
    if (ev.inputType !== 'insertText' || composing || ev.isComposing || !ev.data || ev.data.length !== 1) return;
    const text = before();
    if (ev.data === '"' || ev.data === "'") { ev.preventDefault(); insert(quoteFor(ev.data, text, quotes())); return; }
    if (!getSelection().isCollapsed) return;
    if (ev.data === '-' && /(^|[^-])-$/.test(text)) { ev.preventDefault(); swap(1, '\u2013'); return; }
    if (ev.data === '.' && /(^|[^.])\.\.$/.test(text)) { ev.preventDefault(); swap(2, '\u2026'); return; }
    // *word* becomes italic as soon as the second asterisk is typed, **word** bold
    const m = ev.data === '*' && (/(?:^|[^\p{L}\p{N}*])\*(\*)([^\s*](?:[^*\n]*[^\s*])?)\*$/u.exec(text) || /(?:^|[^\p{L}\p{N}*])()\*([^\s*](?:[^*\n]*[^\s*])?)$/u.exec(text));
    if (m) {
      ev.preventDefault();
      const bold = !!m[1];
      const s = getSelection(), long = [...m[2]].length + (bold ? 3 : 1);
      for (let i = 0; i < long; i++) s.modify('extend', 'backward', 'character');
      const tag = bold ? 'b' : 'i';
      document.execCommand('insertHTML', false, `<${tag}>${inner(join([{ t: m[2], i: false, b: false }]))}</${tag}>`);
      document.execCommand(bold ? 'bold' : 'italic');
    }
  }

  function onInput(ev) {
    if (composing || ev?.isComposing) return;
    settle();
    queue();
    follow();
  }
  /** Saves shortly after the last keystroke, and at the latest every few seconds. */
  function queue() {
    clearTimeout(timer);
    since ||= Date.now();
    timer = setTimeout(flush, Math.min(450, Math.max(0, 4000 - (Date.now() - since))));
    clearTimeout(marking);
    marking = setTimeout(() => { mark(); typed(countWords(read())); }, 220);
  }
  function flush() {
    clearTimeout(timer);
    since = 0;
    if (!el || composing) return;
    const text = read();
    if (text === stored) { pasted = 0; return; }
    stored = shown = text;
    const extra = pasted;
    pasted = 0;
    save(id, text, extra);
  }

  /** Text from elsewhere arrives without its fonts, colours and pictures. */
  function take(data) {
    const markup = data.getData('text/html');
    const text = (markup && fromMarkup(markup)) || fromPlain(data.getData('text/plain'));
    if (!text) return;
    pasted += countWords(text);
    const list = split(text);
    if (list.length === 1 && !isBreak(list[0])) document.execCommand('insertHTML', false, inner(list[0]));
    else document.execCommand('insertHTML', false, toHtml(text));
    onInput();
  }
  function onDrop(ev) {
    if (!ev.dataTransfer) return;
    const inside = holds(el) && !getSelection().isCollapsed && ev.dataTransfer.types.includes('text/html') && dragging;
    if (inside) return; // moving a passage around is the browser's job
    ev.preventDefault();
    if (![...ev.dataTransfer.types].some((t) => t.startsWith('text/'))) return;
    const at = document.caretPositionFromPoint?.(ev.clientX, ev.clientY), old = at ? null : document.caretRangeFromPoint?.(ev.clientX, ev.clientY);
    if (at || old) { const r = old || document.createRange(); if (at) { r.setStart(at.offsetNode, at.offset); r.collapse(true); } el.focus(); select(r); }
    take(ev.dataTransfer);
  }
  let dragging = false;

  /** Keeps the line that is being written away from the lower edge. */
  function follow() {
    const s = getSelection();
    if (!s.rangeCount || document.activeElement !== el) return;
    const scroller = el.closest('[data-scroller]');
    if (!scroller || scroller.scrollHeight <= scroller.clientHeight) return;
    const g = s.getRangeAt(0), r = g.getClientRects()[0] || (g.startContainer.nodeType === 1 ? g.startContainer : g.startContainer.parentElement)?.getBoundingClientRect(), b = scroller.getBoundingClientRect();
    if (!r) return;
    const limit = b.top + b.height * (document.body.classList.contains('calm') ? 0.6 : 0.82);
    if (r.bottom > limit) scroller.scrollBy({ top: r.bottom - limit });
  }

  /* --------------------------------------------------------------- names */

  /** Underlines names without touching the text, where browsers can do that. */
  function mark() {
    if (!el) return;
    const nodes = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let text = '', par = null, node = null;
    while ((node = walk.nextNode())) {
      const p = node.parentElement.closest('p');
      if (par && p !== par) text += '\n';
      par = p;
      nodes.push({ node, start: text.length });
      text += node.data;
    }
    const at = (pos, end) => { let i = nodes.length - 1; while (i > 0 && nodes[i].start > pos - (end ? 1 : 0)) i--; return [nodes[i].node, clamp(pos - nodes[i].start, 0, nodes[i].node.data.length)]; };
    marks = names(text).map((m) => { const range = document.createRange(); range.setStart(...at(m.start, false)); range.setEnd(...at(m.end, true)); return { ...m, range }; });
    paint(marks);
  }
  const nameAt = (x, y) => marks.find((m) => [...m.range.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom));

  /* ----------------------------------------------------------- the rest */

  function build(text, { readOnly = false, lang = '', label = '', placeholder = '' }) {
    el = document.createElement('div');
    Object.assign(el, { className: 'prose paper', innerHTML: toHtml(text) || '<p><br></p>', spellcheck: true });
    el.id = 'page-text';
    if (lang) el.lang = lang;
    el.dataset.placeholder = placeholder;
    if (readOnly) el.classList.add('locked'); else { el.contentEditable = 'true'; el.setAttribute('role', 'textbox'); el.setAttribute('aria-multiline', 'true'); }
    el.setAttribute('aria-label', label);
    el.addEventListener('beforeinput', onBefore);
    el.addEventListener('input', onInput);
    el.addEventListener('compositionstart', () => { composing = true; });
    el.addEventListener('compositionend', () => { composing = false; setTimeout(() => { onInput(); if (late) { const l = late; late = null; api.show(...l); } }, 0); });
    el.addEventListener('paste', (ev) => { if (!ev.clipboardData) return; ev.preventDefault(); take(ev.clipboardData); });
    el.addEventListener('dragstart', () => { dragging = true; });
    el.addEventListener('dragend', () => { dragging = false; });
    el.addEventListener('drop', onDrop);
    el.addEventListener('blur', () => flush());
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); flush(); next(); } });
    el.addEventListener('click', (ev) => { if (!(readOnly || ev.metaKey || ev.ctrlKey)) return; const m = nameAt(ev.clientX, ev.clientY); if (m) { ev.preventDefault(); open(m.id); } });
    box.replaceChildren(el);
    if (!readOnly) try { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, 'false'); } catch { /* older browsers do this anyway */ }
    shown = text;
    stored = read();
    settle();
    mark();
  }

  /** Brings in a text that changed elsewhere, one paragraph at a time. */
  function patch(text) {
    const old = rows(), now = split(text);
    let head = 0, tail = 0;
    while (head < old.length && head < now.length && old[head].text === now[head]) head++;
    while (tail < old.length - head && tail < now.length - head && old[old.length - 1 - tail].text === now[now.length - 1 - tail]) tail++;
    const spot = document.activeElement === el ? caret() : null;
    const first = old[head]?.el, stop = old[old.length - tail]?.el || null;
    const at = spot && old.findIndex((r) => r.el === spot.p);
    for (let c = head < old.length - tail ? first : null; c && c !== stop;) { const n = c.nextElementSibling; c.remove(); c = n; }
    const t = document.createElement('template');
    t.innerHTML = toHtml(now.slice(head, now.length - tail).join(GAP));
    el.insertBefore(t.content, stop);
    settle();
    if (spot && !spot.p.isConnected) place({ row: Math.min(at < 0 ? spot.row : at, el.children.length - 1), off: spot.off });
  }

  const api = {
    /** Shows a scene. The same scene again only takes in what is different. */
    show(scene, text, options = {}) {
      const sign = JSON.stringify([scene, !!options.readOnly, options.lang]);
      if (api.sign !== sign) { if (el) flush(); api.sign = sign; id = scene; build(text, options); return; }
      if (composing) { late = [scene, text, options]; return; }
      if (text === shown) { mark(); return; }
      patch(tidy(text));
      shown = text;
      stored = read();
      mark();
    },
    flush,
    mark,
    /** Is somebody writing right now? */
    active: () => !!el && document.activeElement === el,
    words: () => (el ? countWords(read()) : 0),
    focus(end = true) { if (!el || el.classList.contains('locked')) return; el.focus({ preventScroll: true }); if (end) place({ row: el.children.length - 1, off: 1e9 }); follow(); },
    /** The buttons above the text. */
    format(kind) {
      if (!el || el.classList.contains('locked')) return;
      if (document.activeElement !== el) api.focus();
      if (kind === 'break') { const c = caret(); if (c && !c.p.textContent.trim()) insert(BREAK); else { place({ row: c.row, off: 1e9 }); document.execCommand('insertParagraph'); insert(BREAK); } document.execCommand('insertParagraph'); } else document.execCommand(kind);
      onInput();
    },
    state: () => { try { return { bold: document.queryCommandState('bold'), italic: document.queryCommandState('italic') }; } catch { return {}; } },
    destroy() { flush(); clearTimeout(marking); el?.remove(); el = null; api.sign = ''; marks = []; paint([]); },
    sign: '',
  };
  return api;
}

/* ------------------------------------------------------------- underlining */

const sheet = 'adoptedStyleSheets' in document && globalThis.CSS?.highlights ? new CSSStyleSheet() : null;
if (sheet) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
let known = '';
/** One highlight for each colour, because every entry has its own. */
function paint(marks) {
  if (!sheet) return;
  const colors = new Map();
  for (const m of marks) { const c = /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : ''; (colors.get(c) || colors.set(c, []).get(c)).push(m.range); }
  for (const name of [...CSS.highlights.keys()]) if (name.startsWith('name-') && !colors.has(name === 'name-' ? '' : '#' + name.slice(5))) CSS.highlights.delete(name);
  for (const [c, ranges] of colors) CSS.highlights.set('name-' + c.slice(1), new Highlight(...ranges));
  const key = [...colors.keys()].sort().join();
  if (key === known) return;
  known = key;
  sheet.replaceSync([...colors.keys()].map((c) => `::highlight(name-${c.slice(1)}) { text-decoration: underline 2px ${c || 'currentColor'}; }`).join('\n'));
}
