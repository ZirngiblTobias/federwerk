// Interface plumbing shared by all views: click actions, bound form fields,
// toasts, dialogs and focus handling.

import { $, html, uid } from './lib.js';
import { icon } from './icons.js';
import { canEdit, chapter, commit, db, emit, entity, relation, scene, thread } from './store.js';

/* ---------------------------------------------------------------- actions */

const actions = new Map();
/** Registers what happens on click on [data-act="name"]. */
export const act = (name, fn) => actions.set(name, fn);
export const run = (name, data = {}, el = null, ev = null) => actions.get(name)?.(data, el, ev);

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  run(el.dataset.act, el.dataset, el, ev);
});

document.addEventListener('keydown', (ev) => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('[role="button"][data-act]')) { ev.preventDefault(); ev.target.click(); }
});

/* ------------------------------------------------------------ bound fields */

// data-bind="kind:id:path" writes a field straight into the project.
const find = { entity, scene, relation, chapter, thread, project: () => db.p, seed: (id) => db.p.seeds.find((x) => x.id === id), event: (id) => db.p.events.find((x) => x.id === id), book: (id) => db.p.books.find((x) => x.id === id), board: (id) => db.p.board.items.find((x) => x.id === id) };

export const bound = (kind, id, path) => { let v = find[kind]?.(id); for (const k of path.split('.')) v = v?.[k]; return v; };
function assign(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  for (const k of keys) obj = obj[k] ??= {};
  obj[last] = value;
}
const valueOf = (el) => {
  if (el.type === 'checkbox') return el.checked;
  if (el.dataset.as === 'number' || el.type === 'range') return el.value === '' ? 0 : Number(String(el.value).replace(/\./g, '').replace(',', '.')) || 0;
  if (el.dataset.as === 'list') return el.value.split(',').map((x) => x.trim()).filter(Boolean);
  return el.value;
};

function writeField(el, quiet) {
  const [kind, id, path] = el.dataset.bind.split(':');
  const target = find[kind]?.(id);
  if (!target) return;
  const value = valueOf(el);
  if (JSON.stringify(bound(kind, id, path)) !== JSON.stringify(value)) commit('Feld ändern', () => assign(target, path, value), { key: el.dataset.bind, quiet: true });
  // Wait a moment: on Tab the focus is still on its way to the next field
  if (!quiet) setTimeout(() => afterPointer(() => emit({ origin: el })), 0);
}

// A redraw between mouse down and mouse up would swallow the click, so wait.
let pointerDown = false;
const waiting = [];
const held = new Map();
addEventListener('pointerdown', () => { pointerDown = true; }, true);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { pointerDown = false; if (waiting.length || held.size) setTimeout(() => { waiting.splice(0).forEach((fn) => fn()); for (const [box, markup] of held) if (box.isConnected) redraw(box, markup); held.clear(); }, 20); }, true);
export const afterPointer = (fn) => (pointerDown ? waiting.push(fn) : fn());

document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.matches?.('textarea')) grow(el);
  if (el.dataset?.bind && el.type !== 'checkbox' && el.tagName !== 'SELECT') writeField(el, el.dataset.live === undefined);
});
document.addEventListener('change', (ev) => {
  if (ev.target.dataset?.bind) writeField(ev.target, false);
  const name = ev.target.dataset?.change;
  if (name) run(name, { ...ev.target.dataset, value: valueOf(ev.target) }, ev.target, ev);
});

export function grow(el) {
  if (CSS.supports('field-sizing', 'content')) return;
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 2 + 'px';
}

/* --------------------------------------------------------------- reading */

// Controls that change the project. People who only read do not see them.
const EDITS = new Set(`new-menu new-entity new-relation new-scene new-chapter paste-outline chapter-menu picture delete-entity delete-relation delete-scene phase-add phase-delete scene-drop scene-thread scene-move
  thread-new thread-color thread-delete seed-new seed-delete check-ignore entity-color arc-add arc-drop custom-add custom-drop member-drop toggle-member event map-move map-place board-note board-entity board-color board-delete
  net-arrange doc-link text-format text-present text-mentioned book-new book-delete calendar matrix ai-open`.split(/\s+/));
/** Hides and locks everything a reader cannot use. */
export function lock(box) {
  if (canEdit()) return;
  for (const el of box.querySelectorAll('[data-act]')) if (EDITS.has(el.dataset.act)) { if (['matrix', 'event'].includes(el.dataset.act)) el.disabled = true; else el.hidden = true; }
  for (const el of box.querySelectorAll('[data-bind],[data-edit]')) { if (el.matches('input:not([type=checkbox],[type=range],[type=date],[type=time]),textarea')) el.readOnly = true; else el.disabled = true; }
  for (const el of box.querySelectorAll('.file:has([data-edit]),.adder,.needle')) el.hidden = true;
  for (const el of box.querySelectorAll('[draggable=true]')) el.draggable = false;
}

/* ----------------------------------------------------------------- focus */

/** Redraws a container without losing focus, caret or scroll position. */
export function redraw(box, markup) {
  const a = document.activeElement;
  const inside = a && a !== document.body && box.contains(a);
  if (inside && pointerDown && a.type === 'range') { held.set(box, markup); return; }
  held.delete(box);
  const key = inside && (a.dataset.bind ? `[data-bind="${CSS.escape(a.dataset.bind)}"]` : a.id ? '#' + CSS.escape(a.id) : a.dataset.act ? `[data-act="${CSS.escape(a.dataset.act)}"]${a.dataset.id ? `[data-id="${CSS.escape(a.dataset.id)}"]` : ''}` : '');
  const caret = inside && 'selectionStart' in a ? (() => { try { return [a.selectionStart, a.selectionEnd]; } catch { return null; } })() : null;
  const scroll = [...box.querySelectorAll('[data-scroll]')].map((el) => [el.dataset.scroll, el.scrollLeft, el.scrollTop]);
  const own = [box.scrollLeft, box.scrollTop];
  box.innerHTML = String(markup);
  lock(box);
  for (const [k, x, y] of scroll) { const el = box.querySelector(`[data-scroll="${k}"]`); if (el) { el.scrollLeft = x; el.scrollTop = y; } }
  [box.scrollLeft, box.scrollTop] = own;
  box.querySelectorAll('textarea').forEach(grow);
  if (key) {
    const el = box.querySelector(key);
    el?.focus({ preventScroll: true });
    if (el && caret && caret[0] !== null) try { el.setSelectionRange(...caret); } catch { /* not a text field */ }
  }
}

/* ---------------------------------------------------------------- toasts */

export function toast(text, { label = '', action = null, ms = 4200 } = {}) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = String(html`<span>${text}</span>${label ? html`<button type="button">${label}</button>` : ''}`);
  const box = $('#toasts');
  const close = () => { if (el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => { el.remove(); if (!box.children.length) box.hidePopover?.(); }, 200); };
  $('button', el)?.addEventListener('click', () => { action?.(); close(); });
  while (box.children.length > 1) box.firstElementChild.remove();
  box.append(el);
  // Reopening lifts the message above a dialog that is open right now
  try { box.hidePopover(); box.showPopover(); } catch { /* very old browser: stays in the page */ }
  setTimeout(close, ms);
}

/* --------------------------------------------------------------- dialogs */

/** Opens a modal dialog. Returns { el, close }. */
export function openDialog(title, body, { cls = '', onClose, foot = '', stay = false } = {}) {
  const el = document.createElement('dialog');
  const id = uid('dlg');
  el.className = `dlg ${cls}`;
  el.setAttribute('aria-labelledby', id);
  el.innerHTML = String(html`<header><h2 id="${id}">${title}</h2>${stay ? '' : html`<button type="button" class="ib" data-close aria-label="Schließen">${icon('x')}</button>`}</header><div class="dlg-body">${body}</div>${foot ? html`<footer>${foot}</footer>` : ''}`);
  document.body.append(el);
  const close = (value) => { if (!el.isConnected) return; el.close(); el.remove(); onClose?.(value); };
  el.addEventListener('click', (ev) => { if ((ev.target === el && !stay) || ev.target.closest('[data-close]')) close(ev.target.closest('[data-close]')?.dataset.close || ''); });
  el.addEventListener('cancel', (ev) => { ev.preventDefault(); if (!stay) close(''); });
  el.showModal();
  el.querySelectorAll('textarea').forEach(grow);
  $('[autofocus]', el)?.focus();
  return { el, close };
}

export const closeDialogs = () => document.querySelectorAll('dialog.dlg').forEach((d) => { d.close(); d.remove(); });

export const ask = ({ title, text, yes, danger = false }) => new Promise((resolve) => {
  openDialog(title, html`<p>${text}</p>`, { cls: 'small', onClose: (v) => resolve(v === 'yes'), foot: html`<button type="button" class="btn quiet" data-close="">Abbrechen</button><button type="button" class="btn ${danger ? 'danger' : 'main'}" data-close="yes" autofocus>${yes}</button>` });
});

/* ---------------------------------------------------------- drag and drop */

/**
 * Lets scenes ([data-drag]) be dropped on zones ([data-chapter]) or next to
 * other scenes. onDrop gets { id, chapter, thread, next, after }.
 */
export function dragScenes(box, onDrop) {
  let id = null;
  const clear = () => box.querySelectorAll('.drop,.before,.after,.lifting').forEach((el) => el.classList.remove('drop', 'before', 'after', 'lifting'));
  const target = (ev) => {
    const zone = ev.target.closest?.('[data-chapter]');
    if (!zone) return null;
    const card = ev.target.closest('[data-drag]');
    const r = card?.getBoundingClientRect();
    return { zone, card, after: card ? ev.clientY > r.top + r.height / 2 : false };
  };
  box.addEventListener('dragstart', (ev) => { const c = ev.target.closest?.('[data-drag]'); if (!c) return; id = c.dataset.drag; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', id); requestAnimationFrame(() => c.classList.add('lifting')); });
  box.addEventListener('dragover', (ev) => { const t = id && target(ev); if (!t) return; ev.preventDefault(); box.querySelectorAll('.drop,.before,.after').forEach((el) => el.classList.remove('drop', 'before', 'after')); if (t.card && t.card.dataset.drag !== id) t.card.classList.add(t.after ? 'after' : 'before'); else t.zone.classList.add('drop'); });
  box.addEventListener('drop', (ev) => { const t = id && target(ev); if (!t) return; ev.preventDefault(); const moved = id; id = null; clear(); onDrop({ id: moved, chapter: t.zone.dataset.chapter, thread: t.zone.dataset.thread || '', next: t.card?.dataset.drag || '', after: t.after }); });
  box.addEventListener('dragend', () => { id = null; clear(); });
}

/* --------------------------------------------------------------- snippets */

/** Row of mutually exclusive buttons. options: { value: label } */
export const segmented = (name, options, value, label) => html`<div class="seg" role="group" aria-label="${label}">${Object.entries(options).map(([k, v]) => html`<button type="button" data-act="${name}" data-value="${k}" aria-pressed="${String(k === value)}">${v}</button>`)}</div>`;

export const empty = (title, text, button = '') => html`<div class="empty"><h2>${title}</h2><p>${text}</p>${button}</div>`;
