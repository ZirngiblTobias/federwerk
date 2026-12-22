// Two languages. The texts in the code are German and double as keys: lang/en.js
// holds the English for each of them. html`` looks up its own fixed text, tr()
// is for everything else. The language is known before the page is built and
// stays the same until the page is loaded again.
//
//   tr('Szene hinzufügen')              a fixed text
//   tr`${name} löschen?`                a text with values, key: '{1} löschen?'
//   html`<b>${n}</b> Szenen offen`      key: '<b>{1}</b> Szenen offen'
//
// scripts/texts.js lists what is still missing in a language.

export const LANGS = { de: 'Deutsch', en: 'English' };
const page = globalThis.document?.documentElement;
export const LANG = page && Object.hasOwn(LANGS, page.lang) ? page.lang : 'de';
/** For numbers and dates: as in the country the browser or, for the program, the computer is set to, if people there speak this language. */
export const LOCALE = (() => {
  const own = page ? new URLSearchParams(globalThis.location?.search).get('home') || globalThis.navigator?.language || '' : '', usual = { de: 'de-DE', en: 'en-GB' }[LANG];
  try { return own.toLowerCase().split('-')[0] === LANG ? Intl.getCanonicalLocales(own)[0] : usual; } catch { return usual; }
})();
const words = LANG === 'de' ? null : (await import(`./lang/${LANG}.js`)).default;

/** Is this a Mac, or an iPad with a keyboard? Shortcuts use another key there. */
export const MAC = !!page && /^(Mac|iP)/.test(globalThis.navigator?.platform || '');
const keys = (text) => (MAC && typeof text === 'string' ? text.replace(/\b(?:Strg|Ctrl)\b/g, '⌘') : text);

/* ---------------------------------------------------------- single texts */

/** 'Szene {1} in {2}' for the fixed parts of a template. */
export const keyOf = (strings) => strings.reduce((out, s, i) => out + (i ? `{${i}}` : '') + s, '');
export const fill = (text, values) => text.replace(/\{(\d+)\}/g, (m, n) => (n <= values.length ? values[n - 1] : m));

export function tr(text, ...values) {
  if (typeof text === 'string') return keys(words?.[text] ?? text);
  const key = keyOf(text);
  return fill(keys(words?.[key] ?? key), values);
}

/** A noun within a sentence. Dictionaries hold them as on a label; only German keeps the capital letter. */
export const low = (word) => (LANG === 'de' ? word : word[0].toLowerCase() + word.slice(1));
/** The noun for a number: noun(3, tr('Szene'), tr('Szenen')). Where German has one form for both, English needs an s. */
export const noun = (n, one, many) => low(n === 1 ? one : LANG !== 'de' && many === one ? `${one}s` : many);
/** A label for several where German has the same word for one and many: 'Gegenspieler'. */
export const trMany = (text) => tr(text) + (LANG === 'de' ? '' : 's');

/** Fields of a table that hold ids, selectors and the like. One of them may look like a word, for example the view "projekt". */
export const IDS = new Set(['id', 'route', 'at', 'open', 'path', 'only', 'where', 'key', 'kind', 'icon', 'stitch', 'color', 'types']);
/** Translates every text in a table of labels. */
export const trAll = (v) => (!words && !MAC ? v : typeof v === 'string' ? keys(words?.[v] ?? v) : Array.isArray(v) ? v.map(trAll) : v && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, IDS.has(k) ? x : trAll(x)])) : v);

const patterns = new WeakMap();
/** Translates a finished text with a dictionary, also one that has values in it already. */
export function translate(dict, text) {
  if (!dict || !text || dict[text] !== undefined) return dict?.[text] ?? text;
  if (!patterns.has(dict)) patterns.set(dict, Object.keys(dict).filter((k) => /\{1\}/.test(k) && /[.?!]$/.test(k) && !k.includes('<')).map((k) => [new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d+\}/g, '(.+?)')}$`, 's'), k]));
  for (const [re, key] of patterns.get(dict)) { const m = re.exec(text); if (m) return fill(dict[key], m.slice(1).map((v) => dict[v] ?? v)); }
  return text;
}
/** For messages that come from the server or from storage, where they are German. */
export const trText = (text) => translate(words, text);

/** Labels in the history are stored in German, whoever wrote them. */
export function trLabel(label) {
  const [, first, rest] = /^(Rückgängig|Wiederholt): (.*)$/s.exec(label) || [];
  if (first) return `${tr(first)}: ${trLabel(rest)}`;
  if (!words || words[label]) return words?.[label] ?? label;
  const [, before, quoted, after] = /^(.*?)„(.*)“(.*)$/s.exec(label) || [], key = `${before}„{1}“${after}`;
  if (quoted !== undefined && words[key]) return fill(words[key], [quoted]);
  // Up to version 1.1 the name stood there without quotation marks
  const name = /^(.+) löschen$/s.exec(label)?.[1];
  return name ? fill(words['{1} löschen'], [name]) : label;
}

/* ------------------------------------------------------ templates of html`` */

// A run is a stretch of text with its values and simple markup inside. Runs end
// at every other tag. Private-use characters stand in for the values.
const TOKEN = /\ue000(\d+)\ue001/g, INLINE = /^<\/?(?:b|i|em|strong|br|kbd)\s*\/?>$/;
const ATTRIBUTE = /(\s(?:title|aria-label|placeholder|alt|label)=")([^"]*)(?=")/g;
const letters = (s) => /\p{L}/u.test(s.replace(TOKEN, '').replace(/<[^>]*>/g, '').replace(/&\w+;/g, ''));

/** A template as one string, with a mark for every value. */
export const sourceOf = (strings) => strings.reduce((out, s, i) => out + (i ? `\ue000${i - 1}\ue001` : '') + s, '');
/** Calls fn(key) for each text in such a string and puts in what it returns. */
export function eachRun(source, fn) {
  const swap = (run) => {
    if (!letters(run)) return run;
    let [, head, text, tail] = /^(\s*)(.*?)(\s*)$/s.exec(run);
    // Icons touch the text next to them, and markup may wrap all of it
    for (let again = true; again;) {
      again = false;
      let m = /^(\ue000\d+\ue001)(?=[^\s\ue000.,:;!?)…])(.*)$/s.exec(text);
      if (m) { head += m[1]; text = m[2]; again = true; }
      m = /^(.*[^\s\ue001(])(\ue000\d+\ue001)$/s.exec(text);
      if (m) { tail = m[2] + tail; text = m[1]; again = true; }
      m = /^<(b|i|em|strong)>(.*)<\/\1>$/s.exec(text);
      if (m && !m[2].includes(`<${m[1]}>`)) { head += `<${m[1]}>`; tail = `</${m[1]}>` + tail; text = m[2]; again = true; }
    }
    const order = [], key = text.replace(TOKEN, (m) => { let i = order.indexOf(m); if (i < 0) i = order.push(m) - 1; return `{${i + 1}}`; });
    return head + fill(fn(key), order) + tail;
  };
  let out = '', run = '';
  for (const piece of source.split(/(<[^>]*>)/)) {
    if (piece[0] !== '<' || INLINE.test(piece)) { run += piece; continue; }
    out += swap(run) + piece.replace(ATTRIBUTE, (m, name, value) => name + swap(value));
    run = '';
  }
  return out + swap(run);
}

const done = new WeakMap();
/** The parts of a template in the language of the page: { strings, order }. */
export function localized(strings) {
  if (!words && !MAC) return null;
  let l = done.get(strings);
  if (!l) {
    const parts = eachRun(sourceOf(strings), (key) => keys(words?.[key] ?? key)).split(TOKEN);
    done.set(strings, l = { strings: parts.filter((p, i) => i % 2 === 0), order: parts.filter((p, i) => i % 2).map(Number) });
  }
  return l;
}

/** Translates the page that comes with the program itself, index.html. */
export function trPage(root) {
  if (!words) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { const text = n.data.trim(); if (words[text]) n.data = n.data.replace(text, words[text]); }
  for (const el of root.querySelectorAll('[aria-label],[title]')) for (const a of ['aria-label', 'title']) if (words[el.getAttribute(a)]) el.setAttribute(a, words[el.getAttribute(a)]);
}
