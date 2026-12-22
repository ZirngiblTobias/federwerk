// The bookshelf: every project as a book, tied to the ones it belongs to.
// Also creating several projects at once, connecting them, and taking
// characters and places from one story into another.

import { $, $$, ago, html, num, plural, raw, short, tr, uid } from '../lib.js';
import { act, ask, openDialog, redraw, toast } from '../shell.js';
import { icon } from '../icons.js';
import { TYPES } from '../schema.js';
import { canEdit, commit, db, deleteProject, emit, newProjects, online, openProject, openSample, peekProject, refreshList, server } from '../store.js';
import { SAMPLES } from '../samples.js';
import { atEnd, carry, compare, connections, LINKS, PACKS, shelve, tie } from '../library.js';
import { face, field, options, stitchOf } from '../parts.js';
import { ROLE } from '../people.js';

let root;
const fail = (err) => toast(err.message, { ms: 6000 });

/* ----------------------------------------------------------------- books */

const CLOTH = ['#5b1230', '#16405c', '#1f4a3c', '#6a4512', '#3d2c60', '#7a2f1f', '#33414f', '#0f5257'];
const number = (s) => [...String(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Threads pressed into the cover, different for every book. */
function ornament(seed) {
  const n = number(seed), rows = 2 + (n % 3), step = 9 + (n >>> 4) % 5, wave = (y, up) => `M-6 ${y}` + Array.from({ length: 7 }, (_, i) => `q${step} ${(i % 2 === up ? 1 : -1) * 13} ${step * 2} 0`).join('');
  return raw(`<svg class="corn" viewBox="0 0 120 ${rows * 22 + 8}" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${Array.from({ length: rows }, (_, r) => `<path d="${wave(16 + r * 22, 0)}"/><path d="${wave(16 + r * 22, 1)}"/>`).join('')}</svg>`);
}

/** The longest word decides how large a title can be. */
const longest = (title) => Math.max(1, ...title.split(/[\s-]+/).map((w) => w.length));

function book(p) {
  if (p.gone) return html`<div class="bk gone"><span class="cover"><b>${p.title || tr('Ohne Titel')}</b></span><p class="soft">Nicht in diesem Regal</p></div>`;
  const open = p.id === db.p.id, own = !p.role || p.role === 'owner', title = open ? db.p.title : p.title;
  return html`<div class="bk ${open ? 'on' : ''}"><button type="button" class="cover" style="--cv:${CLOTH[number(p.id) % CLOTH.length]}" data-act="project-open" data-id="${p.id}" title="${open ? tr`${title}, geöffnet` : tr`${title} öffnen`}"><b style="--long:${longest(title)}">${short(title, 60)}</b>${ornament(p.id)}<i>${p.author || p.genre || ''}</i>${open ? html`<em>Offen</em>` : ''}</button>
    <div class="bkfoot"><p><span>${plural(p.words || 0, tr('Wort'), tr('Wörter'))}</span><small class="soft">${[p.books > 1 ? plural(p.books, tr('Band'), tr('Bände')) : '', !own ? ROLE[p.role] : p.people > 1 ? plural(p.people, tr('Person'), tr('Personen')) : '', p.updated ? ago(p.updated) : p.sample ? tr('Beispiel') : ''].filter(Boolean).join(', ')}</small></p><button type="button" class="ib sm" data-act="book-menu" data-id="${p.id}" aria-label="${tr`${title}: mehr`}">${icon('ellipsis')}</button></div></div>`;
}
const thread = (type) => html`<div class="tie">${stitchOf(LINKS[type].stitch, 92)}<span>${LINKS[type].short}</span></div>`;

function draw() {
  const worlds = shelve(db.list), big = worlds.filter((w) => w.flat(2).length > 1), single = worlds.filter((w) => w.flat(2).length === 1);
  const samples = Object.entries(SAMPLES).filter(([k]) => !db.list.some((x) => x.sample === k && (!x.role || x.role === 'owner')));
  redraw(root.firstElementChild, html`
    ${big.map((world) => html`<section class="saga"><div class="shelfrow">${world.map((series, i) => html`${i ? thread('universe') : ''}${series.map((step, n) => html`${n ? thread(tie(series[n - 1], step)) : ''}<div class="step">${step.map(book)}</div>`)}`)}</div></section>`)}
    <section class="saga single"><div class="shelfrow">${single.map((w) => html`<div class="step">${book(w[0][0][0])}</div>`)}<div class="step"><button type="button" class="bk newbk" data-act="project-new">${icon('plus')}<b>Neues Projekt</b><span>Auch als Fortsetzung oder Vorgeschichte</span></button></div></div></section>
    <div class="btnrow"><button type="button" class="btn quiet" data-act="project-connect" ${canEdit() && db.list.length > 1 ? '' : 'disabled'}>${icon('link-2')}„${short(db.p.title, 32)}“ verbinden</button><label class="btn quiet file">${icon('upload')}Projekt einlesen<input type="file" data-change="import-json" accept="application/json,.json"></label>${samples.map(([k, s]) => html`<button type="button" class="btn quiet" data-act="project-sample" data-kind="${k}">${icon('book-open')}Beispiel „${s.title}“ öffnen</button>`)}</div>
    <p class="soft note">Ein Projekt ist eine Geschichte mit eigenen Figuren, Orten und Szenen. Verbundene Projekte bleiben eigenständig und können Einträge voneinander übernehmen. Sollen mehrere Bücher sich alles teilen, lege sie als Bände in einem Projekt an.</p>`);
}

/* ------------------------------------------------------- creating projects */

const linkOptions = () => ({ '': tr('Steht für sich'), ...Object.fromEntries(Object.entries(LINKS).map(([k, l]) => [k, `${l.name} …`])) });

/** Asks for one or more titles, and how they belong to what is there. */
function newDialog({ type = '', to = '' } = {}) {
  const rows = [{ title: '', type, to: to || db.p.id, packs: Object.keys(PACKS) }];
  const { el, close } = openDialog(tr('Neues Projekt'), html`<form id="np-form"><div class="nprows"></div><button type="button" class="btn quiet" id="np-more">${icon('plus')}Noch ein Projekt</button></form>`, { cls: 'npdlg', foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="submit" form="np-form" class="btn main" id="np-go"></button>` });
  const paint = (focus = -1) => {
    $('.nprows', el).innerHTML = rows.map((r, i) => {
      const targets = [...db.list.map((p) => [p.id, p.id === db.p.id ? db.p.title : p.title]), ...rows.slice(0, i).map((x, n) => ['#' + n, x.title || tr`Projekt ${n + 1}`])];
      return String(html`<fieldset data-row="${i}"><legend class="sr">Projekt ${i + 1}</legend>
        <div class="nphead"><label class="field"><span>Titel oder Arbeitstitel</span><input name="title" value="${r.title}" required maxlength="300" autocomplete="off"></label>${rows.length > 1 ? html`<button type="button" class="ib" data-drop aria-label="Zeile entfernen">${icon('x')}</button>` : ''}</div>
        <div class="two"><label class="field"><span>Verbindung</span><select name="type">${options(linkOptions(), r.type)}</select></label>${r.type ? html`<label class="field"><span>Zu welcher Geschichte?</span><select name="to">${options(Object.fromEntries(targets), String(r.to))}</select></label>` : ''}</div>
        ${r.type && !String(r.to).startsWith('#') ? html`<div class="packs"><span class="soft">Von dort mitnehmen</span>${Object.entries(PACKS).map(([k, x]) => html`<label class="check"><input type="checkbox" name="${k}" ${r.packs.includes(k) ? 'checked' : ''}> ${x.name}</label>`)}</div>` : ''}</fieldset>`);
    }).join('');
    $('#np-go', el).textContent = rows.length > 1 ? tr`${num(rows.length)} Projekte anlegen` : tr('Projekt anlegen');
    if (focus >= 0) $(`[data-row="${focus}"] [name=title]`, el)?.focus();
  };
  paint(0);
  const form = $('#np-form', el);
  form.addEventListener('input', (ev) => { const r = rows[ev.target.closest('[data-row]')?.dataset.row]; if (r && ev.target.name === 'title') r.title = ev.target.value; });
  form.addEventListener('change', (ev) => {
    const i = Number(ev.target.closest('[data-row]')?.dataset.row), r = rows[i], n = ev.target.name;
    if (!r) return;
    if (n === 'type') { r.type = ev.target.value; if (i && r.to === db.p.id) r.to = '#' + (i - 1); paint(); $(`[data-row="${i}"] [name=${r.type ? 'to' : 'type'}]`, el).focus(); } else if (n === 'to') { r.to = ev.target.value; paint(); $(`[data-row="${i}"] [name=to]`, el).focus(); } else if (PACKS[n]) r.packs = ev.target.checked ? [...r.packs, n] : r.packs.filter((x) => x !== n);
  });
  form.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-drop]');
    if (!b) return;
    const i = Number(b.closest('[data-row]').dataset.row);
    rows.splice(i, 1);
    // Links to later rows move up, links to the removed one point at the open project
    for (const r of rows) if (String(r.to).startsWith('#')) { const n = Number(r.to.slice(1)); r.to = n === i ? db.p.id : n > i ? '#' + (n - 1) : r.to; }
    paint(Math.max(0, i - 1));
  });
  $('#np-more', el).addEventListener('click', () => { rows.push({ title: '', type: 'sequel', to: '#' + (rows.length - 1), packs: Object.keys(PACKS) }); paint(rows.length - 1); });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const go = $('#np-go', el);
    if (go.disabled) return;
    go.disabled = true;
    try {
      const made = await newProjects(rows.map((r) => ({ title: r.title.trim(), type: r.type, to: String(r.to).startsWith('#') ? Number(r.to.slice(1)) : r.to, packs: r.packs })));
      close();
      location.hash = made.length > 1 || rows[0].type ? 'regal' : 'netz';
      emit({ full: true });
      toast(made.length > 1 ? tr`${num(made.length)} Projekte angelegt. „${made[0].title}“ ist geöffnet.` : db.p.entities.length ? tr('Projekt angelegt, mit allem, was du mitgenommen hast.') : tr('Projekt angelegt. Beginne mit einer Figur.'));
    } catch (err) { fail(err); go.disabled = false; }
  });
}

/* ------------------------------------------------------------- connections */

/** Connects the open project with another one. */
function connectDialog() {
  const others = db.list.filter((p) => p.id !== db.p.id);
  if (!others.length) { toast(tr('Lege zuerst ein zweites Projekt an.')); return; }
  const { el, close } = openDialog(tr`„${db.p.title}“ verbinden`, html`<form id="ln-form"><fieldset class="radios"><legend>${tr`„${db.p.title}“ ist`}</legend>${Object.entries(LINKS).map(([k, l], i) => html`<label><input type="radio" name="type" value="${k}" ${i ? '' : 'checked'}>${l.name}</label>`)}</fieldset>${field(tr('Andere Geschichte'), html`<select name="to">${options(Object.fromEntries(others.map((p) => [p.id, p.title])), others[0].id)}</select>`)}</form>`, { cls: 'small', foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="submit" form="ln-form" class="btn main">Verbinden</button>` });
  $('#ln-form', el).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements, to = f.to.value, type = f.type.value, target = others.find((p) => p.id === to);
    if (connections(db.p, db.list).some((c) => c.id === to)) { toast(tr('Diese beiden sind schon verbunden.')); return; }
    commit('Projekte verbinden', (p) => { (p.links ||= []).push({ id: uid('l'), type, to, title: target.title }); }, { quiet: true });
    close();
    await sync();
    toast(tr`Verbunden: ${LINKS[type].name} „${target.title}“.`, { label: tr('Einträge übernehmen'), action: () => carryDialog(to) });
  });
}
/** The shelf shows what the server knows, so it has to know first. */
async function sync() {
  const own = db.list.find((p) => p.id === db.p.id);
  if (own) own.links = structuredClone(db.p.links || []);
  emit({});
}

/** The connections of the open project, for the project page. */
export function linksSection() {
  const list = connections(db.p, db.list);
  return html`<section class="ties"><h2>Gehört zu</h2>${list.length ? html`<ul>${list.map((c) => html`<li>${stitchOf(LINKS[c.type].stitch, 54)}<span class="grow">${c.text} ${c.id ? html`<button type="button" class="link strong" data-act="project-open" data-id="${c.id}">${c.title}</button>` : html`<b>${c.title}</b> <small class="soft">nicht in diesem Regal</small>`}</span>${c.id && canEdit() ? html`<button type="button" class="btn quiet" data-act="project-carry" data-id="${c.id}">${icon('import')}Einträge übernehmen</button>` : ''}${c.own && canEdit() ? html`<button type="button" class="ib sm" data-act="project-untie" data-id="${c.link.id}" aria-label="Verbindung lösen" title="Verbindung lösen">${icon('unlink')}</button>` : ''}</li>`)}</ul>` : html`<p class="soft">Diese Geschichte steht für sich. Verbinde sie, wenn sie eine Fortsetzung oder Vorgeschichte ist oder in derselben Welt spielt.</p>`}
    <div class="btnrow">${canEdit() && db.list.length > 1 ? html`<button type="button" class="btn quiet" data-act="project-connect">${icon('link-2')}Verbinden</button>` : ''}<a class="btn quiet" href="#regal">${icon('library')}Bücherregal öffnen</a></div></section>`;
}

/** Takes entries from another project, or brings copies up to date. */
async function carryDialog(id) {
  let src;
  try { src = await peekProject(id); } catch (err) { fail(err); return; }
  const list = compare(src, db.p), fresh = list.filter((x) => x.state !== 'same');
  const link = connections(db.p, db.list).find((c) => c.id === id);
  if (!list.length) { toast(tr`„${src.title}“ hat noch keine Einträge.`); return; }
  const said = { new: '', changed: tr('dort geändert'), same: tr('schon hier') };
  const { el, close } = openDialog(tr`Aus „${src.title}“ übernehmen`, html`<p>Übernommene Einträge sind Kopien. Was du hier änderst, bleibt hier.</p>${Object.entries(TYPES).map(([t, x]) => { const mine = list.filter((y) => y.e.type === t); return mine.length ? html`<section class="carry"><h3><label class="check"><input type="checkbox" data-all="${t}"> ${x.many}</label></h3><div>${mine.map(({ e, state }) => html`<label class="check"><input type="checkbox" name="${e.id}" data-type="${t}" ${state === 'same' ? 'disabled' : ''}>${face(e, 'xs')}<span>${e.name}${said[state] ? html` <small class="soft">${said[state]}</small>` : ''}</span></label>`)}</div></section>` : ''; })}`,
    { cls: 'wide', foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="button" class="btn main" id="carry-go" disabled>Übernehmen</button>` });
  const picked = () => $$('input[name]:checked', el).map((x) => x.name);
  const count = () => { const n = picked().length; $('#carry-go', el).disabled = !n; $('#carry-go', el).textContent = n ? tr`${plural(n, tr('Eintrag'), tr('Einträge'))} übernehmen` : tr('Übernehmen'); };
  el.addEventListener('change', (ev) => { const t = ev.target.dataset.all; if (t) $$(`input[data-type="${t}"]:not(:disabled)`, el).forEach((x) => { x.checked = ev.target.checked; }); else { const all = $$(`input[data-type="${ev.target.dataset.type}"]:not(:disabled)`, el); $(`[data-all="${ev.target.dataset.type}"]`, el).checked = all.every((x) => x.checked); } count(); });
  if (!fresh.length) $('#carry-go', el).textContent = tr('Alles schon hier');
  $('#carry-go', el).addEventListener('click', () => {
    const ids = picked();
    commit('Einträge übernommen', (p) => { carry(src, p, ids, { end: !link || atEnd(link.type, link.own), newId: () => uid('e') }); if (!p.calendar && src.calendar && !p.scenes.some((s) => s.when)) p.calendar = structuredClone(src.calendar); }, { quiet: true });
    close();
    emit({ full: true });
    toast(tr`${plural(ids.length, tr('Eintrag'), tr('Einträge'))} aus „${src.title}“ übernommen.`);
  });
}

/* --------------------------------------------------------------- actions */

act('project-new', () => newDialog());
act('project-connect', connectDialog);
act('project-carry', ({ id }) => carryDialog(id));
act('project-untie', async ({ id }) => { commit('Verbindung lösen', (p) => { p.links = p.links.filter((l) => l.id !== id); }, { quiet: true }); await sync(); });
act('project-open', async ({ id }) => { if (id === db.p.id) { location.hash = 'netz'; return; } try { await openProject(id); location.hash = 'netz'; } catch (err) { fail(err); } });
act('project-entry', async ({ project, id }) => { try { await openProject(project); location.hash = 'blatt-' + id; } catch (err) { fail(err); } });
act('book-menu', ({ id }) => {
  const p = db.list.find((x) => x.id === id), own = !p.role || p.role === 'owner', open = id === db.p.id, go = async (then) => { close(); try { if (!open) await openProject(id); then(); } catch (err) { fail(err); } };
  const { el, close } = openDialog(open ? db.p.title : p.title, html`<div class="menulist">${open ? '' : html`<button type="button" data-do="open">${icon('book-open')}Öffnen</button>`}<button type="button" data-do="sequel">${icon('book-plus')}Fortsetzung anlegen</button><button type="button" data-do="prequel">${icon('book-marked')}Vorgeschichte anlegen</button>${p.role === 'reader' ? '' : html`<button type="button" data-do="connect" ${db.list.length > 1 ? '' : 'disabled'}>${icon('link-2')}Mit anderem Projekt verbinden</button>`}<button type="button" data-do="export">${icon('download')}Exportieren</button>${own && p.sample ? html`<button type="button" data-do="reset">${icon('rotate-ccw')}Beispiel zurücksetzen</button>` : ''}${!own || (!online && p.sample) ? '' : html`<button type="button" class="danger" data-do="delete">${icon('trash-2')}Löschen</button>`}</div>`, { cls: 'small' });
  el.addEventListener('click', (ev) => {
    const what = ev.target.closest('[data-do]')?.dataset.do;
    if (what === 'open') go(() => { location.hash = 'netz'; });
    if (what === 'sequel' || what === 'prequel') { close(); newDialog({ type: what, to: id }); }
    if (what === 'connect') go(connectDialog);
    if (what === 'export') go(() => document.dispatchEvent(new CustomEvent('export')));
    if (what === 'reset') { close(); sample(p.sample, true); }
    if (what === 'delete') { close(); remove(p); }
  });
});
async function remove(p) {
  const shared = p.people > 1;
  if (!(await ask({ title: tr`„${p.title}“ löschen?`, text: tr`${online ? tr`Das Projekt verschwindet ${server.solo ? tr('von diesem Rechner') : tr('vom Server')}${shared ? tr(', auch für alle anderen, die daran arbeiten') : ''}.` : tr('Das Projekt wird aus diesem Browser entfernt.')} Das lässt sich nicht rückgängig machen. Sichere es vorher als Datei, wenn du es behalten willst.`, yes: tr('Projekt löschen'), danger: true }))) return;
  try { await deleteProject(p.id); emit({ full: true }); toast(tr('Projekt gelöscht.')); } catch (err) { fail(err); }
}
/** Opens an example, or puts it back to how it was at the beginning. */
async function sample(kind, reset = false) {
  if (reset && !(await ask({ title: tr`„${SAMPLES[kind].title}“ zurücksetzen?`, text: tr('Alle Änderungen an diesem Beispiel gehen verloren. Deine eigenen Projekte bleiben unberührt.'), yes: tr('Zurücksetzen'), danger: true }))) return;
  try { await openSample(kind, { fresh: reset }); location.hash = 'netz'; emit({ full: true }); if (reset) toast(tr('Das Beispiel ist wieder im Anfangszustand.')); } catch (err) { fail(err); }
}
act('project-sample', ({ kind }) => sample(kind));

export default {
  title: tr('Bücherregal'), tools: () => '',
  render(el) { root = el; el.innerHTML = '<div class="shelfpage"></div>'; draw(); refreshList().then(() => { if (root === el && el.isConnected) draw(); }).catch(() => { /* the list in memory will do */ }); },
  update: draw,
};
