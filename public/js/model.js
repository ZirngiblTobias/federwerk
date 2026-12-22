// The shape of a project. clean() turns anything into a valid project: unknown
// parts are dropped, wrong types are repaired. The server runs it on every
// change and every import, so views can rely on what they read.

import { KEYS } from './diff.js';
import { countWords } from './lib.js';

export const FORMAT = 1;

/* ------------------------------------------------------------ value types */

const text = (max = 20000) => (v) => (typeof v === 'string' ? v.slice(0, max) : v === null || v === undefined ? '' : ['number', 'boolean'].includes(typeof v) ? String(v) : '');
const number = (lo, hi, def = 0) => (v) => { const n = typeof v === 'string' && v.trim() ? Number(v) : v; return typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
const whole = (lo, hi, def = 0) => { const f = number(lo, hi, def); return (v) => Math.round(f(v)); };
const flag = (v) => v === true;
const oneOf = (list, def = list[0]) => (v) => (list.includes(v) ? v : def);
const matching = (re) => (v) => (typeof v === 'string' && re.test(v) ? v : '');
const strict = (re) => (v) => (typeof v === 'string' && re.test(v) ? v : undefined);
const ID = /^[\w-]{1,60}$/;
const id = strict(ID);
const ref = matching(ID);
const word = strict(/^[a-z]{1,20}$/);
const color = strict(/^#[0-9a-f]{6}$/i);
const when = matching(/^-?\d{1,6}-\d{2}-\d{2}(T\d{2}:\d{2})?$/);
const day = matching(/^\d{4}-\d{2}-\d{2}$/);
const stamp = strict(/^\d{4}-\d{2}-\d{2}T[\d:.]{5,15}Z$/);
const https = matching(/^https:\/\/[^\s"'<>]{4,2000}$/i);
const image = (v) => (typeof v === 'string' && (/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) || /^api\/projects\/[\w-]+\/images\/[0-9a-f]{64}$/.test(v) || /^builtin:[a-z]+$/.test(v)) ? v : '');

const listOf = (fn, max = 200) => (v) => (Array.isArray(v) ? v.slice(0, max).map(fn).filter((x) => x !== undefined && x !== '') : []);
const refs = (max) => { const f = listOf(id, max); return (v) => [...new Set(f(v))]; };

/** An object with known fields. Missing optional fields stay missing. */
const object = (fields, { need = {}, other = null } = {}) => (v) => {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const out = {};
  for (const [k, value] of Object.entries(v)) {
    const fn = Object.hasOwn(fields, k) ? fields[k] : other?.(k);
    if (!fn || value === undefined) continue;
    const c = fn(value);
    if (c !== undefined) out[k] = c;
  }
  for (const [k, make] of Object.entries(need)) if (out[k] === undefined) out[k] = typeof make === 'function' ? make() : make;
  return out;
};
/** An object used as a map: free keys, one type of value. */
const mapOf = (fn, max = 6000, key = ID) => (v) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => key.test(k) && k !== '__proto__' && k !== 'constructor' && k !== 'prototype').slice(0, max).map(([k, x]) => [k, fn(x)]).filter(([, x]) => x !== undefined)) : {});
/** A list of records with identity. Broken or repeated ones are dropped. */
const records = (fn, key = 'id', max = 6000) => (v) => {
  const seen = new Set();
  return (Array.isArray(v) ? v.slice(0, max) : []).map(fn).filter((r) => r && r[key] !== undefined && r[key] !== '' && !seen.has(r[key]) && seen.add(r[key]));
};

/* --------------------------------------------------------------- records */

export const ENTITY_TYPES = ['character', 'place', 'group', 'item', 'lore', 'note'];
export const RELATION_TYPES = ['family', 'love', 'friend', 'conflict', 'secret', 'work', 'bond'];
export const SAMPLE_KINDS = ['short', 'novel'];
/** How one project belongs to another: this one is the ... of that one. */
export const LINK_TYPES = ['sequel', 'prequel', 'universe'];
export const STATES = ['idea', 'planned', 'draft', 'revise', 'done'];

const spot = object({ x: number(-1e5, 1e5), y: number(-1e5, 1e5) }, { need: { x: 0, y: 0 } });
const relationType = oneOf(RELATION_TYPES, 'friend');

const anyEntity = object({
  id, type: oneOf(ENTITY_TYPES, 'note'), name: text(300), aliases: listOf(text(200), 60), tags: listOf(text(100), 60), summary: text(),
  role: oneOf(['lead', 'rival', 'support', 'extra'], 'support'), color, image, vignette: word, parent: ref, members: refs(500), inNet: flag, offNet: flag,
  born: when, died: when, url: text(2000),
  portrait: object({ skin: whole(0, 5, 1), hair: color, style: word, beard: word, hat: word, hatColor: color, top: word, topColor: color, back: color, mouth: word, brows: word, glasses: flag, old: flag }),
  from: object({ project: ref, id: ref }, { need: { project: '', id: '' } }),
  arc: listOf(object({ scene: ref, text: text() }, { need: { scene: '', text: '' } }), 300),
  interview: mapOf(text(), 40, /^\d{1,2}$/),
  custom: listOf(object({ label: text(300), value: text() }, { need: { label: '', value: '' } }), 100),
}, { need: { type: 'note', name: '' }, other: (k) => (/^[a-z][A-Za-z]{1,24}$/.test(k) ? text() : null) });
export const THREAD_COLORS = ['#D6273C', '#2B66C4', '#B0418C', '#B9770E', '#0F8B8D', '#6B4BB8', '#4F7C46', '#8A4B32'];
/** People and groups are drawn in a color of their own, so each of them has one. */
const entity = (v) => {
  const e = anyEntity(v);
  if (e && !e.color && ['character', 'group'].includes(e.type)) e.color = THREAD_COLORS[[...String(e.id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % THREAD_COLORS.length];
  return e;
};

const phase = object({ scene: ref, type: relationType, label: text(500), strength: whole(1, 5, 3) }, { need: { scene: '', type: 'friend', label: '', strength: 3 } });
const relation = object({ id, from: ref, to: ref, type: relationType, label: text(500), strength: whole(1, 5, 3), since: ref, kin: oneOf(['parent', 'partner', 'sibling', ''], ''), note: text(), phases: listOf(phase, 200) }, { need: { from: '', to: '', type: 'friend', label: '', strength: 3 } });
const doc = (v) => (v === null ? null : object({ url: https, demo: flag })(v) ?? null);
const chapter = object({ id, book: ref, title: text(500), act: whole(1, 9, 1), target: whole(0, 1e7), doc, tab: text(120), summary: text() }, { need: { book: '', title: '', act: 1, target: 0 } });
const scene = object({
  id, chapter: ref, title: text(500), when, place: ref, pov: ref, cast: refs(300), items: refs(300), threads: refs(60), mentioned: refs(500), tension: whole(1, 10, 5), status: oneOf(STATES),
  words: whole(0, 1e7), target: whole(0, 1e7), summary: text(), goal: text(), conflict: text(), outcome: text(), note: text(), mood: mapOf(whole(-3, 3), 300), flashback: flag, heading: text(120),
}, { need: { chapter: '', title: '', when: '', place: '', pov: '', cast: () => [], items: () => [], threads: () => [], tension: 5, status: 'idea', words: 0, target: 0, summary: '' } });
const pinned = object({ id, kind: oneOf(['note', 'entity', 'image'], 'note'), x: number(-1e5, 1e5), y: number(-1e5, 1e5), w: number(80, 2000, 220), color, text: text(), ref, src: image }, { need: { kind: 'note', x: 0, y: 0 } });
const comment = object({ id, on: matching(/^(entity|relation|scene|chapter):[\w-]{1,60}$/), by: ref, name: text(200), at: stamp, text: text(5000), done: flag }, { need: { on: '', by: '', name: '', text: '' } });

export const calendarShape = (v) => {
  if (v === null) return null;
  const c = object({ name: text(100), era: text(30), months: listOf(object({ name: text(60), days: whole(1, 99, 30) }, { need: { name: '', days: 30 } }), 40), week: listOf(text(40), 20) }, { need: { name: '', era: '', months: () => [], week: () => [] } })(v);
  return c?.months.length ? c : null;
};

/** One entry per top-level field of a project. */
export const FIELDS = {
  id, v: whole(1, 99, FORMAT), sample: (v) => (v === true ? 'novel' : SAMPLE_KINDS.includes(v) ? v : ''), title: text(300), genre: text(300), author: text(300), logline: text(), themes: listOf(text(200), 60),
  goals: object({ words: whole(0, 1e8), daily: whole(0, 1e6), deadline: day }, { need: { words: 0, daily: 0, deadline: '' } }),
  books: records(object({ id, title: text(300), doc: https, sync: flag }, { need: { title: '' } }), 'id', 60),
  chapters: records(chapter), scenes: records(scene), entities: records(entity), relations: records(relation),
  threads: records(object({ id, title: text(300), color, note: text() }, { need: { title: '', color: '#D6273C', note: '' } }), 'id', 200),
  seeds: records(object({ id, title: text(500), setup: ref, payoff: ref, note: text() }, { need: { title: '', setup: '', payoff: '', note: '' } })),
  events: records(object({ id, title: text(500), when, place: ref, cast: refs(300) }, { need: { title: '', when: '', place: '', cast: () => [] } })),
  comments: records(comment),
  beats: object({ template: word, scenes: (v) => (Array.isArray(v) ? Array.from(v.slice(0, 60), ref) : []) }, { need: { template: 'three', scenes: () => [] } }),
  map: object({ image, pins: mapOf(spot), h: number(100, 5000, 800) }, { need: { image: '', pins: () => ({}) } }),
  board: object({ items: records(pinned), links: (v) => (Array.isArray(v) ? v.slice(0, 6000).filter((l) => Array.isArray(l) && l.length === 2 && l.every((x) => typeof x === 'string' && ID.test(x))) : []) }, { need: { items: () => [], links: () => [] } }),
  net: object({ pos: mapOf(spot) }, { need: { pos: () => ({}) } }),
  texts: mapOf(text(2_000_000)), excerpt: mapOf(flag),
  log: records(object({ date: day, words: whole(-1e7, 1e7) }, { need: { words: 0 } }), 'date', 20000),
  ignored: listOf(text(300), 5000), calendar: calendarShape, ai: flag,
  was: refs(20), // ids this project had before it was read from a file
  links: records(object({ id, type: oneOf(LINK_TYPES), to: ref, title: text(300) }, { need: { type: 'sequel', to: '', title: '' } }), 'id', 60),
  lang: oneOf(['', 'de', 'en']), quotes: oneOf(['', 'low', 'angle', 'swiss', 'english', 'single']),
};

const REQUIRED = {
  v: FORMAT, title: 'Ohne Titel', genre: '', author: '', logline: '', themes: [], goals: { words: 80000, daily: 500, deadline: '' }, books: [], chapters: [], scenes: [], entities: [], relations: [],
  threads: [], seeds: [], events: [], comments: [], beats: { template: 'three', scenes: [] }, map: { image: '', pins: {} }, board: { items: [], links: [] }, net: { pos: {} }, texts: {}, log: [], ignored: [], links: [],
};

/** Is this something clean() can make a project of? */
export const looksLikeProject = (v) => !!v && typeof v === 'object' && ['entities', 'scenes', 'relations'].every((k) => Array.isArray(v[k]));

/** What a project was called before it gets a new id. */
export const formerIds = (p, id) => [...new Set([...(p.was || []), p.id])].filter((x) => x && x !== id).slice(-20);

/** Returns a valid project made from any object. */
export function clean(input) {
  const out = {};
  for (const [k, fn] of Object.entries(FIELDS)) {
    const v = Object.hasOwn(input, k) && input[k] !== undefined ? fn(input[k]) : undefined;
    if (v !== undefined) out[k] = v; else if (Object.hasOwn(REQUIRED, k)) out[k] = structuredClone(REQUIRED[k]);
  }
  if (!out.books.length) out.books.push({ id: 'b1', title: out.title });
  tidy(out);
  // An excerpt says nothing about how long the scene is
  for (const s of out.scenes) if (out.texts[s.id] && !out.excerpt?.[s.id]) s.words = countWords(out.texts[s.id]);
  return out;
}

/** Cleans only the parts of a project that a list of operations touched. */
export function cleanTouched(p, ops) {
  const whole = new Set(), single = new Map();
  for (const { o, p: path } of ops) {
    if (KEYS[path[0]] && path[1]?.startsWith('#') && o !== 'order') { if (o === 'set' || path.length > 2) (single.get(path[0]) || single.set(path[0], new Set()).get(path[0])).add(path[1].slice(1)); } else whole.add(path[0]);
  }
  for (const k of whole) {
    if (!Object.hasOwn(FIELDS, k)) { delete p[k]; continue; }
    const v = p[k] === undefined ? undefined : FIELDS[k](p[k]);
    if (v === undefined) { if (Object.hasOwn(REQUIRED, k)) p[k] = structuredClone(REQUIRED[k]); else delete p[k]; } else p[k] = v;
  }
  for (const [k, ids] of single) {
    if (whole.has(k)) continue;
    const key = KEYS[k];
    p[k] = p[k].flatMap((r) => (ids.has(String(r?.[key])) ? FIELDS[k]([r]) : [r]));
  }
  return tidy(p);
}

/** Removes references to things that no longer exist. */
export function tidy(p) {
  const has = (list) => { const s = new Set(list.map((x) => x.id)); return (x) => s.has(x); };
  if (!p.books.length) p.books.push({ id: 'b1', title: p.title });
  const book = has(p.books);
  for (const c of p.chapters) if (!book(c.book)) c.book = p.books[0].id;
  const chapterOk = has(p.chapters), entityOk = has(p.entities);
  p.scenes = p.scenes.filter((s) => chapterOk(s.chapter));
  const sceneOk = has(p.scenes), threadOk = has(p.threads);
  const only = (list, ok) => (list && list.some((x) => !ok(x)) ? list.filter(ok) : list);
  const drop = (o, k, ok) => { if (o[k] && !ok(o[k])) o[k] = ''; };
  p.relations = only(p.relations, (r) => entityOk(r.from) && entityOk(r.to) && r.from !== r.to);
  for (const r of p.relations) { drop(r, 'since', sceneOk); if (r.phases) r.phases = only(r.phases, (x) => sceneOk(x.scene)); }
  for (const e of p.entities) { drop(e, 'parent', entityOk); if (e.members) e.members = only(e.members, entityOk); if (e.arc) e.arc = only(e.arc, (x) => !x.scene || sceneOk(x.scene)); }
  for (const s of p.scenes) {
    s.cast = only(s.cast, entityOk);
    s.threads = only(s.threads, threadOk);
    if (s.items) s.items = only(s.items, entityOk);
    if (s.mentioned) s.mentioned = only(s.mentioned, entityOk);
    drop(s, 'place', entityOk);
    drop(s, 'pov', entityOk);
    for (const k of Object.keys(s.mood || {})) if (!entityOk(k)) delete s.mood[k];
  }
  for (const e of p.events) { e.cast = only(e.cast, entityOk); drop(e, 'place', entityOk); }
  for (const s of p.seeds) { drop(s, 'setup', sceneOk); drop(s, 'payoff', sceneOk); }
  if (p.beats.scenes.some((s) => s && !sceneOk(s))) p.beats.scenes = p.beats.scenes.map((s) => (s && sceneOk(s) ? s : ''));
  for (const [map, ok] of [[p.map.pins, entityOk], [p.net.pos, entityOk], [p.texts, sceneOk], [p.excerpt || {}, sceneOk]]) for (const k of Object.keys(map)) if (!ok(k)) delete map[k];
  p.board.items = only(p.board.items, (i) => i.kind !== 'entity' || entityOk(i.ref));
  const pinOk = has(p.board.items);
  p.board.links = only(p.board.links, ([a, b]) => pinOk(a) && pinOk(b));
  return p;
}

/** Calls fn for every picture in a project; what fn returns replaces it. */
export function eachImage(p, fn) {
  const swap = (o, k) => { if (o?.[k]) { const v = fn(o[k]); if (v !== undefined && v !== o[k]) o[k] = v; } };
  for (const e of p.entities) swap(e, 'image');
  for (const i of p.board.items) swap(i, 'src');
  swap(p.map, 'image');
  return p;
}
