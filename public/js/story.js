// Everything that is computed from the project: reading order, who is where,
// which relation holds at which point of the story, and the logic checks.

import { db, expert, ui } from './store.js';
import { ageAt, dateValue, escapeRe, fmtDate, gapText, norm, plural, short, sum, tr } from './lib.js';
import { KIN, RELATIONS, STATUS, TEMPLATES, TYPES } from './schema.js';

let memo = null;

/** Derived index of the project, rebuilt only when something changed. */
export function S() {
  if (memo && memo.rev === db.rev && memo.p === db.p && memo.book === ui.book) return memo;
  const p = db.p;
  const byId = new Map(p.entities.map((e) => [e.id, e]));
  const chapters = p.books.flatMap((b) => p.chapters.filter((c) => c.book === b.id));
  const inChapter = new Map(chapters.map((c) => [c.id, []]));
  for (const s of p.scenes) inChapter.get(s.chapter)?.push(s);
  const all = chapters.flatMap((c) => inChapter.get(c.id));
  const no = new Map(all.map((s, i) => [s.id, i + 1]));
  const chapterOf = new Map(chapters.map((c) => [c.id, c]));
  const shownChapters = ui.book === 'all' ? chapters : chapters.filter((c) => c.book === ui.book);
  const shown = shownChapters.flatMap((c) => inChapter.get(c.id));
  const chapterNo = new Map();
  for (const b of p.books) p.chapters.filter((c) => c.book === b.id).forEach((c, i) => chapterNo.set(c.id, i + 1));
  const label = new Map();
  for (const b of p.books) all.filter((s) => chapterOf.get(s.chapter).book === b.id).forEach((s, i) => label.set(s.id, i + 1));
  const years = {};
  for (const s of all) { const y = (s.when || '').split('-')[0]; if (y) years[y] = (years[y] || 0) + 1; }
  const mainYear = Object.keys(years).sort((a, b) => years[b] - years[a])[0] || '';
  memo = { rev: db.rev, p, book: ui.book, mainYear, byId, chapters, inChapter, all, no, label, chapterOf, chapterNo, shownChapters, shown };
  return memo;
}

export const name = (id) => S().byId.get(id)?.name || tr('Unbekannt');
export const firstName = (e) => (e ? (e.type === 'character' ? e.name.split(' ')[0] : e.name) : tr('Unbekannt'));
export const fmt = (when) => fmtDate(when);
export const ofType = (type) => db.p.entities.filter((e) => e.type === type);

/* ------------------------------------------------------------------ clock */

/** Position of the clock as a scene number. 0 means: before the story begins. */
export function clockIndex() {
  const { no, shown } = S();
  // Simple mode has no clock and always shows how things end
  if (expert() && ui.clock === 'start') return shown.length ? no.get(shown[0].id) - 1 : 0;
  if (expert() && no.has(ui.clock)) return no.get(ui.clock);
  return shown.length ? no.get(shown[shown.length - 1].id) : 0;
}
export const clockScene = () => (expert() && S().all[clockIndex() - 1]) || null;

/** State of a relation at a scene number, or null if it does not exist yet. */
export function relationAt(r, at) {
  const { no } = S();
  const begin = r.since ? no.get(r.since) ?? 0 : 0;
  if (begin > at) return null;
  let state = { type: r.type, label: r.label, strength: r.strength, fresh: begin === at && begin > 0, at: begin };
  const phases = [...(r.phases || [])].filter((x) => no.has(x.scene)).sort((a, b) => no.get(a.scene) - no.get(b.scene));
  for (const x of phases) {
    const n = no.get(x.scene);
    if (n > at) break;
    state = { type: x.type, label: x.label, strength: x.strength, fresh: n === at, at: n };
  }
  return state;
}

export const other = (r, id) => (r.from === id ? r.to : r.from);
export const relationsOf = (id) => db.p.relations.filter((r) => r.from === id || r.to === id);

/** "Vater von" reads differently depending on the side you look from. */
export function relationText(r, state, from) {
  if (r.kin === 'parent' && state.type === 'family') return from === r.to ? state.label || tr('Elternteil') : tr('Kind');
  return state.label || (r.kin ? KIN[r.kin] : RELATIONS[state.type].name);
}

/* ------------------------------------------------------------- appearances */

export const appears = (s, id) => s.cast.includes(id) || s.place === id || (s.items || []).includes(id);
export const scenesOf = (id, list = S().all) => list.filter((s) => appears(s, id));
export const firstSeen = (id) => { const s = scenesOf(id)[0]; return s ? S().no.get(s.id) : Infinity; };

/** Where everybody is after a given scene. */
export function whereabouts(at) {
  const { all } = S();
  const now = all[at - 1];
  const out = new Map();
  const upto = all.slice(0, at);
  for (const s of upto) {
    if (s.flashback && s !== now) { for (const c of s.cast) if (!out.has(c)) out.set(c, { place: s.place, here: false, ghost: true, scene: s.id }); continue; }
    if (now?.flashback && s === now) continue;
    for (const c of s.cast) if (s.place) out.set(c, { place: s.place, here: s === now, ghost: false, scene: s.id });
  }
  if (now?.flashback) { for (const v of out.values()) v.away = true; for (const c of now.cast) out.set(c, { place: now.place, here: true, ghost: false, scene: now.id }); }
  return out;
}

/** The places a character visits, in reading order, up to a scene number. */
export function journey(id, at) {
  const stops = [];
  for (const s of S().all.slice(0, at)) {
    if (!s.cast.includes(id) || !s.place || s.flashback) continue;
    if (stops.at(-1)?.place !== s.place) stops.push({ place: s.place, scene: s.id });
  }
  return stops;
}

/** How many scenes two characters share, or a character spends at a place. */
export function together(at) {
  const pairs = new Map();
  const add = (a, b, s) => { const k = a < b ? a + '|' + b : b + '|' + a; const v = pairs.get(k) || { a: a < b ? a : b, b: a < b ? b : a, n: 0, scenes: [] }; v.n++; v.scenes.push(s.id); pairs.set(k, v); };
  for (const s of S().all.slice(0, at)) {
    s.cast.forEach((a, i) => { s.cast.slice(i + 1).forEach((b) => add(a, b, s)); if (s.place) add(a, s.place, s); });
  }
  return [...pairs.values()];
}

/* --------------------------------------------------------- text and search */

let nameIndex = null;
function names() {
  if (nameIndex?.rev === db.rev && nameIndex.p === db.p) return nameIndex;
  const map = new Map();
  const add = (word, id) => { const w = (word || '').trim(); if (w.length < 3) return; if (map.has(w) && map.get(w) !== id) map.set(w, null); else map.set(w, id); };
  for (const e of db.p.entities) {
    if (['lore', 'note', 'group'].includes(e.type)) continue;
    add(e.name, e.id);
    if (e.type === 'character') add(e.name.split(' ')[0], e.id);
    (e.aliases || []).forEach((a) => add(a, e.id));
  }
  for (const [k, v] of map) if (!v) map.delete(k);
  const words = [...map.keys()].sort((a, b) => b.length - a.length).map(escapeRe);
  nameIndex = { rev: db.rev, p: db.p, map, re: words.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${words.join('|')})(?:s|’s|'s)?(?![\\p{L}\\p{N}])`, 'gu') : null };
  return nameIndex;
}

/** Finds every known name in a text: [{ id, start, end }]. */
export function mentions(text) {
  const { re, map } = names();
  if (!re || !text) return [];
  return [...text.matchAll(re)].map((m) => ({ id: map.get(m[1]), start: m.index, end: m.index + m[0].length }));
}

export function search(q, limit = 40) {
  const needle = norm(q).trim();
  const { all, chapters, label } = S();
  const hits = [];
  const test = (title, body, make) => {
    const t = norm(title);
    if (!needle) return;
    const at = t.indexOf(needle);
    if (at >= 0) hits.push({ ...make, score: at === 0 ? 0 : 1 });
    else if (norm(body).includes(needle)) hits.push({ ...make, score: 2, found: body });
  };
  for (const e of db.p.entities) test(e.name + ' ' + (e.aliases || []).join(' '), Object.values(e).filter((v) => typeof v === 'string' && !v.startsWith('data:')).join(' '), { kind: 'entity', id: e.id, title: e.name, sub: TYPES[e.type].one });
  for (const s of all) test(s.title, [s.summary, s.goal, s.conflict, s.outcome, s.note].join(' '), { kind: 'scene', id: s.id, title: s.title, sub: tr`Szene ${label.get(s.id)}` });
  for (const c of chapters) test(c.title, '', { kind: 'chapter', id: c.id, title: c.title, sub: tr('Kapitel') });
  for (const t of db.p.threads) test(t.title, t.note, { kind: 'thread', id: t.id, title: t.title, sub: tr('Handlungsstrang') });
  for (const a of db.p.seeds) test(a.title, a.note, { kind: 'seed', id: a.id, title: a.title, sub: tr('Andeutung') });
  return hits.sort((a, b) => a.score - b.score).slice(0, limit);
}

/* ------------------------------------------------------------------ words */

export const words = (list) => sum(list, (s) => s.words);
export const share = (s) => STATUS[s.status]?.share ?? 0;

/* ----------------------------------------------------------------- checks */

export function checks() {
  const { shown, all, no, label, byId } = S();
  const out = [];
  const add = (level, key, title, text, scenes = [], ids = []) => out.push({ level, key, title, text, scenes, ids });
  const nr = (s) => tr`Szene ${label.get(s.id)} „${s.title}“`;
  const working = shown.filter((s) => s.status !== 'idea');

  // One person, two places, same time
  const timed = working.filter((s) => dateValue(s.when) !== null && /T/.test(s.when)).map((s) => ({ s, t: dateValue(s.when) }));
  timed.forEach((a, i) => timed.slice(i + 1).forEach((b) => {
    if (Math.abs(a.t - b.t) > 15 || !a.s.place || !b.s.place || a.s.place === b.s.place) return;
    for (const c of a.s.cast.filter((x) => b.s.cast.includes(x))) {
      add('error', `twice:${c}:${a.s.id}:${b.s.id}`, tr`${name(c)} ist an zwei Orten zugleich`, tr`${fmtDate(a.s.when)}: ${name(a.s.place)} in ${nr(a.s)} und ${name(b.s.place)} in ${nr(b.s)}.`, [a.s.id, b.s.id], [c]);
    }
  }));

  // Alive at the time of the scene?
  for (const s of working) for (const id of s.cast) {
    const c = byId.get(id);
    const t = dateValue(s.when);
    if (!c || t === null) continue;
    if (c.died && t > dateValue(c.died) + 1440) add('error', `dead:${id}:${s.id}`, tr`${c.name} lebt hier nicht mehr`, tr`Gestorben am ${fmtDate(c.died)}, tritt aber in ${nr(s)} am ${fmtDate(s.when)} auf.`, [s.id], [id]);
    if (c.born && t < dateValue(c.born)) add('error', `unborn:${id}:${s.id}`, tr`${c.name} ist hier noch nicht geboren`, tr`Geboren am ${fmtDate(c.born)}, ${nr(s)} spielt am ${fmtDate(s.when)}.`, [s.id], [id]);
  }

  // Time runs backwards without being marked as a flashback
  let last = null;
  for (const s of working) {
    const t = dateValue(s.when);
    if (t === null || s.flashback) continue;
    if (last && t < last.t) add('warn', `back:${s.id}`, tr('Die Zeit springt zurück'), tr`${nr(s)} spielt ${gapText(last.t - t)} vor ${nr(last.s)}, ist aber nicht als Rückblende markiert.`, [last.s.id, s.id]);
    last = { t, s };
  }

  // Hints that never pay off
  for (const a of db.p.seeds) {
    if (a.setup && !no.has(a.setup)) continue;
    if (a.setup && !a.payoff) add('warn', `open:${a.id}`, tr`„${a.title}“ wird nie aufgelöst`, tr`Angelegt in ${nr(all[no.get(a.setup) - 1])}.`, [a.setup]);
    if (!a.setup && a.payoff) add('warn', `sudden:${a.id}`, tr`„${a.title}“ kommt aus dem Nichts`, tr('Die Auflösung hat keine Andeutung.'), [a.payoff]);
    if (a.setup && a.payoff && no.get(a.setup) > no.get(a.payoff)) add('error', `order:${a.id}`, tr`„${a.title}“ wird vor der Andeutung aufgelöst`, '', [a.payoff, a.setup]);
  }

  for (const s of working) {
    if (!s.pov) add('warn', `pov:${s.id}`, tr('Szene ohne Perspektive'), tr`Aus wessen Sicht wird ${nr(s)} erzählt?`, [s.id]);
    else if (!s.cast.includes(s.pov)) add('warn', `povout:${s.id}`, tr('Erzählt, aber nicht dabei'), tr`${name(s.pov)} trägt die Perspektive in ${nr(s)}, fehlt aber in der Besetzung.`, [s.id], [s.pov]);
    if (!s.place) add('warn', `place:${s.id}`, tr('Szene ohne Ort'), tr`Wo spielt ${nr(s)}?`, [s.id]);
  }

  // Characters who vanish or never enter
  const people = ofType('character');
  for (const c of people) {
    const mine = working.filter((s) => s.cast.includes(c.id));
    if (!mine.length) { if (c.role !== 'extra' && !all.some((s) => s.cast.includes(c.id))) add('hint', `never:${c.id}`, tr`${c.name} tritt nie auf`, tr('Die Figur steht in keiner Szene.'), [], [c.id]); continue; }
    const present = mine.filter((s) => !s.flashback);
    const end = present.length ? working.indexOf(present.at(-1)) : -1;
    if (!c.died && present.length >= 2 && working.length >= 10 && end >= 0 && end < working.length * 0.65) add('hint', `gone:${c.id}`, tr`${c.name} verschwindet aus der Geschichte`, tr`Letzter Auftritt in ${nr(present.at(-1))}. Danach folgen ${plural(working.length - end - 1, tr('Szene'), tr('Szenen'))}.`, [present.at(-1).id], [c.id]);
    if (c.role === 'lead' || c.role === 'rival') {
      let prev = null;
      for (const s of mine) { const i = working.indexOf(s); if (prev !== null && i - prev > 6) add('hint', `gap:${c.id}:${s.id}`, tr`${c.name} fehlt lange`, tr`${plural(i - prev - 1, tr('Szene'), tr('Szenen'))} ohne Auftritt vor ${nr(s)}.`, [s.id], [c.id]); prev = i; }
    }
  }
  for (const o of ofType('place')) if (!all.some((s) => s.place === o.id) && !db.p.entities.some((x) => x.parent === o.id)) add('hint', `unused:${o.id}`, tr`${o.name} wird nie besucht`, tr('Keine Szene spielt an diesem Ort.'), [], [o.id]);

  // Plot threads that go cold
  for (const t of db.p.threads) {
    let prev = null;
    for (const s of working.filter((x) => x.threads.includes(t.id))) { const i = working.indexOf(s); if (prev !== null && i - prev > 6) add('hint', `cold:${t.id}:${s.id}`, tr`„${t.title}“ ruht lange`, tr`${plural(i - prev - 1, tr('Szene'), tr('Szenen'))} Pause vor ${nr(s)}.`, [s.id]); prev = i; }
  }

  // Names that are easy to mix up
  const firsts = people.map((c) => [c, norm(firstName(c))]);
  firsts.forEach(([a, x], i) => firsts.slice(i + 1).forEach(([b, y]) => {
    if (x === y || distance(x, y) <= 1 || (x.length > 3 && x.slice(0, 3) === y.slice(0, 3))) add('hint', `alike:${a.id}:${b.id}`, tr`${firstName(a)} und ${firstName(b)} klingen ähnlich`, tr('Leser verwechseln Namen, die gleich beginnen.'), [], [a.id, b.id]);
  }));

  // Names in the text that are missing from the scene
  for (const s of working) for (const id of missingFromScene(s)) if (byId.get(id)?.type === 'character') add('hint', `text:${s.id}:${id}`, tr`${name(id)} steht im Text, aber nicht in der Szene`, tr`Erwähnt in ${nr(s)}.`, [s.id], [id]);

  const rank = { error: 0, warn: 1, hint: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

/** Characters and things named in the text of a scene but not listed in it. */
export function missingFromScene(s) {
  const text = db.p.texts?.[s.id];
  if (!text) return [];
  const known = new Set([...s.cast, ...(s.items || []), ...(s.mentioned || [])]);
  return [...new Set(mentions(text).map((m) => m.id))].filter((id) => !known.has(id) && ['character', 'item'].includes(S().byId.get(id)?.type));
}

export const openChecks = () => checks().filter((c) => !db.p.ignored.includes(c.key));

function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/* ----------------------------------------------------------------- export */

export function beats() {
  const t = TEMPLATES[db.p.beats.template] || TEMPLATES.three;
  return t.beats.map((b, i) => ({ ...b, i, scene: db.p.beats.scenes[i] || '' }));
}

export const ageText = (c, when) => { const a = ageAt(c.born, when); return a === null || a < 0 ? '' : plural(a, tr('Jahr'), tr('Jahre')); };
export const sceneLine = (s) => [s.place && name(s.place), fmtDate(s.when, { year: !(s.when || '').startsWith(S().mainYear + '-') })].filter(Boolean).join(', ');
export const summaryOf = (e) => short(e.summary || e.text || '', 120);
