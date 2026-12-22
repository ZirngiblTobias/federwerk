// Keeps projects on the server and works together with others.
//
// base is the last state the server confirmed. What the author changed since
// then is sent as operations. When somebody else's change arrives, it is put
// under one's own unsent changes, so nobody's typing is interrupted.

import { api, get, post, put, del } from './api.js';
import { apply, diff, same } from './diff.js';
import { debounce, uid } from './lib.js';

const client = uid('c').slice(0, 20);
const KEY = 'federwerk.';
let hooks = null, project = '', base = null, rev = 0, flight = null, label = '', stream = null, tries = 0, retry = 0, pause = 0;
export const listen = (h) => { hooks = h; };

export const session = () => get('session');
export const savePrefs = (prefs) => put('me/prefs', prefs);
export const list = async () => (await get('projects')).projects;
export const lastOpened = () => { try { return localStorage.getItem(KEY + 'current') || ''; } catch { return ''; } };
export const create = async (p) => (await post('projects', { project: p })).id;
/** Reads a project without opening it. */
export const peek = async (id) => (await get('projects/' + id)).project;
export const remove = async (id) => { if (id === project) leave(); await del('projects/' + id); };
export const exportProject = (p) => get(`projects/${p.id}/export`);

export async function open(id) {
  if (project) { await flush(); leave(); }
  const d = await get('projects/' + id);
  project = id; base = structuredClone(d.project); rev = d.rev; flight = null; tries = 0;
  try { localStorage.setItem(KEY + 'current', id); } catch { /* optional */ }
  const left = await leftover(id);
  if (left) apply(d.project, left);
  connect();
  if (left) setTimeout(() => changed('Nachgetragene Änderung'), 0);
  return d;
}

/** Closes the live connection. */
export function leave() { clearTimeout(retry); clearTimeout(pause); stream?.close(); stream = null; project = ''; base = null; }
/** The login is no longer valid: keep unsent work, then ask for the password. */
function expire() { if (!project) return; remember(); leave(); hooks.expired(); }

/* ---------------------------------------------------------------- sending */

const send = debounce(() => { flushNow(); }, 350);
export function changed(what) { label = what || label; hooks.status({ state: 'saving' }); send(); }
export const flush = async () => { send.cancel(); await flushNow(); };

async function flushNow() {
  if (flight || !project) return;
  const ops = diff(base, hooks.current());
  if (!ops.length) { hooks.status({ state: 'saved' }); forget(); return; }
  const id = project, sent = flight = { ops };
  try {
    const answer = await post(`projects/${id}/ops`, { client, rev, label, ops });
    if (id !== project) return;
    tries = 0;
    if (answer.reload) { flight = null; await reload(); } else for (const c of answer.changes) take(c);
    // Nothing came of it, for example because the entry was deleted meanwhile
    if (flight === sent) settle(base, apply(structuredClone(base), sent.ops), null);
    forget();
    if (diff(base, hooks.current()).length) send(); else hooks.status({ state: 'saved' });
  } catch (err) {
    if (id !== project) return;
    if (flight === sent) flight = null;
    if (err.status === 401) { expire(); return; }
    if (err.status >= 400 && err.status < 500 && err.status !== 429 && err.status !== 408) {
      // The server refuses this change, so go back to what it has
      hooks.replace(structuredClone(base), {});
      hooks.status({ state: 'saved' });
      hooks.refused(err.message);
      return;
    }
    remember();
    hooks.status({ state: 'offline' });
    clearTimeout(retry);
    retry = setTimeout(flushNow, Math.min(30000, 1500 * 2 ** tries++));
  }
}

/* -------------------------------------------------------------- receiving */

/** Takes in a confirmed change, our own or somebody else's. */
function take(c) {
  if (c.rev <= rev) return;
  if (c.rev !== rev + 1) { reload(); return; }
  const mine = c.client === client && flight;
  const expected = mine ? apply(structuredClone(base), flight.ops) : base;
  const next = apply(structuredClone(base), c.ops);
  rev = c.rev;
  if (mine && same(next, expected)) { base = next; flight = null; return; }
  settle(next, expected, mine ? null : c);
}
/** Moves on to a new confirmed state and keeps what has not been sent yet. */
function settle(next, expected, change) {
  const mine = diff(expected, hooks.current());
  if (!change) flight = null;
  base = next;
  hooks.replace(apply(structuredClone(next), mine), change || {});
}

let reloading = null;
function reload() {
  return (reloading ||= (async () => {
    const id = project;
    try {
      const d = await get('projects/' + id);
      if (id !== project) return;
      const mine = diff(base, hooks.current());
      base = d.project; rev = d.rev;
      hooks.replace(apply(structuredClone(base), mine), {});
      hooks.people(d);
      if (mine.length) send();
    } catch (err) { if (err.status === 404) hooks.gone(); else if (err.status === 401) expire(); }
  })().finally(() => { reloading = null; }));
}

function connect() {
  stream?.close();
  const id = project;
  stream = new EventSource(`api/projects/${id}/live?client=${client}&since=${rev}`);
  const on = (name, fn) => stream.addEventListener(name, (ev) => { if (id === project) fn(JSON.parse(ev.data)); });
  on('change', take);
  on('presence', (list) => hooks.here(list.filter((x) => x.client !== client)));
  on('members', (members) => hooks.people({ members }));
  on('google', (google) => hooks.people({ google }));
  on('reload', () => { reload(); });
  on('gone', () => { leave(); hooks.gone(); });
  on('expired', expire);
  stream.onopen = () => { if (id === project) flushNow(); };
  stream.onerror = () => {
    if (id !== project || stream.readyState !== EventSource.CLOSED) return;
    // The browser has given up: ask why, then try again
    clearTimeout(retry);
    retry = setTimeout(async () => {
      if (id !== project) return;
      try { await get(`projects/${id}/members`); connect(); } catch (err) { if (err.status === 401) expire(); else if (err.status === 404) hooks.gone(); else stream?.onerror(); }
    }, 4000);
  };
}

/** Tells the others where this person is in the project. */
export const look = debounce((view, sel) => { if (project && navigator.onLine) post(`projects/${project}/look`, { client, view, sel }).catch(() => { /* only a courtesy */ }); }, 400);

/* ----------------------------------------------- unsent work across reloads */

function remember() { try { const ops = diff(base, hooks.current()); if (ops.length) localStorage.setItem(`${KEY}unsent.${project}`, JSON.stringify({ client, rev, ops })); } catch { /* storage full: the open tab still has it */ } }
function forget() { try { localStorage.removeItem(`${KEY}unsent.${project}`); } catch { /* optional */ } }
/** Work an earlier visit could not send, unless it did arrive after all. */
async function leftover(id) {
  let old;
  try { old = JSON.parse(localStorage.getItem(`${KEY}unsent.${id}`)); localStorage.removeItem(`${KEY}unsent.${id}`); } catch { return null; }
  if (!old?.ops?.length) return null;
  const { changes } = await get(`projects/${id}/changes?since=${old.rev}`);
  return changes && !changes.some((c) => c.client === old.client) ? old.ops : null;
}
addEventListener('pagehide', () => { if (project && diff(base, hooks.current()).length) { remember(); flushNow(); } });
addEventListener('online', () => { if (project) flushNow(); });
// Browsers allow six connections per address. Tabs in the background let go of
// theirs after a while and catch up as soon as somebody looks at them again.
document.addEventListener('visibilitychange', () => {
  clearTimeout(pause);
  if (document.hidden) pause = setTimeout(() => { if (!project) return; clearTimeout(retry); stream?.close(); stream = null; }, 60000);
  else if (project && !stream) connect();
});

export { api };
