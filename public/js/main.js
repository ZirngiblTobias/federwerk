// Entry point: login, routes, header bar, keyboard shortcuts and redraw loop.

import { $, $$, html, LANG, MAC, plural, tr, trLabel } from './lib.js';
import { trPage } from './i18n.js';
import { icon } from './icons.js';
import { act, afterPointer, closeDialogs, redraw, run, toast } from './shell.js';
import { boot, canEdit, canRedo, canUndo, db, emit, enter, expert, flush, look, me, on, onChange, online, openProject, prefs, redo, openSample, refreshList, saveView, server, session, setPrefs, status, ui, undo } from './store.js';
import { SAMPLES } from './samples.js';
import { openChecks } from './story.js';
import { renderClock, stopClock } from './clock.js';
import { renderInspector, select } from './inspector.js';
import { openSearch } from './dialogs.js';
import { openComments, talking } from './comments.js';
import { hereNow } from './people.js';
import { startTour } from './tour.js';
import { chooseStart } from './welcome.js';
import { aiMaybe } from './ai.js';
import { promise } from './privacy.js';
import * as door from './door.js';
import net from './views/net.js';
import strands from './views/strands.js';
import map from './views/map.js';
import tree from './views/tree.js';
import chapters from './views/chapters.js';
import grid from './views/grid.js';
import time from './views/time.js';
import arc from './views/arc.js';
import seeds from './views/seeds.js';
import { codex } from './views/codex.js';
import sheet from './views/sheet.js';
import write from './views/write.js';
import board from './views/board.js';
import checks from './views/checks.js';
import progress from './views/progress.js';
import project from './views/project.js';
import shelf from './views/shelf.js';
import handbook from './views/handbook.js';
import settings from './views/settings.js';

const ROUTES = {
  netz: net, faeden: strands, karte: map, stammbaum: tree, kapitel: chapters, raster: grid, zeitachse: time, spannungsbogen: arc, andeutungen: seeds,
  figuren: codex('character'), orte: codex('place'), lexikon: codex('other'), notizen: codex('note'), schreiben: write, pinnwand: board, pruefung: checks, fortschritt: progress,
  regal: shelf, projekt: project, blatt: sheet, hilfe: handbook, einstellungen: settings,
};
/** Views that only exist in expert mode. */
const EXPERT = new Set(['faeden', 'karte', 'stammbaum', 'raster', 'zeitachse', 'spannungsbogen', 'andeutungen', 'lexikon', 'pinnwand', 'pruefung']);
const titleOf = (name) => { const v = ROUTES[name]; return v && typeof v.title === 'string' ? v.title : ''; };

// A selection only travels to views that can show it.
const KEEP = {
  entity: ['netz', 'faeden', 'karte', 'stammbaum'], relation: ['netz', 'stammbaum'], pair: ['netz'],
  scene: ['netz', 'faeden', 'karte', 'kapitel', 'raster', 'zeitachse', 'spannungsbogen', 'andeutungen'],
};

const bar = $('#bar'), stageEl = $('#view'), clockEl = $('#clock'), panel = $('#inspector');
let view = null, route = '', inside = false;

/** Stands in for an expert view while simple mode is on. */
const gate = (name) => ({
  title: titleOf(name), tools: () => '',
  render(el) { el.innerHTML = String(html`<div class="empty"><h2>${titleOf(name)}</h2><p>Dieser Bereich gehört zum Expertenmodus. Beim Umschalten geht nichts verloren, und du kannst jederzeit zurück.</p><button type="button" class="btn main" data-act="mode" data-value="expert">Expertenmodus einschalten</button><a class="link" href="#netz">Zurück zum Beziehungsnetz</a></div>`); },
  update() {},
});

function drawBar() {
  const title = typeof view.title === 'function' ? view.title() : view.title;
  const back = view.back?.();
  const open = talking() ? openComments().length : 0;
  redraw(bar, html`<button type="button" class="ib menu" data-act="nav" aria-label="Menü">${icon('menu')}</button>
    ${back ? html`<a class="back" href="#${back[0]}">${icon('chevron-left')}${back[1]}</a>` : ''}<h1>${title}</h1><div class="tools" data-scroll="tools">${view.tools()}</div>
    <div class="right">${hereNow(titleOf)}${talking() ? html`<button type="button" class="ib talkbtn" data-act="comments" aria-label="${plural(open, tr('offener Kommentar'), tr('offene Kommentare'))}" title="Kommentare">${icon('message-circle')}${open ? html`<i>${open}</i>` : ''}</button>` : ''}
      <button type="button" class="ib" data-act="search" aria-label="Suchen" title="Suchen (Strg K)">${icon('search')}</button>
      <button type="button" class="ib hide-s" data-act="undo" aria-label="Rückgängig" title="Rückgängig (Strg Z)" ${canUndo() ? '' : 'disabled'}>${icon('undo-2')}</button><button type="button" class="ib hide-s" data-act="redo" aria-label="Wiederholen" title="Wiederholen (Strg Umschalt Z)" ${canRedo() ? '' : 'disabled'}>${icon('redo-2')}</button>
      <button type="button" class="ib" data-act="view-help" aria-label="Hilfe zu dieser Ansicht" title="Hilfe zu dieser Ansicht (?)">${icon('circle-question-mark')}</button>
      <button type="button" class="btn main new" data-act="new-menu">${icon('plus')}<span>Neu</span></button></div>`);
  document.title = `${title} – Federwerk`;
}

function drawNav() {
  $('#book-title').textContent = db.p.title;
  const pickBook = $('#book');
  pickBook.innerHTML = String(html`${db.p.books.map((b, i) => html`<option value="${b.id}" ${b.id === ui.book ? 'selected' : ''}>Band ${i + 1}: ${b.title}</option>`)}<option value="all" ${ui.book === 'all' ? 'selected' : ''}>Alle Bände</option>`);
  pickBook.parentElement.hidden = db.p.books.length < 2;
  const active = route === 'blatt' ? { character: 'figuren', place: 'orte' }[db.p.entities.find((e) => e.id === ui.param)?.type] || (expert() ? 'lexikon' : 'notizen') : route;
  for (const a of $$('#nav a, .foot a, .booktitle, .toshelf')) if (a.hash === '#' + active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  for (const b of $$('.mode button')) b.setAttribute('aria-pressed', String(b.dataset.value === (prefs.mode || 'simple')));
  const n = expert() ? openChecks().filter((c) => c.level !== 'hint').length : 0;
  const badge = $('#badge');
  badge.textContent = n;
  badge.hidden = !n;
}

function drawStatus() {
  const el = $('#saved');
  el.textContent = { saved: server.solo ? tr('Gespeichert, nur auf deinem Rechner') : online ? tr('Gespeichert') : tr('Demo: Daten bleiben in diesem Browser'), saving: online ? tr('Speichert …') : tr('Demo: Daten bleiben in diesem Browser'), offline: tr('Keine Verbindung. Deine Änderungen sind hier gesichert und werden nachgetragen.'), full: tr('Der Speicher dieses Browsers ist voll.') }[status.state];
  el.classList.toggle('problem', ['offline', 'full'].includes(status.state));
}

const readLook = () => { try { return JSON.parse(localStorage.getItem('federwerk.look')) || {}; } catch { return {}; } };

/** Applies personal settings to the page and remembers them for the next start. */
function applyPrefs() {
  const r = document.documentElement, before = readLook();
  // Somebody without a language of their own keeps the one they picked on the login page
  if (!prefs.lang && before.picked) setPrefs({ lang: before.lang });
  if (prefs.theme) r.dataset.theme = prefs.theme; else if (r.dataset.own) delete r.dataset.theme;
  if (prefs.theme) r.dataset.own = '1'; else delete r.dataset.own;
  if (prefs.size) r.dataset.size = prefs.size; else delete r.dataset.size;
  r.dataset.mode = prefs.mode || 'simple';
  try {
    localStorage.setItem('federwerk.look', JSON.stringify({ theme: prefs.theme, size: prefs.size, mode: prefs.mode, lang: prefs.lang }));
    // The language belongs to the whole page, so another one needs a new page
    if (prefs.lang && prefs.lang !== LANG && readLook().lang === prefs.lang) { flush().finally(() => location.reload()); return false; }
  } catch { /* optional: without storage the browser's language stays */ }
  return true;
}

function go() {
  if (!inside) return;
  const hash = decodeURIComponent(location.hash.slice(1)) || ui.view;
  const m = /^(blatt|hilfe)-(.+)$/.exec(hash), [name, param] = m ? [m[1], m[2]] : [ROUTES[hash] && hash !== 'blatt' ? hash : 'netz', ''];
  stopClock();
  view?.destroy?.();
  route = name;
  ui.param = param;
  if (!['blatt', 'hilfe', 'einstellungen', 'regal'].includes(name)) ui.view = name;
  if (ui.sel && !KEEP[ui.sel.kind].includes(name)) ui.sel = null;
  saveView();
  view = EXPERT.has(name) && !expert() ? gate(name) : ROUTES[name];
  view.before?.();
  look(view.sel?.());
  document.body.dataset.view = name;
  document.body.dataset.route = hash;
  document.body.classList.remove('nav-open');
  document.body.classList.toggle('reader', !canEdit());
  stageEl.className = `view ${view.flush ? 'flush' : ''}`;
  const fresh = document.createElement('div');
  fresh.className = 'vbox';
  stageEl.replaceChildren(fresh);
  drawBar();
  clockEl.hidden = !view.clock;
  if (view.clock) renderClock(clockEl);
  renderInspector(panel);
  view.render(fresh);
  drawNav();
  stageEl.scrollTop = 0;
}

onChange((info) => {
  if (!inside || !view) return;
  if (view.sel) look(view.sel());
  document.body.classList.toggle('reader', !canEdit());
  drawBar();
  if (view.clock) renderClock(clockEl);
  renderInspector(panel);
  view.update ? view.update(info) : view.render(stageEl.firstElementChild);
  if (!info.clock) drawNav();
});

act('nav', () => document.body.classList.toggle('nav-open'));
act('book', (d) => { ui.book = d.value; ui.clock = (d.value === db.p.books[0].id && SAMPLES[db.p.sample]?.clock) || 'end'; saveView(); emit({ full: true }); });
act('undo', () => { const l = undo(); if (l) toast(tr`Rückgängig: ${trLabel(l)}`); });
act('redo', () => { const l = redo(); if (l) toast(tr`Wiederholt: ${trLabel(l)}`); });
act('mode', (d) => {
  if (d.value === prefs.mode) return;
  setPrefs({ mode: d.value });
  applyPrefs();
  go();
  if (d.quiet) return;
  toast(d.value === 'expert' ? tr('Expertenmodus: Jetzt siehst du alles.') : tr('Einfacher Modus: Nur das Nötigste. Alles andere bleibt gespeichert.'), { label: tr('Rundgang'), action: () => startTour() });
});

act('lang', async ({ value }) => {
  if (value === LANG) return;
  if (inside) { await setPrefs({ lang: value }); applyPrefs(); return; }
  try { localStorage.setItem('federwerk.look', JSON.stringify({ ...readLook(), lang: value, picked: true })); location.reload(); } catch { toast(tr('Dieser Browser merkt sich die Sprache nicht. Sie folgt seiner eigenen Einstellung.')); }
});

document.addEventListener('saved', drawStatus);
document.addEventListener('prefs', applyPrefs);
document.addEventListener('show-entry', (ev) => { const { kind, id } = ev.detail; if (!KEEP[kind].includes(route)) { location.hash = kind === 'scene' ? 'kapitel' : 'netz'; setTimeout(() => select(kind, id), 60); } else select(kind, id); });

/* ---- what the server tells us ---- */

// Wait for a running click or drag before drawing what others changed
on('remote', () => { if (inside) afterPointer(() => emit({ remote: true })); });
on('here', () => { if (inside) afterPointer(() => { drawBar(); renderInspector(panel); view?.here?.(); }); });
on('refused', (text) => toast(text, { ms: 6000 }));
on('expired', () => { inside = false; closeDialogs(); door.login(come, { again: true }); });
on('gone', () => away(tr('Dieses Projekt gibt es nicht mehr, oder du hast keinen Zugriff mehr.')));
document.addEventListener('left-project', () => away(tr('Du hast das Projekt verlassen.')));
async function away(text) {
  closeDialogs();
  try {
    await refreshList();
    if (db.list[0]) await openProject(db.list[0].id); else await boot();
  } catch { location.reload(); return; }
  location.hash = 'netz';
  emit({ full: true });
  toast(text, { ms: 6000 });
}

addEventListener('hashchange', () => { if (/^#einladung-/.test(location.hash)) start(); else go(); });
addEventListener('keydown', (ev) => {
  if (!inside) return;
  const typing = ev.target.closest?.('input,textarea,select,[contenteditable]') && ev.target.type !== 'range';
  const mod = ev.metaKey || ev.ctrlKey;
  if (mod && ev.key.toLowerCase() === 'k') { ev.preventDefault(); openSearch(); return; }
  if (mod && ev.key.toLowerCase() === 'z' && !typing) { ev.preventDefault(); run(ev.shiftKey ? 'redo' : 'undo'); return; }
  if (mod && !MAC && ev.key.toLowerCase() === 'y' && !typing) { ev.preventDefault(); run('redo'); return; }
  if (typing || mod || ev.altKey || document.querySelector('dialog[open]')) return;
  if (ev.key === 'Escape') { if (document.body.classList.contains('nav-open')) document.body.classList.remove('nav-open'); else if (ui.sel) run('deselect'); }
  if (ev.key === 'n' && canEdit()) { ev.preventDefault(); run('new-menu'); }
  if (ev.key === '/') { ev.preventDefault(); openSearch(); }
  if (ev.key === '?') { ev.preventDefault(); run('view-help'); }
  if (view.clock && ev.key === ' ' && ev.target === document.body) { ev.preventDefault(); run('clock-play'); }
  if (view.clock && ev.target === document.body && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) run('clock-step', { by: ev.key === 'ArrowLeft' ? -1 : 1 });
});
$('#shade').addEventListener('click', () => document.body.classList.remove('nav-open'));

/* The menu bar of the program (desktop/menu.js) */
const field = () => document.activeElement?.closest('input:not([type="range"]),textarea,[contenteditable]');
const to = (route) => () => { location.hash = route; };
const MENU = {
  settings: to('einstellungen'), new: () => run('project-new'), shelf: to('regal'), project: to('projekt'), export: () => run('export'), write: to('schreiben'), calm: () => { if (route === 'schreiben') run('calm'); else { location.hash = 'schreiben'; setTimeout(() => run('calm'), 80); } },
  guide: to('hilfe'), search: openSearch, tour: () => run('tour'), backup: () => run('backup'), undo: () => run('undo'), redo: () => run('redo'),
};
addEventListener('menu', ({ detail }) => {
  if (!inside) return;
  if (['undo', 'redo'].includes(detail) && field()) document.execCommand(detail);
  else if (!document.querySelector('dialog[open]')) MENU[detail]?.();
});

/* ------------------------------------------------------------------ start */

trPage(document.body);

/** Somebody has logged in, set up the server or accepted an invitation. */
async function come(d, kept) {
  if (d.server) enter(d); else { const s = await session(); if (!s.user) return; }
  if (/^#einladung-/.test(location.hash)) history.replaceState(null, '', location.pathname);
  if (!applyPrefs()) return;
  await boot(kept);
  if (d.project) await openProject(d.project);
  door.closeDoor();
  inside = true;
  document.body.classList.add('ready');
  drawStatus();
  go();
  if (!prefs.welcomed) welcome();
}

/** First visit. People who were invited into a project stay in it, so they only choose the mode. */
async function welcome() {
  const c = await chooseStart({ title: tr('Willkommen bei Federwerk'), intro: promise({ ai: aiMaybe() }), samples: !!db.p.sample && me.role === 'owner', no: tr('Selbst umsehen'), yes: tr('Rundgang starten'), first: true });
  setPrefs({ mode: c.mode, welcomed: true });
  applyPrefs();
  if (c.sample) await openSample(c.sample).catch((err) => toast(err.message));
  go();
  if (c.yes) startTour();
}

async function start(kept) {
  let s;
  try { s = await session(); } catch { door.unreachable(() => { door.closeDoor(); start(kept); }); return; }
  const token = /^#einladung-([\w-]{10,})$/.exec(location.hash)?.[1];
  if (token) { inside = false; door.invitation(token, s.user, come); return; }
  if (s.setup) { door.setup(come); return; }
  if (!s.user && s.server.solo) { door.elsewhere(); return; }
  if (!s.user) { door.login(come); return; }
  await come(s, kept);
}

// In the demo, the page's host hands back what was open when a new version loads.
const hot = window.claude?.hot;
if (!online) hot?.snapshot?.(() => ({ project: db.p, ui: { ...ui, sel: null } }));
if (!online && hot?.ready) hot.ready(start); else start(hot?.data);
