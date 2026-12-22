// Small helpers shared by every view. No framework, no build step.

import { localized, LOCALE, noun } from './i18n.js';

export * from './calendar.js';
export { LANG, LANGS, LOCALE, low, MAC, noun, tr, trAll, trLabel, trMany, trText } from './i18n.js';

/** Marks a string as trusted markup. Everything else is escaped by html``. */
export class Safe {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const raw = (v) => new Safe(String(v ?? ''));

const part = (v) => {
  if (v instanceof Safe) return v.value;
  if (Array.isArray(v)) return v.map(part).join('');
  if (v === null || v === undefined || v === false || v === true) return '';
  return esc(v);
};

/** Tagged template that escapes every interpolated value unless it is Safe. Its own text appears in the language of the page. */
export const html = (strings, ...values) => {
  const l = localized(strings);
  return new Safe((l?.strings || strings).reduce((out, s, i) => out + s + (i < values.length ? part(values[l ? l.order[i] : i]) : ''), ''));
};

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const uid = (prefix = 'x') =>
  prefix + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const sum = (list, fn = (x) => x) => list.reduce((a, x) => a + (Number(fn(x)) || 0), 0);
export const by = (fn) => (a, b) => { const x = fn(a), y = fn(b); return x < y ? -1 : x > y ? 1 : 0; };

export function debounce(fn, ms) {
  let t;
  const run = (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  run.flush = (...args) => { clearTimeout(t); fn(...args); };
  run.cancel = () => clearTimeout(t);
  return run;
}

const NUM = new Intl.NumberFormat(LOCALE);
export const num = (n) => NUM.format(Math.round(n || 0));
export const plural = (n, one, many) => `${num(n)} ${noun(n, one, many)}`;

/* ---- Text ---- */

export const countWords = (text) => (String(text || '').match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu) || []).length;
export const short = (text, n = 90) => { const s = String(text || ''); return s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + ' …'; };
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Links are only rendered when they are plain https links. */
export const safeUrl = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(u || '') ? u : '');

/** "Mara Lind" -> "ML" */
export const initials = (name) => { const w = String(name || '?').trim().split(/\s+/); return ((w[0]?.[0] || '') + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase(); };
