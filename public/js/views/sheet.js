// Full page for one entity: every field, its own small network, its history.

import { $, esc, fmtDate, html, low, plural, raw, tr } from '../lib.js';
import { act, redraw } from '../shell.js';
import { icon } from '../icons.js';
import { FIELDS, INTERVIEW, RELATIONS, ROLES, THREAD_COLORS, TYPES } from '../schema.js';
import { commit, db, entity, expert, ui } from '../store.js';
import { S, ageText, firstName, name, ofType, other, relationAt, relationText, relationsOf, scenesOf } from '../story.js';
import { area, dateInput, entityMap, face, faceInner, field, pick, sceneNo, sceneOptions, stitchOf, text, who, fromLine } from '../parts.js';
import { more } from '../inspector.js';
import { aiButton } from '../ai.js';
import { commentBox } from '../comments.js';
import { curve, stitch } from '../threads.js';

let root;

function egoNet(e) {
  const list = new Map();
  for (const r of relationsOf(e.id)) { const o = entity(other(r, e.id)); if (o) list.set(o.id, [...(list.get(o.id) || []), { r, s: relationAt(r, 1e9) || r }]); }
  const around = [...list].slice(0, 14);
  if (!around.length) return '';
  const R = 124, C = 158;
  const spot = (i) => { const a = -Math.PI / 2 + (i / around.length) * Math.PI * 2, d = around.length > 8 && i % 2 ? R - 32 : R; return { x: C + Math.cos(a) * d, y: C + Math.sin(a) * d }; };
  return raw(`<svg class="ego" viewBox="0 0 316 330" role="img" aria-label="${tr('Verbindungen')}"><defs><clipPath id="ego-r"><circle cx="50" cy="50" r="50"/></clipPath><clipPath id="ego-s"><rect width="100" height="100" rx="18"/></clipPath></defs>${around.map(([, rs], i) => rs.map(({ r, s }, k) => `<g class="edge" style="--c:${RELATIONS[s.type].color}" data-act="select" data-kind="relation" data-id="${r.id}">${stitch(curve({ x: C, y: C }, spot(i), 41, 25, (k - (rs.length - 1) / 2) * 24), s.type, s.strength, { scale: 0.75 })}</g>`).join('')).join('')}
    <g transform="translate(${C - 36} ${C - 36}) scale(.72)"><g clip-path="url(#ego-${e.type === 'character' ? 'r' : 's'})">${faceInner(e)}</g></g>
    ${around.map(([id], i) => { const o = entity(id), p = spot(i); return `<g class="egonode" data-act="select" data-kind="entity" data-id="${id}" transform="translate(${p.x} ${p.y})"><g transform="translate(-20 -20) scale(.4)"><g clip-path="url(#ego-${o.type === 'character' ? 'r' : 's'})">${faceInner(o)}</g></g><title>${esc(o.name)}</title>${o.type === 'character' ? `<text y="35" text-anchor="middle">${esc(firstName(o))}</text>` : ''}</g>`; }).join('')}</svg>`);
}

const control = (e, f) => {
  const bind = `entity:${e.id}:${f.key}`, v = e[f.key];
  if (f.kind === 'area') return area(bind, v, { placeholder: f.hint || '' });
  if (f.kind === 'select') return pick(bind, f.options, v, tr('Noch offen'));
  if (f.kind === 'date') return dateInput(v, { 'data-bind': bind });
  if (f.kind === 'place') { const m = entityMap('place'); delete m[e.id]; return pick(bind, m, v, tr('Nirgends eingeordnet')); }
  return text(bind, v, { placeholder: f.hint || '' });
};

function draw() {
  const id = ui.param, e = entity(id);
  if (!e) { redraw(root.firstElementChild, html`<div class="empty"><h2>Diesen Eintrag gibt es nicht mehr</h2><p>Vielleicht wurde er gelöscht. Mit Rückgängig holst du ihn zurück.</p><a class="btn main" href="#figuren">Zu den Figuren</a></div>`); return; }
  const { no } = S();
  const person = e.type === 'character';
  const mine = scenesOf(id);
  const inGroups = ofType('group').filter((g) => (g.members || []).includes(id));
  const kids = e.type === 'place' ? ofType('place').filter((p) => p.parent === id) : [];
  const arc = (e.arc || []).map((x, i) => ({ ...x, i })).sort((a, b) => (no.get(a.scene) ?? 0) - (no.get(b.scene) ?? 0));
  const answered = Object.keys(e.interview || {}).filter((k) => e.interview[k]);
  const custom = e.custom || [];
  // Simple mode keeps to the essentials. Things, groups and lore only exist in expert mode
  const all = expert() || !['character', 'place', 'note'].includes(e.type);
  const groups = FIELDS[e.type].map((g) => ({ ...g, fields: g.fields.filter((f) => all || f.simple) })).filter((g) => g.fields.length);
  const unseen = all ? 0 : FIELDS[e.type].flatMap((g) => g.fields).filter((f) => !f.simple && e[f.key]).length + [e.aliases, e.tags, e.arc, custom].filter((x) => x?.length).length + (answered.length ? 1 : 0);
  redraw(root.firstElementChild, html`<div class="sside"><button type="button" class="bigpic" data-act="picture" data-id="${id}" aria-label="Bild ändern">${face(e, 'xxl')}<span>${icon('pencil')}</span></button>
      ${!all ? '' : html`${field(tr('Auch bekannt als'), text(`entity:${id}:aliases`, (e.aliases || []).join(', '), { as: 'list', placeholder: tr('Spitznamen, durch Komma getrennt') }))}
      ${field(tr('Schlagwörter'), text(`entity:${id}:tags`, (e.tags || []).join(', '), { as: 'list', placeholder: tr('durch Komma getrennt') }))}`}
      <div class="field"><span>Farbe</span><div class="dots">${THREAD_COLORS.map((c) => html`<button type="button" style="background:${c}" data-act="entity-color" data-id="${id}" data-color="${c}" aria-label="Farbe wählen" aria-pressed="${String(e.color === c)}"></button>`)}</div></div>
      ${['character', 'place', 'item'].includes(e.type) ? html`<section><h3>Verbindungen</h3>${egoNet(e) || html`<p class="soft">Noch kein Faden.</p>`}<button type="button" class="btn quiet wide" data-act="new-relation" data-from="${id}">${icon('plus')}Faden knüpfen</button></section>` : ''}
      ${person ? aiButton('talk', { id }, tr('Mit der Figur sprechen')) : ''}${['character', 'place', 'group', 'item', 'lore'].includes(e.type) ? aiButton('fill', { id }, tr('Leere Felder vorschlagen')) : ''}
      ${inGroups.length ? html`<section><h3>Gehört zu</h3><div class="whos">${inGroups.map((g) => who(g.id))}</div></section>` : ''}
      ${kids.length ? html`<section><h3>Orte darin</h3><div class="whos">${kids.map((k) => who(k.id))}</div></section>` : ''}
    </div>
    <div class="smain"><header><input class="title" data-bind="entity:${id}:name" value="${e.name}" aria-label="Name" autocomplete="off"><button type="button" class="ib" data-act="delete-entity" data-id="${id}" aria-label="${low(TYPES[e.type].one)} löschen">${icon('trash-2')}</button></header>
      <p class="soft">${person ? [ROLES[e.role]?.name, e.job, e.born && !e.died && mine.length ? tr`${ageText(e, mine.filter((s) => !s.flashback).at(-1)?.when)} am Ende der Geschichte` : ''].filter((x) => x && !x.startsWith(' ')).join(', ') : TYPES[e.type].one}</p>${fromLine(e)}
      ${area(`entity:${id}:summary`, e.summary, { placeholder: tr('In einem Satz'), cls: 'lead' })}
      ${e.type === 'group' ? html`<section class="fset"><h2>Mitglieder</h2><div class="whos">${(e.members || []).map((m) => html`<span class="chipx">${who(m, { full: true })}<button type="button" data-act="member-drop" data-id="${id}" data-x="${m}" aria-label="${name(m)} entfernen">${icon('x')}</button></span>`)}<select class="adder" data-change="member-add" data-edit data-id="${id}"><option value="">Mitglied hinzufügen</option>${ofType('character').filter((c) => !(e.members || []).includes(c.id)).map((c) => html`<option value="${c.id}">${c.name}</option>`)}</select></div></section>` : ''}
      ${all && person && ofType('group').length ? html`<div class="chips groups">${ofType('group').map((g) => html`<button type="button" class="chip thread" style="--t:${g.color}" data-act="toggle-member" data-id="${g.id}" data-x="${id}" aria-pressed="${String((g.members || []).includes(id))}">${g.name}</button>`)}</div>` : ''}
      ${groups.map((g) => html`<section class="fset"><h2>${g.title}</h2><div class="fgrid">${g.fields.map((f) => html`<div class="${f.kind === 'area' ? 'full' : ''}">${field(f.label, control(e, f))}</div>`)}</div></section>`)}
      ${all && person ? html`<section class="fset"><h2>Entwicklung</h2><ol class="devs">${arc.map((x) => html`<li><select data-bind="entity:${id}:arc.${x.i}.scene" aria-label="Ab Szene">${sceneOptions(x.scene)}</select>${area(`entity:${id}:arc.${x.i}.text`, x.text, { placeholder: tr('Was hat sich verändert?') })}<button type="button" class="ib sm" data-act="arc-drop" data-id="${id}" data-i="${x.i}" aria-label="Schritt entfernen">${icon('x')}</button></li>`)}</ol><button type="button" class="btn quiet" data-act="arc-add" data-id="${id}">${icon('plus')}Schritt hinzufügen</button></section>` : ''}
      ${all ? html`<section class="fset"><h2>Eigene Felder</h2><div class="custom">${custom.map((c, i) => html`<div>${text(`entity:${id}:custom.${i}.label`, c.label, { placeholder: tr('Bezeichnung'), cls: 'strong' })}${area(`entity:${id}:custom.${i}.value`, c.value, { placeholder: tr('Inhalt') })}<button type="button" class="ib sm" data-act="custom-drop" data-id="${id}" data-i="${i}" aria-label="Feld entfernen">${icon('x')}</button></div>`)}</div><button type="button" class="btn quiet" data-act="custom-add" data-id="${id}">${icon('plus')}Feld hinzufügen</button></section>` : ''}
      ${mine.length ? html`<section class="fset"><h2>${plural(mine.length, tr('Szene'), tr('Szenen'))}</h2><ol class="inscenes">${mine.map((s) => html`<li><button type="button" data-act="select" data-kind="scene" data-id="${s.id}"><span class="nr">${sceneNo(s)}</span><span><b>${s.title}</b><small>${[person ? s.place && name(s.place) : '', fmtDate(s.when, { time: false })].filter(Boolean).join(', ')}</small></span>${s.pov === id ? html`<i class="tag">Perspektive</i>` : ''}</button></li>`)}</ol></section>` : ''}
      ${all && person ? html`<section class="fset interview"><h2>Interview</h2><p class="soft">Antworte in der Stimme der Figur. ${answered.length ? tr`${answered.length} von ${INTERVIEW.length} beantwortet.` : ''}</p>${INTERVIEW.map((q, i) => html`<label class="field"><span>${q}</span>${area(`entity:${id}:interview.${i}`, e.interview?.[i])}</label>`)}</section>` : ''}
      ${more(unseen, tr('weitere Angabe'), tr('weitere Angaben'))}${commentBox('entity:' + id)}
    </div>`);
  $('.lead', root)?.dispatchEvent(new Event('input'));
}

act('entity-color', (d) => commit('Farbe ändern', () => { entity(d.id).color = d.color; }));
act('arc-add', ({ id }) => commit('Entwicklung ergänzen', () => { const e = entity(id); (e.arc ||= []).push({ scene: scenesOf(id).at(-1)?.id || S().shown.at(-1)?.id || '', text: '' }); }));
act('arc-drop', ({ id, i }) => commit('Schritt entfernen', () => entity(id).arc.splice(Number(i), 1)));
act('custom-add', ({ id }) => commit('Feld hinzufügen', () => { (entity(id).custom ||= []).push({ label: '', value: '' }); }));
act('custom-drop', ({ id, i }) => commit('Feld entfernen', () => entity(id).custom.splice(Number(i), 1)));
act('member-add', (d, el) => { const v = el.value; if (v) commit('Mitglied hinzufügen', () => { (entity(d.id).members ||= []).push(v); }); });
act('member-drop', (d) => commit('Mitglied entfernen', () => { const g = entity(d.id); g.members = g.members.filter((m) => m !== d.x); }));
act('toggle-member', (d) => commit('Gruppe ändern', () => { const g = entity(d.id); g.members = (g.members || []).includes(d.x) ? g.members.filter((m) => m !== d.x) : [...(g.members || []), d.x]; }));

export default {
  title: () => TYPES[entity(ui.param)?.type]?.one || tr('Eintrag'),
  back: () => { const t = entity(ui.param)?.type; return t === 'character' ? ['figuren', tr('Alle Figuren')] : t === 'place' ? ['orte', tr('Alle Orte')] : expert() ? ['lexikon', tr('Lexikon')] : ['notizen', tr('Alle Notizen')]; },
  tools: () => '',
  render(el) { root = el; el.innerHTML = '<div class="sheetpage"></div>'; draw(); },
  update: draw,
};
export { db, stitchOf, relationText };
