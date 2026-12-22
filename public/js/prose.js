// The text of a scene. It is stored as plain text: an empty line separates
// paragraphs, a single line break stays inside its paragraph, *italic* and
// **bold** are marked as in Markdown, and a paragraph of three asterisks is a
// break within the scene. Browser and server share this file.

export const GAP = '\n\n';
export const BREAK = '***';
export const split = (text) => (text ? text.split(GAP) : []);

/* ------------------------------------------------------------ bold, italic */

const plainMark = /[\\*]/g;

/** Splits a paragraph into runs: { t: text, i: italic, b: bold }. */
export function runs(par) {
  const parts = [];
  for (let at = 0, text = ''; at <= par.length; at++) {
    const c = par[at];
    if (c === '\\' && (par[at + 1] === '*' || par[at + 1] === '\\')) { text += par[++at]; continue; }
    if (c !== '*' && c !== undefined) { text += c; continue; }
    if (text) { parts.push({ text }); text = ''; }
    if (c === undefined) break;
    let n = 1;
    while (par[at + n] === '*') n++;
    const before = par[at - 1], after = par[at + n];
    parts.push({ stars: n, opens: !!after && !/\s/.test(after), closes: !!before && !/\s/.test(before) });
    at += n - 1;
  }
  const out = [], on = { i: false, b: false };
  const push = (t) => { const last = out.at(-1); if (last && last.i === on.i && last.b === on.b) last.t += t; else if (t) out.push({ t, ...on }); };
  const closable = (from, bit) => parts.slice(from + 1).some((p) => p.stars <= 3 && p.closes && p.stars & bit);
  parts.forEach((p, k) => {
    if (p.text !== undefined) { push(p.text); return; }
    // One asterisk switches italic, two switch bold, three switch both
    const bits = p.stars <= 3 ? [[1, 'i'], [2, 'b']].filter(([bit]) => p.stars & bit) : [];
    const fine = bits.length && bits.every(([bit, key]) => (on[key] ? p.closes : p.opens && closable(k, bit)));
    if (fine) for (const [, key] of bits) on[key] = !on[key]; else push('*'.repeat(p.stars));
  });
  return out;
}

/** The opposite of runs(). Spaces move out of the marks, where Markdown wants them. */
export function join(list) {
  const clean = [];
  const push = (t, i, b) => { if (!t) return; const last = clean.at(-1); if (last && last.i === i && last.b === b) last.t += t; else clean.push({ t, i, b }); };
  for (const r of list) {
    if (!r.i && !r.b) { push(r.t, false, false); continue; }
    const [, head, body, tail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.t);
    if (!body) { push(r.t, false, false); continue; }
    push(head, false, false);
    push(body, !!r.i, !!r.b);
    push(tail, false, false);
  }
  let out = '', i = false, b = false;
  for (const r of [...clean, { t: '', i: false, b: false }]) {
    out += '*'.repeat((r.i !== i ? 1 : 0) + (r.b !== b ? 2 : 0)) + r.t.replace(plainMark, '\\$&');
    ({ i, b } = r);
  }
  return out;
}

export const isBreak = (par) => /^\s*(\\?\*\s*){3,}$/.test(par);
/** A paragraph without its marks. */
export const bare = (par) => runs(par).map((r) => r.t).join('');
export const plain = (text) => split(text).map((p) => (isBreak(p) ? BREAK : bare(p))).join(GAP);
/** Text that did not come from Federwerk: its asterisks are just asterisks. */
export const literal = (text) => String(text).replace(plainMark, '\\$&');

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const esc = (s) => s.replace(/[&<>]/g, (c) => ESC[c]);
/** Markup of one paragraph, without the <p> around it. */
export const inner = (par) => runs(par).map((r) => { let h = esc(r.t).replace(/\n/g, '<br>'); if (r.b) h = `<b>${h}</b>`; if (r.i) h = `<i>${h}</i>`; return h; }).join('');
export const toHtml = (text) => split(text).map((p) => (isBreak(p) ? `<p class="sb">${BREAK}</p>` : `<p>${inner(p)}</p>`)).join('');

/** Brings line ends and empty lines into the form everything else expects. */
export const tidy = (text) => String(text || '').replace(/\r\n?/g, '\n').replace(/[^\S\n]+\n/g, '\n').replace(/\n{3,}/g, GAP).replace(/^\n+|\s+$/g, '');

/* ----------------------------------------------------------------- changes */

/** What turns text a into text b, as one run of paragraphs, or null. */
export function editOf(a, b) {
  if (a === b) return null;
  const x = a.split(GAP), y = b.split(GAP);
  let at = 0, tail = 0;
  while (at < x.length && at < y.length && x[at] === y[at]) at++;
  while (tail < x.length - at && tail < y.length - at && x[x.length - 1 - tail] === y[y.length - 1 - tail]) tail++;
  return { at, pre: at ? x[at - 1] : null, post: tail ? x[x.length - tail] : null, del: x.slice(at, x.length - tail), ins: y.slice(at, y.length - tail) };
}

/** Applies such a change, also to a text somebody else has worked on meanwhile. */
export function applyEdit(text, { at, pre, post = null, del, ins }) {
  const rows = text.split(GAP);
  const spots = [at, ...rows.map((_, i) => i).concat(rows.length).sort((p, q) => Math.abs(p - at) - Math.abs(q - at))].filter((i) => i <= rows.length);
  const spot = del.length ? spots.find((i) => del.every((d, k) => rows[i + k] === d)) : spots.find((i) => (i ? rows[i - 1] : null) === pre) ?? spots.find((i) => (rows[i] ?? null) === post);
  if (spot !== undefined) rows.splice(spot, del.length, ...ins);
  else if (del.length === 1 && ins.length === 1 && at < rows.length) rows[at] = weave(del[0], ins[0], rows[at]);
  // Somebody rewrote these paragraphs: the later version wins, as it does everywhere else
  else rows.splice(Math.min(at, rows.length), Math.min(del.length, Math.max(0, rows.length - at)), ...ins);
  return rows.join(GAP);
}

/** Makes the change from old to mine in theirs, or takes mine if that place is gone. */
function weave(old, mine, theirs) {
  let head = 0, tail = 0;
  while (head < old.length && head < mine.length && old[head] === mine[head]) head++;
  while (tail < old.length - head && tail < mine.length - head && old[old.length - 1 - tail] === mine[mine.length - 1 - tail]) tail++;
  const before = old.slice(Math.max(0, head - 12), head), gone = old.slice(head, old.length - tail), after = old.slice(old.length - tail, old.length - tail + 12);
  const at = theirs.indexOf(before + gone + after);
  if (at < 0 || theirs.indexOf(before + gone + after, at + 1) >= 0) return mine;
  return theirs.slice(0, at + before.length) + mine.slice(head, mine.length - tail) + theirs.slice(at + before.length + gone.length);
}

/** For every entry of a: where it is in b, or -1. A longest common subsequence. */
export function align(a, b) {
  const out = new Array(a.length).fill(-1);
  let lo = 0, x = a.length, y = b.length;
  while (lo < x && lo < y && a[lo] === b[lo]) { out[lo] = lo; lo++; }
  while (x > lo && y > lo && a[x - 1] === b[y - 1]) { x--; y--; out[x] = y; }
  const n = x - lo, m = y - lo;
  if (!n || !m || n * m > 4e6) return out;
  const len = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) len[i][j] = a[lo + i] === b[lo + j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  for (let i = 0, j = 0; i < n && j < m;) if (a[lo + i] === b[lo + j]) out[lo + i++] = lo + j++; else if (len[i + 1][j] >= len[i][j + 1]) i++; else j++;
  return out;
}

/**
 * Joins two versions that both started from base, paragraph by paragraph.
 * Where both changed the same place, theirs stays and clash is true.
 */
export function merge(base, mine, theirs) {
  if (mine === theirs || mine === base) return { text: theirs, clash: false };
  if (theirs === base) return { text: mine, clash: false };
  const o = split(base), a = split(mine), b = split(theirs), inA = align(o, a), inB = align(o, b), out = [];
  let i = 0, x = 0, y = 0, clash = false;
  const part = (oo, aa, bb) => {
    const [p, q, r] = [oo, aa, bb].map((l) => l.join(GAP));
    if (q === p || q === r) out.push(...bb); else if (r === p) out.push(...aa); else {
      // Two people added something in the same place: keep both
      if (!oo.length) { out.push(...bb, ...aa); return; }
      const one = oo.length === 1 && aa.length === 1 && bb.length === 1 ? weave(p, q, r) : q;
      if (one !== q) { out.push(one); return; }
      clash = true;
      out.push(...bb);
    }
  };
  while (i <= o.length) {
    let k = i;
    while (k < o.length && (inA[k] < 0 || inB[k] < 0)) k++;
    part(o.slice(i, k), a.slice(x, k < o.length ? inA[k] : a.length), b.slice(y, k < o.length ? inB[k] : b.length));
    if (k >= o.length) break;
    out.push(o[k]);
    x = inA[k] + 1; y = inB[k] + 1; i = k + 1;
  }
  return { text: out.join(GAP), clash };
}

/* ------------------------------------------------------------- typing aids */

/** Outer and inner quotation marks. */
export const QUOTES = { low: ['„', '“', '‚', '‘'], angle: ['»', '«', '›', '‹'], swiss: ['«', '»', '‹', '›'], english: ['“', '”', '‘', '’'], single: ['‘', '’', '“', '”'] };

/** The right quotation mark for a " or ' typed after the text before. */
export function quoteFor(key, before, style) {
  const q = QUOTES[style] || QUOTES.low, last = before.at(-1) || '';
  if (key === "'" && /[\p{L}\p{N}]/u.test(last)) {
    // Closes an inner quotation if one is open, otherwise it is an apostrophe
    const open = before.lastIndexOf(q[2]);
    return open >= 0 && !before.slice(open + 1).includes(q[3]) && q[3] !== '’' ? q[3] : '’';
  }
  const opens = !last || /[\s([{\u2013\u2014\/]/.test(last) || last === (key === '"' ? q[2] : q[0]);
  return key === '"' ? q[opens ? 0 : 1] : q[opens ? 2 : 3];
}
