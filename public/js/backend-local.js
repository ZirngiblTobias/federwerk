// Keeps projects in this browser. Used by the demo, where there is no server.

import { debounce, tr } from './lib.js';
import { clean, formerIds } from './model.js';
import { summary } from './library.js';
import { SAMPLES } from './samples.js';

const KEY = 'federwerk.v1.';
const read = (k) => { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch { return false; } };
const drop = (k) => { try { localStorage.removeItem(KEY + k); } catch { /* storage is optional */ } };

let hooks = null;
export const listen = (h) => { hooks = h; };

export const session = async () => ({ user: { id: 'me', name: tr('Du'), color: '#D6273C', admin: false, prefs: read('prefs') || {} }, server: { version: 'Demo' } });
export const savePrefs = async (prefs) => { write('prefs', prefs); };

const kindOf = (id) => Object.keys(SAMPLES).find((k) => SAMPLES[k].id === id) || '';
const load = (id) => read('p.' + id) || SAMPLES[kindOf(id)]?.make();
/** Both examples are always on the list, even before somebody has changed them. */
export const list = async () => {
  // An index from an older version holds only titles
  const all = (read('index') || []).map((p) => (p.links ? p : { ...summary(clean(load(p.id) || {})), ...p })).map((p) => ({ ...p, sample: kindOf(p.id) }));
  return [...all, ...Object.values(SAMPLES).filter((s) => !all.some((p) => p.id === s.id)).map((s) => summary(s.make()))];
};
export const lastOpened = () => read('current') || SAMPLES.short.id;

export async function open(id, kept) {
  save.flush();
  const project = kept?.id === id ? kept : load(id);
  if (!project) throw new Error(tr('Dieses Projekt gibt es in diesem Browser nicht mehr.'));
  write('current', id);
  return { project: { ...clean(project), id }, role: 'owner', members: [], google: [] };
}
/** Reads a project without opening it. */
export const peek = async (id) => { const p = load(id); if (!p) throw new Error(tr('Dieses Projekt gibt es in diesem Browser nicht mehr.')); return clean(p); };
let last = 0;
export async function create(project) {
  const sample = SAMPLES[project.sample]?.id;
  // An example is only kept once somebody changes it. Until then it follows the language
  if (sample) { await remove(sample); return sample; }
  const id = 'p' + (last = Math.max(Date.now(), last + 1)).toString(36);
  store({ ...project, id, was: formerIds(project, id) });
  return id;
}
export async function remove(id) { drop('p.' + id); write('index', (read('index') || []).filter((x) => x.id !== id)); }
export const exportProject = async (p) => p;

function store(p) {
  const ok = write('p.' + p.id, p);
  write('index', [{ ...summary(p), updated: new Date().toISOString() }, ...(read('index') || []).filter((x) => x.id !== p.id)]);
  return ok;
}
let dirty = false;
const save = debounce(() => { if (!dirty) return; dirty = false; hooks.status({ state: store(hooks.current()) ? 'saved' : 'full' }); }, 350);
/** Called after every change. */
export function changed() { dirty = true; hooks.status({ state: 'saving' }); save(); }
export const flush = () => save.flush();
export const look = () => {};
export const leave = () => {};
