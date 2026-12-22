// Holds the open project and the interface state. All changes go through
// commit(), which gives every change undo, saving and a redraw. Where the data
// lives is up to the backend: a server, or this browser in the demo.

import { countWords, debounce, LANG, tr, uid } from './lib.js';
import { today, useCalendar } from './calendar.js';
import { apply, diff, join } from './diff.js';
import { clean, formerIds, looksLikeProject } from './model.js';
import { atEnd, carry, idsFor } from './library.js';
import { emptyProject } from './sample.js';
import { SAMPLES } from './samples.js';
import * as local from './backend-local.js';
import * as remote from './backend-server.js';

export const online = document.documentElement.dataset.backend === 'server';
const backend = online ? remote : local;

export const db = { p: null, rev: 0, list: [] };
/** Who is using the app, and what the server can do. */
export const me = { id: '', name: '', color: '#D6273C', admin: false, role: 'owner' };
/** solo: this is the program for one person, not a server people log in to. */
export const server = { version: '', solo: false, google: false, ai: false, aiHost: '', aiModel: '' };
/** Everybody in this project; here lists who has it open right now. */
export const people = { members: [], here: [], google: [] };
/** Personal settings. They follow the account, not the browser. */
export const prefs = { mode: '', theme: '', size: '', lang: '', ai: true, welcomed: false, seen: {} };
export const status = { state: 'saved' };

export const expert = () => prefs.mode === 'expert';
export const canEdit = () => me.role !== 'reader';

export const ui = {
  view: 'netz', hint: 0, clock: 's15', book: 'b1', sel: null, param: '',
  net: { mode: 'relations', layers: { character: true, place: true, group: true, item: false }, off: [], labels: false },
  strands: { mode: 'threads', order: 'told' },
  tree: { threads: true },
  codex: { type: 'character', q: '', tag: '' },
  curve: { people: ['jette'] },
  write: { chapter: 'k03', scene: 's06' },
};

const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const emit = (info = {}) => listeners.forEach((fn) => fn(info));
const signals = new Map();
/** Rare events the interface reacts to: gone, expired, refused. */
export const on = (name, fn) => signals.set(name, fn);
const signal = (name, ...args) => signals.get(name)?.(...args);

/* ------------------------------------------------------------- interface */

const UI = 'federwerk.v1.ui.';
const readUi = (id) => { try { return JSON.parse(localStorage.getItem(UI + id)); } catch { return null; } };
export const saveView = debounce(() => { if (db.p) try { localStorage.setItem(UI + db.p.id, JSON.stringify({ ...ui, sel: null })); } catch { /* optional */ } }, 300);

function takeUi(saved) {
  ui.sel = null;
  ui.clock = SAMPLES[db.p.sample]?.clock || 'end';
  ui.book = db.p.books[0]?.id || 'all';
  ui.write = { chapter: '', scene: '' };
  ui.curve = { people: db.p.entities.filter((e) => e.role === 'lead').slice(0, 1).map((e) => e.id) };
  for (const k of Object.keys(ui)) if (k !== 'sel' && saved?.[k] !== undefined && saved[k] !== null) ui[k] = typeof ui[k] === 'object' && ui[k] && !Array.isArray(ui[k]) ? { ...ui[k], ...saved[k] } : saved[k];
}

export async function setPrefs(values) {
  Object.assign(prefs, values);
  await backend.savePrefs({ ...prefs }).catch(() => { /* works for this visit */ });
}

/* -------------------------------------------------------------- projects */

let shadow = null; // the project as of the last commit
let pending = null;
/** fn hands over what is still being typed. It runs before anybody needs the whole project. */
export const beforeRead = (fn) => { pending = fn; };

function adopt(d) {
  db.p = d.project;
  db.rev++;
  shadow = structuredClone(db.p);
  me.role = d.role;
  Object.assign(people, { members: d.members || [], google: d.google || [], here: [] });
  undoStack.length = redoStack.length = 0;
  useCalendar(db.p.calendar);
}

backend.listen({
  current: () => { pending?.(); return db.p; },
  status: (s) => { if (status.state === s.state) return; status.state = s.state; document.dispatchEvent(new CustomEvent('saved')); },
  /** The backend has a newer state: somebody else changed something. */
  replace(p, change) {
    db.p = p;
    db.rev++;
    shadow = structuredClone(p);
    useCalendar(p.calendar);
    if (ui.sel?.kind !== 'pair' && ui.sel && !find[ui.sel.kind]?.(ui.sel.id)) ui.sel = null;
    signal('remote', change);
  },
  people(d) { for (const k of ['members', 'google']) if (d[k]) people[k] = d[k]; const mine = people.members.find((m) => m.id === me.id); if (mine) me.role = mine.role; signal('remote', {}); },
  here(list) { people.here = list; signal('here'); },
  gone: () => signal('gone'), expired: () => signal('expired'), refused: (text) => signal('refused', text),
});

/** Finds out who is there. Returns { setup, user }. */
export async function session() {
  const s = await backend.session();
  if (s.user) enter(s);
  return s;
}
export function enter({ user, server: info }) {
  Object.assign(me, { id: user.id, name: user.name, login: user.login, color: user.color, admin: user.admin });
  Object.assign(prefs, { mode: '', theme: '', size: '', lang: '', ai: true, welcomed: false, seen: {} }, user.prefs);
  Object.assign(server, info);
}

let placeholder = ''; // the example that boot() made up because there was nothing yet

/** An example that is only here to look at: one's own, not shared and never changed. */
const untouched = (p) => !!p.sample && p.fresh && p.role === 'owner' && p.people === 1;
/** Such examples follow the language of the page. Resolves to the id that id has now. */
async function translateSamples(id) {
  const old = db.list.filter((p) => untouched(p) && (p.lang || 'de') !== LANG);
  for (const p of old) {
    const now = await backend.create({ ...SAMPLES[p.sample].make(), was: formerIds(p) });
    await backend.remove(p.id);
    if (p.id === id) id = now;
  }
  if (old.length) db.list = await backend.list();
  return id;
}

/** Opens the last project, or an example if there is none. */
export async function boot(kept) {
  db.list = await backend.list();
  if (!db.list.length) { placeholder = await backend.create(SAMPLES.short.make()); db.list = await backend.list(); await load(placeholder); return; }
  const last = await translateSamples(kept?.project?.id || backend.lastOpened());
  if (!prefs.welcomed && db.list.length === 1 && untouched(db.list[0])) placeholder = db.list[0].id;
  await load(db.list.some((p) => p.id === last) ? last : db.list[0].id, kept);
}

async function load(id, kept) {
  adopt(await backend.open(id, kept?.project));
  takeUi(kept?.ui || readUi(id));
}
export async function openProject(id) {
  await load(id);
  db.list = await backend.list();
  emit({ full: true });
}
async function start(project) {
  const id = await backend.create(project);
  await openProject(id);
}
/** Reads another project without opening it. */
export const peekProject = (id) => backend.peek(id);

/**
 * Creates one or several projects. rows: [{ title, type, to, packs }]; to is
 * the id of a project, or the number of an earlier row. Opens the first one.
 */
export async function newProjects(rows) {
  const made = [];
  for (const { title, type, to, packs = [] } of rows) {
    const p = emptyProject(title), target = typeof to === 'number' ? made[to] : db.list.find((x) => x.id === to);
    p.author = db.p?.sample ? '' : db.p?.author || '';
    if (type && target) {
      p.links = [{ id: uid('l'), type, to: target.id, title: target.title }];
      if (typeof to !== 'number' && packs.length) {
        const src = await backend.peek(to);
        for (const k of ['lang', 'quotes', 'author', 'genre']) if (src[k]) p[k] = src[k];
        if (packs.includes('world') && src.calendar) p.calendar = src.calendar;
        carry(src, p, idsFor(src, packs), { end: atEnd(type), newId: () => uid('e') });
      }
    }
    made.push({ id: await backend.create(p), title: p.title });
  }
  await openProject(made[0].id);
  return made;
}
export const refreshList = async () => { await flush(); db.list = await backend.list(); };

/** Opens one of the examples. fresh throws away what was changed in it. */
export async function openSample(kind = 'short', { fresh = false } = {}) {
  const old = db.list.find((p) => p.sample === kind && (!p.role || p.role === 'owner'));
  if (old && !fresh) { if (old.id !== db.p?.id) await openProject(old.id); return; }
  if (old) await backend.remove(old.id);
  try { localStorage.removeItem(UI + (old?.id || SAMPLES[kind].id)); } catch { /* optional */ }
  await start({ ...SAMPLES[kind].make(), ...(old ? { was: formerIds(old) } : {}) });
  // On the very first visit the other example was only there to fill the page
  if (placeholder && placeholder !== db.p.id) { const id = placeholder; placeholder = ''; await backend.remove(id); await refreshList(); emit({ full: true }); }
}

export async function deleteProject(id) {
  await backend.remove(id);
  db.list = await backend.list();
  if (db.p.id !== id) return;
  if (db.list[0]) await openProject(db.list[0].id); else await start(SAMPLES.short.make());
}

export async function importProject(data) {
  if (!looksLikeProject(data)) throw new Error(tr('Das ist keine Federwerk-Datei.'));
  await start({ ...clean(data), sample: '' });
}
export const exportProject = async () => { pending?.(); await backend.flush(); return backend.exportProject(db.p); };
export const look = (sel = '') => backend.look(ui.view, ui.sel ? `${ui.sel.kind}:${ui.sel.id}` : sel);
export const flush = async () => { pending?.(); await backend.flush(); };
/** Saves what is open and ends the live connection, before logging out. */
export const leave = async () => { pending?.(); await backend.flush(); backend.leave(); };

/* ------------------------------------------------------- changes and undo */

const undoStack = [];
const redoStack = [];
let lastKey = '';
let lastAt = 0;

/**
 * Applies a change to the project.
 * key: changes with the same key in quick succession share one undo step.
 * origin: an element whose own content must not be redrawn (it has the focus).
 * open: also allowed for people who only read, such as writing a comment.
 */
export function commit(label, fn, { key = '', origin = null, quiet = false, open = false } = {}) {
  if (!canEdit() && !open) { signal('refused', tr('Du liest in diesem Projekt nur mit. Kommentieren kannst du trotzdem.')); if (!quiet) emit({ origin }); return undefined; }
  const now = Date.now();
  const result = fn(db.p);
  const forth = diff(shadow, db.p);
  if (forth.length) {
    const back = diff(db.p, shadow), top = undoStack.at(-1);
    apply(shadow, forth);
    if (key && key === lastKey && top && now - lastAt < 3000) { top.forth = join(top.forth, forth); top.back = join(back, top.back); } else { undoStack.push({ label, forth, back }); if (undoStack.length > 100) undoStack.shift(); }
    lastKey = key;
    lastAt = now;
    redoStack.length = 0;
    db.rev++;
    if (forth.some((o) => o.p[0] === 'calendar')) useCalendar(db.p.calendar);
    backend.changed(label);
  }
  if (!quiet) emit({ origin, label });
  return result;
}

/** Undo reverses one's own step and leaves alone what others did meanwhile. */
function step(from, to, side) {
  pending?.();
  const s = from.pop();
  if (!s || !canEdit()) return null;
  to.push(s);
  apply(db.p, s[side]);
  apply(shadow, s[side]);
  db.rev++;
  lastKey = '';
  useCalendar(db.p.calendar);
  backend.changed(side === 'back' ? `Rückgängig: ${s.label}` : `Wiederholt: ${s.label}`);
  emit({ full: true });
  return s.label;
}
export const undo = () => step(undoStack, redoStack, 'back');
export const redo = () => step(redoStack, undoStack, 'forth');
export const canUndo = () => undoStack.length > 0;
export const canRedo = () => redoStack.length > 0;

/* ------------------------------------------------------------- shortcuts */

export const entity = (id) => db.p.entities.find((e) => e.id === id);
export const scene = (id) => db.p.scenes.find((s) => s.id === id);
export const relation = (id) => db.p.relations.find((r) => r.id === id);
export const chapter = (id) => db.p.chapters.find((c) => c.id === id);
export const thread = (id) => db.p.threads.find((t) => t.id === id);
const find = { entity, scene, relation };

/** Puts a text into a scene and counts its words. pasted: words that were not written just now. */
export function setText(p, id, text, { pasted = 0 } = {}) {
  const s = p.scenes.find((x) => x.id === id);
  if (!s) return;
  const words = countWords(text), gain = words - countWords(p.texts[id]) - pasted, day = p.log.find((l) => l.date === today());
  if (text) p.texts[id] = text; else delete p.texts[id];
  if (p.excerpt) delete p.excerpt[id];
  s.words = words;
  if (words && ['idea', 'planned'].includes(s.status)) s.status = 'draft';
  if (day) day.words = Math.max(0, day.words + gain); else if (gain > 0) p.log.push({ date: today(), words: gain });
}

/** Removes an entity and every reference to it. */
export function removeEntity(p, id) {
  p.entities = p.entities.filter((e) => e.id !== id);
  p.relations = p.relations.filter((r) => r.from !== id && r.to !== id);
  for (const e of p.entities) { if (e.members) e.members = e.members.filter((m) => m !== id); if (e.parent === id) e.parent = ''; }
  for (const s of p.scenes) {
    s.cast = s.cast.filter((c) => c !== id);
    s.items = (s.items || []).filter((c) => c !== id);
    if (s.mentioned) s.mentioned = s.mentioned.filter((c) => c !== id);
    if (s.pov === id) s.pov = '';
    if (s.place === id) s.place = '';
    if (s.mood) delete s.mood[id];
  }
  for (const e of p.events) { e.cast = (e.cast || []).filter((c) => c !== id); if (e.place === id) e.place = ''; }
  delete p.map.pins[id];
  delete p.net.pos[id];
  p.comments = (p.comments || []).filter((c) => c.on !== 'entity:' + id);
  const gone = new Set(p.board.items.filter((i) => i.ref === id).map((i) => i.id));
  p.board.items = p.board.items.filter((i) => !gone.has(i.id));
  p.board.links = p.board.links.filter(([a, b]) => !gone.has(a) && !gone.has(b));
}

/** Removes a scene and every reference to it. */
export function removeScene(p, id) {
  p.scenes = p.scenes.filter((s) => s.id !== id);
  for (const r of p.relations) { if (r.since === id) r.since = ''; if (r.phases) r.phases = r.phases.filter((x) => x.scene !== id); }
  for (const e of p.entities) if (e.arc) e.arc = e.arc.filter((x) => x.scene !== id);
  for (const s of p.seeds) { if (s.setup === id) s.setup = ''; if (s.payoff === id) s.payoff = ''; }
  p.beats.scenes = p.beats.scenes.map((s) => (s === id ? '' : s));
  p.comments = (p.comments || []).filter((c) => c.on !== 'scene:' + id);
  if (p.texts) delete p.texts[id];
  if (p.excerpt) delete p.excerpt[id];
  if (ui.clock === id) ui.clock = 'end';
}

/** Moves a scene next to another one, or to the end of a chapter. */
export function placeScene(p, id, { chapter: chapterId, next = '', after = false, thread: threadId = '' }) {
  const s = p.scenes.find((x) => x.id === id);
  if (!s || next === id) { if (s && threadId) s.threads = [threadId, ...s.threads.filter((t) => t !== threadId)]; return; }
  s.chapter = chapterId || s.chapter;
  if (threadId) s.threads = [threadId, ...s.threads.filter((t) => t !== threadId)];
  p.scenes = p.scenes.filter((x) => x !== s);
  let at = next ? p.scenes.findIndex((x) => x.id === next) + (after ? 1 : 0) : -1;
  if (at < 0) { at = p.scenes.length; while (at > 0 && p.scenes[at - 1].chapter !== s.chapter) at--; if (!at) at = p.scenes.length; }
  p.scenes.splice(at, 0, s);
}
