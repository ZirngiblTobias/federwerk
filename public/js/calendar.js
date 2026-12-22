// Story time. Dates are plain strings, "1986-11-23" or "1986-11-23T23:52", and
// are read in the calendar of the open project: ours, or one the author made up
// with its own months and weekdays. Real days (deadlines, the word log) always
// use our calendar; those functions say "day".

import { LANG, LOCALE, noun, tr, trAll } from './i18n.js';

const NUM = new Intl.NumberFormat(LOCALE);
const count = (n, one, many) => `${NUM.format(n)} ${noun(n, one, many)}`;
const two = (n) => String(n).padStart(2, '0');

export const MONTHS = trAll(['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']);
const DAYS = trAll(['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']);

/** 28. Oktober 1986, 20:00 Uhr. English differs by country: October 28, 1986, 8:00 p.m. or 28 October 1986, 20:00. */
const HABITS = (() => {
  const f = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', hour: 'numeric' }), kinds = f.formatToParts(0).map((x) => x.type);
  return { monthFirst: kinds.indexOf('month') < kinds.indexOf('day'), halves: LANG === 'en' && f.resolvedOptions().hour12 };
})();
export const monthFirst = () => HABITS.monthFirst;
const dayText = (d, month, year = '') => (LANG === 'de' ? `${d}. ${month}` : HABITS.monthFirst ? `${month} ${d}${year && ','}` : `${d} ${month}`) + (year && ` ${year}`);
export const clockText = (h, min) => (HABITS.halves ? `${h % 12 || 12}:${two(min)} ${h < 12 ? 'a.m.' : 'p.m.'}` : tr`${two(h)}:${two(min)} Uhr`);

/** Starting points for invented calendars. */
export const PRESETS = {
  even: { name: tr('Zwölf gleiche Monate'), text: tr('12 Monate zu 30 Tagen, Woche mit 6 Tagen'), make: () => trAll({ name: 'Eigener Kalender', era: '', months: Array.from({ length: 12 }, (_, i) => ({ name: tr`${i + 1}. Monat`, days: 30 })), week: ['Erster', 'Zweiter', 'Dritter', 'Vierter', 'Fünfter', 'Ruhetag'] }) },
  moons: { name: tr('Dreizehn Monde'), text: tr('13 Monde zu 28 Tagen, Woche mit 7 Tagen'), make: () => trAll({ name: 'Mondkalender', era: '', months: ['Eismond', 'Sturmmond', 'Tauwetter', 'Saatmond', 'Blütenmond', 'Rosenmond', 'Heumond', 'Erntemond', 'Beerenmond', 'Weinmond', 'Nebelmond', 'Frostmond', 'Rauhmond'].map((name) => ({ name, days: 28 })), week: ['Sonntag', 'Mondtag', 'Feuertag', 'Wassertag', 'Holztag', 'Goldtag', 'Erdtag'] }) },
  seasons: { name: tr('Vier Jahreszeiten'), text: tr('4 Abschnitte zu 90 Tagen, ohne Wochentage'), make: () => trAll({ name: 'Jahreszeiten', era: '', months: ['Frühling', 'Sommer', 'Herbst', 'Winter'].map((name) => ({ name, days: 90 })), week: [] }) },
};

let cal = null;
let starts = [];
let length = 0;

/** Chooses the calendar for all story dates. null means ours. */
export function useCalendar(c) {
  cal = c?.months?.length ? c : null;
  starts = [];
  length = 0;
  for (const m of cal?.months || []) { starts.push(length); length += m.days; }
}
export const calendar = () => cal;

export function parseDate(value) {
  const m = /^(-?\d{1,6})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value || '');
  if (!m) return null;
  return { y: +m[1], m: +m[2], d: +m[3], h: m[4] === undefined ? null : +m[4], min: m[5] === undefined ? null : +m[5] };
}

/** Builds the string for a date from numbers, or '' if a part is missing. */
export function makeDate(y, m, d) {
  if (![y, m, d].every(Number.isFinite) || m < 1 || d < 1) return '';
  const year = Math.trunc(y);
  return `${year < 0 ? '-' : ''}${String(Math.abs(year)).padStart(4, '0')}-${two(m)}-${two(d)}`;
}

const utc = (p) => { const t = new Date(0); t.setUTCFullYear(p.y, p.m - 1, p.d); return t; };
const dayNo = (p) => p.y * length + (starts[Math.min(p.m, starts.length) - 1] || 0) + p.d - 1;

/** Minutes on the story's time line, to sort dates and measure gaps. */
export function dateValue(value) {
  const p = parseDate(value);
  if (!p) return null;
  const clock = (p.h ?? 12) * 60 + (p.min ?? 0);
  return cal ? dayNo(p) * 1440 + clock : utc(p).getTime() / 60000 + clock;
}

export function fmtDate(value, { time = true, year = true, weekday = false } = {}) {
  const p = parseDate(value);
  if (!p) return '';
  const month = cal ? cal.months[p.m - 1]?.name || tr`${p.m}. Monat` : MONTHS[p.m - 1] || '';
  const day = dayText(p.d, month, year ? p.y + (cal?.era ? ' ' + cal.era : '') : '');
  const clock = time && p.h !== null ? ', ' + clockText(p.h, p.min) : '';
  const week = !weekday ? '' : cal ? (cal.week?.length ? cal.week[((dayNo(p) % cal.week.length) + cal.week.length) % cal.week.length] : '') : DAYS[utc(p).getUTCDay()];
  return (week ? week + ', ' : '') + day + clock;
}

export function ageAt(born, at) {
  const a = parseDate(born), b = parseDate(at);
  if (!a || !b) return null;
  return b.y - a.y - (b.m < a.m || (b.m === a.m && b.d < a.d) ? 1 : 0);
}

export function gapText(minutes) {
  const days = Math.abs(minutes) / 1440;
  const week = cal ? cal.week?.length || 0 : 7, year = cal ? length : 365.25, month = cal ? length / cal.months.length : 30.4;
  if (days < 1) { const h = Math.round(Math.abs(minutes) / 60); return h < 1 ? tr('kurz darauf') : count(h, tr('Stunde'), tr('Stunden')); }
  if (days < 14 || (!week && days < month * 2)) return count(Math.round(days), tr('Tag'), tr('Tage'));
  if (days < Math.min(60, month * 2)) return count(Math.round(days / week), tr('Woche'), tr('Wochen'));
  if (days < year * 1.92) return count(Math.max(1, Math.round(days / month)), tr('Monat'), tr('Monate'));
  return count(Math.round(days / year), tr('Jahr'), tr('Jahre'));
}

/** Is this date possible in the current calendar? */
export function validDate(value) {
  const p = parseDate(value);
  if (!p) return false;
  if (cal) return p.m >= 1 && p.m <= cal.months.length && p.d >= 1 && p.d <= cal.months[p.m - 1].days;
  const t = utc(p);
  return p.m >= 1 && p.m <= 12 && t.getUTCDate() === p.d;
}

/* ---- Real days ---- */

/** Local calendar day, never UTC. */
export function today(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function fmtDay(value, { year = true } = {}) {
  const p = parseDate(value);
  return p ? dayText(p.d, MONTHS[p.m - 1], year ? String(p.y) : '') : '';
}

/** "gerade eben", "vor 5 Minuten", "gestern, 14:20 Uhr", "3. Mai, 09:10 Uhr" */
export function ago(iso) {
  const t = new Date(iso), diff = (Date.now() - t.getTime()) / 60000;
  if (!Number.isFinite(diff)) return '';
  if (diff < 1.5) return tr('gerade eben');
  if (diff < 60) return tr`vor ${count(Math.round(diff), tr('Minute'), tr('Minuten'))}`;
  const clock = clockText(t.getHours(), t.getMinutes());
  const day = `${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}`;
  if (day === today()) return tr`heute, ${clock}`;
  if (day === today(-1)) return tr`gestern, ${clock}`;
  return `${fmtDay(day, { year: day.slice(0, 4) !== today().slice(0, 4) })}, ${clock}`;
}
