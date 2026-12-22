// Dialogs: create entities and relations, edit portraits, search.

import { $, $$, esc, html, low, raw, tr, uid } from './lib.js';
import { BACK_COLORS, BEARDS, HAIRS, HAIR_COLORS, HATS, SKINS, TOPS, TOP_COLORS, VIGNETTES, portraitInner, vignetteInner } from './art.js';
import { icon } from './icons.js';
import { act, openDialog, toast } from './shell.js';
import { NAMES, RELATIONS, ROLES, THREAD_COLORS, TYPES } from './schema.js';
import { commit, db, emit, entity, expert, saveView, ui } from './store.js';
import { S, clockIndex, clockScene, name, ofType, search } from './story.js';
import { face, options, stitchOf } from './parts.js';
import { aiReady, openAi } from './ai.js';

/** What the history says. Labels of changes are stored in German and translated when they are shown. */
const LABELS = { character: 'Figur anlegen', place: 'Ort anlegen', group: 'Gruppe anlegen', item: 'Gegenstand anlegen', lore: 'Weltwissen anlegen', note: 'Notiz anlegen' };

const any = (list) => list[Math.floor(Math.random() * list.length)];

export const randomPortrait = (female = Math.random() < 0.5) => {
  return { skin: Math.floor(Math.random() * 5), hair: any(HAIR_COLORS.slice(0, 6)), style: any(female ? ['bob', 'long', 'bun', 'curls', 'braid', 'bangs', 'short'] : ['short', 'parted', 'messy', 'curls', 'wreath', 'bald']), beard: female ? 'none' : any(['none', 'none', 'stubble', 'full', 'moustache', 'goatee']), hat: 'none', top: any(['sweater', 'turtleneck', 'shirt', 'coat', 'jacket']), topColor: any(TOP_COLORS), back: any(BACK_COLORS), mouth: any(['calm', 'smile', 'smirk']), glasses: Math.random() < 0.2 };
};

export function makeEntity(type, values = {}) {
  const base = { id: uid(type[0]), type, name: TYPES[type].fresh, aliases: [], tags: [], summary: '' };
  if (type === 'character') Object.assign(base, { role: 'support', color: any(THREAD_COLORS), portrait: randomPortrait(), arc: [], interview: {} });
  if (type === 'place') Object.assign(base, { vignette: 'house', parent: '' });
  if (type === 'group') Object.assign(base, { members: [], color: any(THREAD_COLORS), inNet: true });
  return { ...base, ...values };
}

export const makeScene = (chapterId, values = {}) => ({ id: uid('s'), chapter: chapterId, title: tr('Neue Szene'), when: '', place: '', pov: '', cast: [], items: [], threads: db.p.threads[0] ? [db.p.threads[0].id] : [], tension: 5, status: 'idea', words: 0, target: 1800, summary: '', mood: {}, ...values });

/* ------------------------------------------------------------ new things */

export function newEntity(type, { at, then } = {}) {
  let portrait = randomPortrait();
  const person = type === 'character';
  const { el, close } = openDialog(TYPES[type].fresh, html`<form id="new-form" class="newform">
      ${person ? html`<div class="newpic"><svg id="new-pic" class="face character xl" viewBox="0 0 100 100" aria-hidden="true">${raw(portraitInner(portrait))}</svg><button type="button" class="btn quiet" id="new-roll">${icon('dices')}Anderes Gesicht</button></div>` : ''}
      <div class="newfields">
        <label class="field"><span>Name</span><input id="new-name" name="name" required autofocus autocomplete="off"></label>
        ${person ? html`<div class="namer"><span>Name vorschlagen:</span>${Object.entries(NAMES).map(([k, n]) => html`<button type="button" class="chip" data-name="${k}">${n.name}</button>`)}</div>
        <label class="field"><span>Rolle</span><select name="role">${options(Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [k, v.name])), 'support')}</select></label>` : ''}
        ${type === 'place' ? html`<fieldset class="vigs"><legend>Bild</legend>${Object.entries(VIGNETTES).map(([k, v], i) => html`<label title="${v}"><input type="radio" name="vignette" value="${k}" ${i === 3 ? 'checked' : ''}><svg viewBox="0 0 100 100" class="face place" aria-hidden="true">${raw(vignetteInner(k))}</svg><span class="sr">${v}</span></label>`)}</fieldset>` : ''}
        <label class="field"><span>In einem Satz</span><textarea name="summary" rows="2"></textarea></label>
      </div></form>`,
  { foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="submit" form="new-form" class="btn main">${low(TYPES[type].one)} anlegen</button>` });
  $('#new-roll', el)?.addEventListener('click', () => { portrait = randomPortrait(); $('#new-pic', el).innerHTML = portraitInner(portrait); });
  $$('[data-name]', el).forEach((b) => b.addEventListener('click', () => {
    const n = NAMES[b.dataset.name];
    const taken = new Set(ofType('character').map((c) => c.name.split(' ')[0]));
    const female = Math.random() < 0.5;
    const pool = (female ? n.f : n.m).split(' ').filter((x) => !taken.has(x));
    $('#new-name', el).value = `${any(pool)} ${any(n.l.split(' '))}`;
    portrait = randomPortrait(female);
    $('#new-pic', el).innerHTML = portraitInner(portrait);
  }));
  $('#new-form', el).addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(ev.target));
    if (!data.name.trim()) return;
    const e = makeEntity(type, { ...data, name: data.name.trim(), ...(person ? { portrait } : {}) });
    commit(LABELS[type], (p) => { p.entities.push(e); if (at) p.net.pos[e.id] = at; }, { quiet: true });
    close();
    ui.sel = { kind: 'entity', id: e.id };
    then?.(e);
    emit({});
  });
}
act('new-entity', (d) => newEntity(d.type || 'character'));

export function newRelation(from = '', to = '') {
  let type = 'friend';
  const everyone = [['character', tr('Figuren')], ['place', tr('Orte')], ['item', tr('Gegenstände')], ['group', tr('Gruppen')]];
  const list = (value) => html`<option value="">Auswählen</option>${everyone.map(([t, l]) => html`<optgroup label="${l}">${ofType(t).map((e) => html`<option value="${e.id}" ${e.id === value ? 'selected' : ''}>${e.name}</option>`)}</optgroup>`)}`;
  const s = clockScene();
  const { el, close } = openDialog(tr('Faden knüpfen'), html`<form id="rel-form">
      <div class="pair"><label class="field"><span>Von</span><select name="from" required>${list(from)}</select></label><label class="field"><span>Zu</span><select name="to" required>${list(to)}</select></label></div>
      <div class="types" role="group" aria-label="Art der Verbindung">${Object.entries(RELATIONS).map(([k, r]) => html`<button type="button" data-type="${k}" aria-pressed="${String(k === type)}">${stitchOf(k, 40)}<span>${r.name}</span></button>`)}</div>
      <label class="field" id="rel-kin" hidden><span>Verwandtschaft</span><select name="kin"><option value="parent">Erste Person ist Elternteil der zweiten</option><option value="partner">Paar</option><option value="sibling">Geschwister</option><option value="">Andere</option></select></label>
      <label class="field"><span>Was verbindet sie?</span><input name="label" autofocus autocomplete="off" placeholder="zum Beispiel: schuldet ihr einen Gefallen"></label>
      ${s && clockIndex() > 0 ? html`<label class="check"><input type="checkbox" name="since" value="${s.id}"> Beginnt erst in Szene ${S().label.get(s.id)} „${s.title}“</label>` : ''}
    </form>`, { foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="submit" form="rel-form" class="btn main">Faden knüpfen</button>` });
  $$('[data-type]', el).forEach((b) => b.addEventListener('click', () => { type = b.dataset.type; $$('[data-type]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('#rel-kin', el).hidden = type !== 'family'; }));
  $('#rel-form', el).addEventListener('submit', (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.target));
    if (!d.from || !d.to || d.from === d.to) { toast(tr('Wähle zwei verschiedene Enden für den Faden.')); return; }
    const r = { id: uid('r'), from: d.from, to: d.to, type, label: d.label.trim(), strength: 3, phases: [], ...(d.since ? { since: d.since } : {}), ...(type === 'family' && d.kin ? { kin: d.kin } : {}) };
    commit('Faden knüpfen', (p) => p.relations.push(r), { quiet: true });
    close();
    ui.sel = { kind: 'relation', id: r.id };
    emit({});
  });
}
act('new-relation', (d) => newRelation(d.from, d.to));

export function newScene(chapterId, values = {}) {
  const { shownChapters } = S();
  let target = chapterId || shownChapters.at(-1)?.id;
  const first = !target && { id: uid('k'), book: ui.book === 'all' ? db.p.books[0].id : ui.book, title: tr('Kapitel 1'), act: 1, target: 5000, doc: null };
  if (first) target = first.id;
  const s = makeScene(target, values);
  commit('Szene anlegen', (p) => { if (first) p.chapters.push(first); p.scenes.push(s); }, { quiet: true });
  // In writing mode the new scene is opened to write in, elsewhere to plan it
  const writing = location.hash === '#schreiben';
  if (writing) { ui.write = { chapter: target, scene: s.id }; ui.sel = null; saveView(); } else ui.sel = { kind: 'scene', id: s.id };
  emit({});
  if (writing) { const el = $('.wtitle .title'); el?.focus(); el?.select(); }
  return s;
}
act('new-scene', (d) => newScene(d.chapter, d.thread ? { threads: [d.thread] } : {}));

/** Menu behind the main "Neu" button. */
act('new-menu', () => {
  const { el, close } = openDialog(tr('Was möchtest du anlegen?'), html`<div class="newmenu">
    ${[['character', tr('Eine Person mit Gesicht, Ziel und Geheimnis')], ['place', tr('Ein Schauplatz mit Stimmung und Sinnen')], ...(expert() ? [['item', tr('Ein Ding, das Bedeutung trägt')], ['group', tr('Familie, Bande, Behörde')], ['lore', tr('Regeln und Geschichte deiner Welt')]] : []), ['note', tr('Recherche, Einfall, offene Frage')]].map(([t, sub]) => html`<button type="button" data-new="${t}">${icon(TYPES[t].icon)}<b>${TYPES[t].one}</b><span>${sub}</span></button>`)}
    <button type="button" data-new="scene">${icon('file-text')}<b>Szene</b><span>Kommt ans Ende des letzten Kapitels</span></button>
    <button type="button" data-new="relation">${icon('link-2')}<b>Faden</b><span>Eine Verbindung zwischen zwei Einträgen</span></button></div>`);
  $$('[data-new]', el).forEach((b) => b.addEventListener('click', () => { close(); const t = b.dataset.new; if (t === 'scene') newScene(); else if (t === 'relation') newRelation(); else newEntity(t); }));
});

/* --------------------------------------------------------------- picture */

/** Reads an image file, scales it down and returns a data URL. */
export function loadImage(file, size, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) { reject(new Error(tr('Bitte ein Bild als JPG, PNG oder WebP wählen.'))); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, size / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(tr('Das Bild lässt sich nicht lesen.'))); };
    img.src = url;
  });
}

act('picture', (d) => {
  const e = entity(d.id);
  if (!e) return;
  const p = { ...(e.portrait || {}) };
  let vignette = e.vignette;
  let image = e.image || '';
  const dots = (key, list) => html`<div class="dots" role="group">${list.map((c, i) => { const v = key === 'skin' ? i : c; return html`<button type="button" data-k="${key}" data-v="${v}" style="background:${Array.isArray(c) ? c[0] : c}" aria-label="Farbe ${i + 1}" aria-pressed="${String(String(p[key]) === String(v))}"></button>`; })}</div>`;
  const chips = (key, map) => html`<div class="chips">${Object.entries(map).map(([k, v]) => html`<button type="button" class="chip" data-k="${key}" data-v="${k}" aria-pressed="${String((p[key] || Object.keys(map)[0]) === k)}">${v}</button>`)}</div>`;
  const row = (label, body) => html`<div class="prow"><span>${label}</span>${body}</div>`;
  const controls = e.type === 'character' ? html`
      ${row(tr('Haut'), dots('skin', SKINS))}${row(tr('Haare'), chips('style', HAIRS))}${row(tr('Haarfarbe'), dots('hair', HAIR_COLORS))}
      ${row(tr('Bart'), chips('beard', BEARDS))}${row(tr('Kopf'), chips('hat', HATS))}${row(tr('Kleidung'), chips('top', TOPS))}${row(tr('Farbe'), dots('topColor', TOP_COLORS))}
      ${row(tr('Mund'), chips('mouth', { calm: tr('Ernst'), smile: tr('Lächeln'), smirk: tr('Schief') }))}${row(tr('Hintergrund'), dots('back', BACK_COLORS))}
      ${row(tr('Details'), html`<div class="chips"><button type="button" class="chip" data-flag="glasses" aria-pressed="${String(!!p.glasses)}">Brille</button><button type="button" class="chip" data-flag="old" aria-pressed="${String(!!p.old)}">Falten</button></div>`)}`
    : e.type === 'place' ? html`<div class="vigs wide">${Object.entries(VIGNETTES).map(([k, v]) => html`<button type="button" data-vig="${k}" title="${v}" aria-label="${v}" aria-pressed="${String(k === vignette)}"><svg viewBox="0 0 100 100" class="face place">${raw(vignetteInner(k))}</svg></button>`)}</div>`
      : html`<p>Lade ein eigenes Bild hoch, um das Symbol zu ersetzen.</p>`;
  const { el, close } = openDialog(tr`Bild für ${e.name}`, html`<div class="picedit"><div class="preview"><div id="pic-now"></div><label class="btn quiet file">${icon('image-plus')}Eigenes Bild<input type="file" id="pic-file" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="btn quiet" id="pic-clear">Zeichnung verwenden</button></div><div class="controls">${controls}</div></div>`,
    { cls: 'wide', foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="button" class="btn main" id="pic-save">Bild übernehmen</button>` });
  const show = () => { $('#pic-now', el).innerHTML = String(face({ ...e, portrait: p, vignette, image }, 'xxl')); $('#pic-clear', el).hidden = !image; };
  show();
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-k],[data-flag],[data-vig]');
    if (!b) return;
    image = '';
    if (b.dataset.k) { p[b.dataset.k] = b.dataset.k === 'skin' ? Number(b.dataset.v) : b.dataset.v; $$(`[data-k="${b.dataset.k}"]`, el).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }
    if (b.dataset.flag) { p[b.dataset.flag] = !p[b.dataset.flag]; b.setAttribute('aria-pressed', String(p[b.dataset.flag])); }
    if (b.dataset.vig) { vignette = b.dataset.vig; $$('[data-vig]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }
    show();
  });
  $('#pic-file', el).addEventListener('change', async (ev) => { try { image = await loadImage(ev.target.files[0], 420); show(); } catch (err) { toast(err.message); } });
  $('#pic-clear', el).addEventListener('click', () => { image = ''; show(); });
  $('#pic-save', el).addEventListener('click', () => { commit('Bild ändern', () => { const t = entity(e.id); t.image = image; if (e.type === 'character') t.portrait = p; if (e.type === 'place') t.vignette = vignette; }, { quiet: true }); close(); emit({}); });
});

/* ---------------------------------------------------------------- search */

export function openSearch() {
  if ($('.dlg.search')) return;
  const start = [
    { act: 'new-entity', type: 'character', icon: 'user-round', title: tr('Neue Figur anlegen') }, { act: 'new-scene', icon: 'file-text', title: tr('Neue Szene anlegen') }, { act: 'new-relation', icon: 'link-2', title: tr('Faden knüpfen') },
    { go: 'netz', icon: 'waypoints', title: tr('Beziehungsnetz öffnen') }, ...(expert() ? [{ go: 'pruefung', icon: 'clipboard-check', title: tr('Geschichte prüfen') }] : []), { go: 'hilfe', icon: 'book-open', title: tr('Handbuch öffnen') },
  ];
  const { el, close } = openDialog(tr('Suchen'), html`<input id="q" type="search" placeholder="Figur, Ort, Szene oder ein Wort aus deinen Notizen" autofocus autocomplete="off" aria-label="Suchbegriff"><div id="hits" class="hits" role="listbox" aria-label="Treffer"></div>`, { cls: 'search' });
  let list = [], sel = 0;
  const draw = () => {
    const q = $('#q', el).value;
    list = q.trim() ? search(q).filter((h) => expert() || !['thread', 'seed'].includes(h.kind)) : start;
    if (q.trim().length > 3 && aiReady()) list.push({ ask: q.trim(), icon: 'message-circle', title: tr`KI fragen: „${q.trim()}“`, sub: tr('Mit deinem ganzen Projekt als Grundlage') });
    sel = Math.min(sel, Math.max(0, list.length - 1));
    $('#hits', el).innerHTML = String(list.length ? html`${list.map((h, i) => { const e = h.kind === 'entity' ? S().byId.get(h.id) : null; return html`<button type="button" role="option" data-i="${i}" aria-selected="${String(i === sel)}">${e ? face(e, 'sm') : html`<span class="hic">${icon(h.icon || { scene: 'file-text', chapter: 'book-open', thread: 'route', seed: 'sprout' }[h.kind])}</span>`}<b>${h.title}</b><span>${h.found ? raw(excerpt(h.found, q)) : h.sub || ''}</span></button>`; })}` : html`<p class="none">Kein Treffer. Suche nach einem Namen, Alias oder Stichwort.</p>`);
    $('[aria-selected=true]', el)?.scrollIntoView({ block: 'nearest' });
  };
  const open = (h) => {
    if (!h) return;
    close();
    if (h.act) { h.act === 'new-entity' ? newEntity(h.type) : h.act === 'new-scene' ? newScene() : newRelation(); return; }
    if (h.go) { location.hash = h.go; return; }
    if (h.ask) { openAi('ask', h.ask); return; }
    if (h.kind === 'entity' || h.kind === 'scene') { ui.sel = { kind: h.kind, id: h.id }; emit({}); }
    else location.hash = { chapter: 'kapitel', thread: 'raster', seed: 'andeutungen' }[h.kind];
  };
  $('#q', el).addEventListener('input', () => { sel = 0; draw(); });
  el.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + list.length) % Math.max(1, list.length); draw(); }
    if (ev.key === 'Enter') { ev.preventDefault(); open(list[sel]); }
  });
  $('#hits', el).addEventListener('click', (ev) => { const b = ev.target.closest('[data-i]'); if (b) open(list[Number(b.dataset.i)]); });
  draw();
}
act('search', openSearch);

function excerpt(text, q) {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return esc(text.slice(0, 70));
  let a = Math.max(0, i - 28);
  if (a) a = Math.min(i, text.indexOf(' ', a) + 1 || i);
  return (a ? '… ' : '') + esc(text.slice(a, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length, i + q.length + 46));
}

export { name };
