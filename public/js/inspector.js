// Side panel with the details of whatever is selected.

import { fmtDate, html, num, parseDate, plural, tr } from './lib.js';
import { act, ask, redraw, toast } from './shell.js';
import { icon } from './icons.js';
import { KIN, RELATIONS, ROLES, STATUS, TYPES } from './schema.js';
import { commit, db, emit, entity, expert, look, people, relation, removeEntity, removeScene, saveView, scene, ui } from './store.js';
import { S, clockIndex, clockScene, firstName, journey, name, ofType, other, relationAt, relationText, relationsOf, scenesOf, together } from './story.js';
import { area, dateInput, entityMap, face, faces, field, options, pick, sceneNo, sceneOptions, stitchOf, text, typeChips, who, fromLine } from './parts.js';
import { commentBox } from './comments.js';
import { aiButton } from './ai.js';

export function select(kind, id) {
  ui.sel = kind ? { kind, id } : null;
  saveView();
  look();
  emit({ selection: true });
}
act('select', (d) => { if (d.id) select(d.kind, d.id); });
act('deselect', () => select(null));

const CLOCKED = new Set(['netz', 'karte', 'stammbaum']);
const usesClock = () => expert() && CLOCKED.has(ui.view);
/** Point in the story the panel talks about: the clock, the scene being written, or the end. */
const now = () => (usesClock() ? clockIndex() : (ui.view === 'schreiben' && S().no.get(ui.write.scene)) || 1e9);

export function renderInspector(box) {
  const s = ui.sel;
  const body = s && { entity: entityPanel, relation: relationPanel, scene: scenePanel, pair: pairPanel }[s.kind]?.(s);
  box.hidden = !body;
  document.body.classList.toggle('has-inspector', !!body);
  if (!body) { box.innerHTML = ''; return; }
  if (box.dataset.key !== s.kind + s.id) { box.dataset.key = s.kind + s.id; box.scrollTop = 0; }
  redraw(box, body);
}

const close = html`<button type="button" class="ib close" data-act="deselect" aria-label="Schließen">${icon('x')}</button>`;
/** Others who have the same entry open. */
const company = () => { const names = [...new Set(people.here.filter((p) => ui.sel && p.sel === `${ui.sel.kind}:${ui.sel.id}`).map((p) => p.name))]; return names.length ? html`<p class="company">${names.join(tr(' und '))} ${names.length > 1 ? tr('sind') : tr('ist')} gerade auch hier.</p>` : ''; };
/** In simple mode: says what is there but not shown. */
export const more = (n, one, many) => (n && !expert() ? html`<p class="more">${plural(n, one, many)} siehst du im Expertenmodus.<button type="button" class="link" data-act="mode" data-value="expert">Umschalten</button></p>` : '');

/* ---------------------------------------------------------------- entity */

function strip(id) {
  const { shown } = S();
  if (!shown.length) return '';
  const mine = scenesOf(id, shown);
  return html`<section><h3>Auftritte</h3><div class="strip" style="--n:${shown.length}">${shown.map((s) => html`<button type="button" class="${mine.includes(s) ? (s.pov === id ? 'on pov' : 'on') : ''}" data-act="select" data-kind="scene" data-id="${s.id}" title="${sceneNo(s)}. ${s.title}" aria-label="Szene ${sceneNo(s)}, ${s.title}${mine.includes(s) ? tr(', dabei') : ''}"></button>`)}</div><p class="soft">${mine.length ? tr`In ${mine.length} von ${plural(shown.length, tr('Szene'), tr('Szenen'))}` : tr('Noch in keiner Szene')}</p></section>`;
}

function relationRows(id) {
  const at = now();
  const rows = relationsOf(id).map((r) => ({ r, s: relationAt(r, at) })).sort((a, b) => !a.s - !b.s || Object.keys(RELATIONS).indexOf(a.r.type) - Object.keys(RELATIONS).indexOf(b.r.type));
  return html`<section><h3>Fäden</h3><div class="rows">${rows.map(({ r, s }) => {
    const o = entity(other(r, id));
    if (!o) return '';
    return html`<button type="button" class="row ${s ? '' : 'later'}" data-act="select" data-kind="relation" data-id="${r.id}">${stitchOf(s ? s.type : r.type, 34)}${face(o, 'sm')}<span><b>${o.name}</b><small>${s ? relationText(r, s, id) : tr`ab Szene ${S().label.get(r.since)}`}</small></span></button>`;
  })}</div><button type="button" class="btn quiet wide" data-act="new-relation" data-from="${id}">${icon('plus')}Faden knüpfen</button></section>`;
}

function entityPanel({ id }) {
  const e = entity(id);
  if (!e) return null;
  const at = now(), all = expert();
  const arc = all && (e.arc || []).filter((x) => (S().no.get(x.scene) ?? 1e9) <= at).sort((a, b) => S().no.get(a.scene) - S().no.get(b.scene)).at(-1);
  const route = e.type === 'character' && ui.view === 'karte' ? journey(id, clockIndex()) : null;
  const guests = e.type === 'place' ? [...new Set(scenesOf(id).flatMap((s) => s.cast))] : [];
  return html`<header class="ihead">${close}<button type="button" class="pic" data-act="picture" data-id="${id}" aria-label="Bild ändern">${face(e, 'lg')}</button>
    <div><input class="title" data-bind="entity:${id}:name" value="${e.name}" aria-label="Name" autocomplete="off"><p class="soft">${e.type === 'character' ? [ROLES[e.role]?.name, e.job].filter(Boolean).join(', ') : e.type === 'place' && e.parent ? tr`Ort in ${name(e.parent)}` : TYPES[e.type].one}</p></div></header>
    <div class="ibody">${company()}${fromLine(e)}
      ${area(`entity:${id}:summary`, e.summary, { placeholder: tr('Beschreibe den Eintrag in einem Satz'), cls: 'lead' })}
      <a class="btn quiet wide" href="#blatt-${id}">${icon('scroll-text')}Ganzes Blatt öffnen</a>
      ${e.type === 'character' ? aiButton('talk', { id }, tr('Mit der Figur sprechen')) : ''}
      ${arc ? html`<section><h3>Stand nach Szene ${S().label.get(arc.scene)}</h3><p class="quote">${arc.text}</p></section>` : ''}
      ${route?.length ? html`<section><h3>Weg bis hierher</h3><ol class="route">${route.map((x) => html`<li><button type="button" class="link" data-act="select" data-kind="entity" data-id="${x.place}">${name(x.place)}</button></li>`)}</ol></section>` : ''}
      ${e.type === 'group' ? html`<section><h3>Mitglieder</h3><div class="whos">${(e.members || []).map((m) => who(m))}</div></section>` : ''}
      ${guests.length ? html`<section><h3>Wer hierherkommt</h3><div class="whos">${guests.map((g) => who(g))}</div></section>` : ''}
      ${['lore', 'note'].includes(e.type) ? html`<section><p>${e.text}</p></section>` : ''}
      ${e.type === 'group' ? '' : relationRows(id)}
      ${['character', 'place', 'item'].includes(e.type) ? strip(id) : ''}
      ${!all ? '' : e.type === 'group' ? html`<label class="check"><input type="checkbox" data-bind="entity:${id}:inNet" ${e.inNet ? 'checked' : ''}> Im Beziehungsnetz umranden</label>` : ['character', 'place', 'item'].includes(e.type) ? html`<label class="check"><input type="checkbox" data-change="off-net" data-edit data-id="${id}" ${e.offNet ? '' : 'checked'}> Im Beziehungsnetz zeigen</label>` : ''}
      ${commentBox('entity:' + id)}
      <button type="button" class="link danger" data-act="delete-entity" data-id="${id}">${icon('trash-2')}${TYPES[e.type].one} löschen</button>
    </div>`;
}
act('off-net', (d, el) => { commit('Im Netz zeigen', () => { entity(d.id).offNet = !el.checked; }); });

act('delete-entity', async ({ id }) => {
  const e = entity(id);
  const n = relationsOf(id).length, m = scenesOf(id).length;
  const words = [n && plural(n, tr('Faden'), tr('Fäden')), m && tr`${plural(m, tr('Szene'), tr('Szenen'))} mit diesem Eintrag`].filter(Boolean).join(tr(' und '));
  if (!(await ask({ title: tr`${e.name} löschen?`, text: words ? tr`Betroffen: ${words}. Die Szenen selbst bleiben erhalten. Du kannst das Löschen rückgängig machen.` : tr('Du kannst das Löschen rückgängig machen.'), yes: tr('Löschen'), danger: true }))) return;
  ui.sel = null;
  commit(`„${e.name}“ löschen`, (p) => removeEntity(p, id));
  if (location.hash === `#blatt-${id}`) location.hash = e.type === 'place' ? 'orte' : e.type === 'character' ? 'figuren' : expert() ? 'lexikon' : 'notizen';
  toast(tr`${e.name} ist gelöscht.`);
});

/* -------------------------------------------------------------- relation */

function relationPanel({ id }) {
  const r = relation(id);
  if (!r) return null;
  const a = entity(r.from), b = entity(r.to);
  if (!a || !b) return null;
  const { no, label } = S();
  const at = now();
  const state = relationAt(r, at);
  // Simple mode shows one plain state, unless the thread already changes over time
  const changes = expert() || r.since || r.phases?.length;
  const list = [{ base: true }, ...[...(r.phases || [])].map((x, i) => ({ ...x, i })).sort((x, y) => (no.get(x.scene) ?? 0) - (no.get(y.scene) ?? 0))];
  const here = usesClock() ? clockScene() : null;
  const canAdd = here && !(r.phases || []).some((x) => x.scene === here.id) && r.since !== here.id && relationAt(r, at);
  const kinds = Object.fromEntries(Object.entries(RELATIONS).map(([k, y]) => [k, y.name]));
  return html`<header class="ihead rel">${close}<div class="ends"><button type="button" data-act="select" data-kind="entity" data-id="${a.id}">${face(a, 'lg')}<b>${firstName(a)}</b></button><span class="between">${stitchOf(state?.type || r.type, 74)}</span><button type="button" data-act="select" data-kind="entity" data-id="${b.id}">${face(b, 'lg')}<b>${firstName(b)}</b></button></div></header>
    <div class="ibody">${company()}
      ${changes ? html`<p class="lead">${state ? state.label || RELATIONS[state.type].name : tr`Beginnt erst in Szene ${label.get(r.since)}.`}</p>` : html`${field(tr('Was verbindet sie?'), area(`relation:${id}:label`, r.label, { placeholder: tr('zum Beispiel: schuldet ihr einen Gefallen') }))}
        <div class="field"><span>Art</span>${typeChips('relation-type', r.type, { id })}</div>
        <label class="range"><span>Stärke</span><input type="range" min="1" max="5" step="1" data-bind="relation:${id}:strength" data-live value="${r.strength}"></label>`}
      ${r.type === 'family' ? field(tr('Verwandtschaft'), html`<select data-bind="relation:${id}:kin">${options({ parent: tr`${firstName(a)} ist Elternteil von ${firstName(b)}`, partner: KIN.partner, sibling: KIN.sibling }, r.kin, tr('Andere'))}</select>`) : ''}
      ${changes ? html`<section><h3>So verändert sich der Faden</h3>
        <ol class="phases">${list.map((x) => {
          const path = x.base ? `relation:${id}:` : `relation:${id}:phases.${x.i}.`;
          const v = x.base ? r : x;
          return html`<li class="${state && (x.base ? state.at === (r.since ? no.get(r.since) : 0) : state.at === no.get(x.scene)) ? 'current' : ''}" style="--c:${RELATIONS[v.type].color}">
            <div class="ph1">${x.base ? html`<select data-bind="relation:${id}:since" aria-label="Beginn">${sceneOptions(r.since, tr('Von Anfang an'))}</select>` : html`<select data-bind="${path}scene" aria-label="Ab Szene">${sceneOptions(x.scene)}</select><button type="button" class="ib sm" data-act="phase-delete" data-id="${id}" data-i="${x.i}" aria-label="Wendung entfernen">${icon('x')}</button>`}</div>
            <div class="ph2">${stitchOf(v.type, 34)}${pick(path + 'type', kinds, v.type)}</div>
            ${area(path + 'label', v.label, { placeholder: tr('Was verbindet sie hier?') })}
            <label class="range"><span>Stärke</span><input type="range" min="1" max="5" step="1" data-bind="${path}strength" data-live value="${v.strength}"></label></li>`;
        })}</ol>
        ${expert() ? html`<button type="button" class="btn quiet wide" data-act="phase-add" data-id="${id}" data-scene="${canAdd ? here.id : ''}">${icon('plus')}${canAdd ? tr`Wendung in Szene ${label.get(here.id)}` : tr('Wendung hinzufügen')}</button>` : ''}</section>` : ''}
      ${field(tr('Notiz'), area(`relation:${id}:note`, r.note, { placeholder: tr('Was Leser wann erfahren sollen') }))}
      ${commentBox('relation:' + id)}
      <button type="button" class="link danger" data-act="delete-relation" data-id="${id}">${icon('unlink')}Faden lösen</button>
    </div>`;
}

act('relation-type', ({ id, type }) => commit('Art des Fadens ändern', () => { relation(id).type = type; }));
act('phase-add', ({ id, scene: at }) => {
  const r = relation(id);
  const used = new Set([r.since, ...(r.phases || []).map((x) => x.scene)]);
  const start = Math.max(0, ...[...used].map((x) => S().no.get(x) || 0));
  const free = at || S().all.find((s) => S().no.get(s.id) > start && !used.has(s.id))?.id || S().all.find((s) => !used.has(s.id))?.id;
  if (!free) { toast(tr('Dafür fehlt noch eine Szene.')); return; }
  const last = relationAt(r, S().no.get(free)) || r;
  commit('Wendung hinzufügen', () => { (relation(id).phases ||= []).push({ scene: free, type: last.type, label: '', strength: last.strength || 3 }); });
});
act('phase-delete', ({ id, i }) => commit('Wendung entfernen', () => relation(id).phases.splice(Number(i), 1)));
act('delete-relation', ({ id }) => { ui.sel = null; commit('Faden lösen', (p) => { p.relations = p.relations.filter((r) => r.id !== id); }); toast(tr('Der Faden ist gelöst.')); });

/* ------------------------------------------------------------------ pair */

function pairPanel({ id }) {
  const [x, y] = id.split('|');
  const a = entity(x), b = entity(y);
  if (!a || !b) return null;
  const pair = together(now()).find((t) => t.a + '|' + t.b === id);
  const rel = db.p.relations.filter((r) => (r.from === x && r.to === y) || (r.from === y && r.to === x));
  return html`<header class="ihead rel">${close}<div class="ends"><button type="button" data-act="select" data-kind="entity" data-id="${x}">${face(a, 'lg')}<b>${firstName(a)}</b></button><button type="button" data-act="select" data-kind="entity" data-id="${y}">${face(b, 'lg')}<b>${firstName(b)}</b></button></div></header>
    <div class="ibody"><p class="lead">${pair ? plural(pair.n, tr('gemeinsame Szene'), tr('gemeinsame Szenen')) : tr('Noch keine gemeinsame Szene')}</p>
      <div class="rows">${(pair?.scenes || []).map((s) => html`<button type="button" class="row" data-act="select" data-kind="scene" data-id="${s}"><span class="nr">${S().label.get(s)}</span><span><b>${scene(s).title}</b><small>${fmtDate(scene(s).when)}</small></span></button>`)}</div>
      ${rel.length ? html`<section><h3>Fäden</h3><div class="rows">${rel.map((r) => html`<button type="button" class="row" data-act="select" data-kind="relation" data-id="${r.id}">${stitchOf((relationAt(r, now()) || r).type, 34)}<span><b>${RELATIONS[(relationAt(r, now()) || r).type].name}</b><small>${(relationAt(r, now()) || r).label}</small></span></button>`)}</div></section>` : html`<button type="button" class="btn quiet wide" data-act="new-relation" data-from="${x}" data-to="${y}">${icon('plus')}Faden knüpfen</button>`}</div>`;
}

/* ----------------------------------------------------------------- scene */

/** Details of a scene that simple mode leaves out but that are filled in. */
const hiddenIn = (s) => [s.goal, s.conflict, s.outcome, s.flashback, s.items?.length, Object.keys(s.mood || {}).length].filter(Boolean).length;

function scenePanel({ id }) {
  const s = scene(id);
  if (!s) return null;
  const all = expert();
  const { chapterOf, chapterNo, no } = S();
  const c = chapterOf.get(s.chapter);
  const d = parseDate(s.when);
  const changes = all ? db.p.relations.filter((r) => r.since === id || (r.phases || []).some((x) => x.scene === id)) : [];
  const cast = new Set(s.cast), items = new Set(s.items || []);
  const adder = (kind, list, have, first) => { const free = Object.fromEntries(Object.entries(list).filter(([k]) => !have.has(k))); return Object.keys(free).length ? html`<select class="adder" data-change="scene-add" data-edit data-id="${id}" data-kind="${kind}" aria-label="${first}">${options(free, '', first)}</select>` : ''; };
  const chip = (kind, x) => html`<span class="chipx">${who(x)}<button type="button" data-act="scene-drop" data-id="${id}" data-kind="${kind}" data-x="${x}" aria-label="${name(x)} entfernen">${icon('x')}</button></span>`;
  return html`<header class="ihead scene">${close}<div><p class="soft">Szene ${sceneNo(s)}, Kapitel ${chapterNo.get(s.chapter)} „${c?.title}“</p><input class="title" data-bind="scene:${id}:title" value="${s.title}" aria-label="Titel der Szene" autocomplete="off"></div></header>
    <div class="ibody">${company()}
      ${area(`scene:${id}:summary`, s.summary, { placeholder: tr('Was geschieht hier?'), cls: 'lead' })}
      <a class="btn quiet wide" href="#schreiben" data-act="write-scene" data-id="${id}">${icon('pen-line')}Im Schreibmodus öffnen</a>
      ${aiButton('ideas', { id }, tr('Ideen für diese Szene'))}
      <div class="two">${field(tr('Stand'), pick(`scene:${id}:status`, Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.name])), s.status))}${field(tr('Perspektive'), pick(`scene:${id}:pov`, entityMap('character'), s.pov, tr('Noch offen')))}</div>
      ${field(tr('Ort'), pick(`scene:${id}:place`, entityMap('place'), s.place, tr('Noch offen')))}
      <div class="two when">${field(tr('Datum'), dateInput(s.when, { 'data-change': 'scene-when', 'data-id': id, 'data-part': 'd', 'data-edit': true }))}${field(tr('Uhrzeit'), html`<input type="time" data-change="scene-when" data-edit data-id="${id}" data-part="t" value="${s.when.split('T')[1] || ''}" ${d ? '' : 'disabled'}>`)}</div>
      ${all ? html`<label class="check"><input type="checkbox" data-bind="scene:${id}:flashback" ${s.flashback ? 'checked' : ''}> Rückblende</label>` : ''}
      <section><h3>Wer dabei ist</h3><div class="whos">${s.cast.map((x) => chip('cast', x))}${adder('cast', entityMap('character'), cast, tr('Figur hinzufügen'))}</div></section>
      ${all ? html`<section><h3>Gegenstände</h3><div class="whos">${(s.items || []).map((x) => chip('items', x))}${adder('items', entityMap('item'), items, tr('Gegenstand hinzufügen'))}</div></section>
      <section><h3>Handlungsstränge</h3><div class="chips">${db.p.threads.map((t) => html`<button type="button" class="chip thread" style="--t:${t.color}" data-act="scene-thread" data-id="${id}" data-thread="${t.id}" aria-pressed="${String(s.threads.includes(t.id))}">${t.title}</button>`)}</div></section>
      <section><h3>Aufbau</h3>${field(tr('Ziel'), area(`scene:${id}:goal`, s.goal))}${field(tr('Hindernis'), area(`scene:${id}:conflict`, s.conflict))}${field(tr('Ausgang'), area(`scene:${id}:outcome`, s.outcome))}
        <label class="range"><span>Spannung <b>${s.tension}</b></span><input type="range" min="1" max="10" data-bind="scene:${id}:tension" data-live value="${s.tension}"></label></section>
      ${s.cast.length ? html`<section><h3>Wie es ihnen danach geht</h3><div class="moods">${s.cast.map((x) => html`<label><span>${firstName(entity(x))}</span><input type="range" min="-3" max="3" data-bind="scene:${id}:mood.${x}" data-live value="${s.mood?.[x] ?? 0}" aria-label="${name(x)}: von schlecht bis gut"></label>`)}</div></section>` : ''}
      ${changes.length ? html`<section><h3>Hier verändert sich</h3><div class="rows">${changes.map((r) => { const st = relationAt(r, no.get(id)); return html`<button type="button" class="row" data-act="select" data-kind="relation" data-id="${r.id}">${stitchOf(st.type, 34)}<span><b>${firstName(entity(r.from))} und ${firstName(entity(r.to))}</b><small>${st.label}</small></span></button>`; })}</div></section>` : ''}` : ''}
      <div class="two">${field(tr('Wörter'), db.p.texts[id] && !db.p.excerpt?.[id] ? html`<output class="num" title="Gezählt aus dem Text dieser Szene">${num(s.words)}</output>` : text(`scene:${id}:words`, s.words, { as: 'number', cls: 'num' }))}${field(tr('Ziel in Wörtern'), text(`scene:${id}:target`, s.target, { as: 'number', cls: 'num' }))}</div>
      ${field(tr('Notiz'), area(`scene:${id}:note`, s.note))}
      <div class="two">${field(tr('Kapitel'), html`<select data-change="scene-chapter" data-edit data-id="${id}">${options(Object.fromEntries(S().chapters.map((k) => [k.id, `${chapterNo.get(k.id)}. ${k.title}`])), s.chapter)}</select>`)}<div class="movers"><button type="button" class="ib" data-act="scene-move" data-id="${id}" data-by="-1" aria-label="Szene nach vorn">${icon('arrow-up')}</button><button type="button" class="ib" data-act="scene-move" data-id="${id}" data-by="1" aria-label="Szene nach hinten">${icon('arrow-down')}</button></div></div>
      ${more(hiddenIn(s), tr('weitere Angabe'), tr('weitere Angaben'))}
      ${commentBox('scene:' + id)}
      <button type="button" class="link danger" data-act="delete-scene" data-id="${id}">${icon('trash-2')}Szene löschen</button>
    </div>`;
}

act('scene-add', (d, el) => { const v = el.value; if (v) commit('Szene ändern', () => { const s = scene(d.id); s[d.kind] = [...(s[d.kind] || []), v]; }); });
act('scene-drop', (d) => commit('Szene ändern', () => { const s = scene(d.id); s[d.kind] = s[d.kind].filter((x) => x !== d.x); }));
act('scene-thread', (d) => commit('Handlungsstrang ändern', () => { const s = scene(d.id); s.threads = s.threads.includes(d.thread) ? s.threads.filter((t) => t !== d.thread) : [...s.threads, d.thread]; }));
act('scene-when', (d, el) => commit('Zeitpunkt ändern', () => { const s = scene(d.id); const [day, time] = s.when.split('T'); s.when = d.part === 'd' ? (el.value ? el.value + (time ? 'T' + time : '') : '') : day + (el.value ? 'T' + el.value : ''); }));
act('scene-chapter', (d, el) => { const v = el.value; commit('Szene verschieben', (p) => { const s = scene(d.id); s.chapter = v; p.scenes = [...p.scenes.filter((x) => x !== s), s]; }); });
act('scene-move', (d) => moveScene(d.id, Number(d.by)));
act('delete-scene', async ({ id }) => {
  const s = scene(id);
  if (!(await ask({ title: tr`„${s.title}“ löschen?`, text: s.words ? tr`Die Szene hat ${plural(s.words, tr('Wort'), tr('Wörter'))}. Auch dieser Text ist dann hier weg. In einem Google Doc bliebe er stehen.` : tr('Du kannst das Löschen rückgängig machen.'), yes: tr('Löschen'), danger: true }))) return;
  ui.sel = null;
  commit('Szene löschen', (p) => removeScene(p, id));
  toast(tr('Die Szene ist gelöscht.'));
});

/** Moves a scene one step in reading order, across chapter borders if needed. */
export function moveScene(id, by) {
  const { chapters, inChapter } = S();
  const s = scene(id);
  const list = inChapter.get(s.chapter), i = list.indexOf(s), swap = list[i + by];
  commit('Szene verschieben', (p) => {
    if (swap) { const a = p.scenes.indexOf(s), b = p.scenes.indexOf(swap); [p.scenes[a], p.scenes[b]] = [p.scenes[b], p.scenes[a]]; return; }
    const next = chapters[chapters.findIndex((c) => c.id === s.chapter) + by];
    if (!next) return;
    s.chapter = next.id;
    p.scenes = p.scenes.filter((x) => x !== s);
    const others = p.scenes.filter((x) => x.chapter === next.id);
    const at = by > 0 ? p.scenes.indexOf(others[0]) : p.scenes.indexOf(others.at(-1)) + 1;
    p.scenes.splice(others.length ? at : p.scenes.length, 0, s);
  });
}

export { faces, ofType };
