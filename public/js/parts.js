// Snippets that several views share: pictures, chips, form controls.

import { calendar, fmtDate, html, initials, makeDate, monthFirst, MONTHS, parseDate, raw, short, validDate } from './lib.js';
import { picture, pictureInner } from './art.js';
import { ICONS, icon } from './icons.js';
import { RELATIONS, STATUS, TYPES } from './schema.js';
import { db } from './store.js';
import { goesBy } from './library.js';
import { S, firstName, name, ofType } from './story.js';
import { swatch } from './threads.js';

const iconOf = (e) => ICONS[e.icon] || ICONS[TYPES[e.type].icon];

/** Picture of an entity as an <svg> element for HTML contexts. */
export const face = (e, cls = '') => (e ? picture(e, iconOf(e), `face ${e.type} ${cls}`) : raw(`<span class="face none ${cls}"></span>`));
/** Picture for use inside a larger SVG drawing, in a 100 x 100 box. */
export const faceInner = (e) => pictureInner(e, iconOf(e));

export const stitchOf = (type, w) => raw(swatch(type, w));

export const who = (id, { full = false, cls = '' } = {}) => {
  const e = S().byId.get(id);
  return html`<button type="button" class="who ${cls}" data-act="select" data-kind="entity" data-id="${id}">${face(e, 'xs')}<span>${full ? e?.name : firstName(e)}</span></button>`;
};

export const faces = (ids, max = 6) => {
  const { byId } = S();
  const list = ids.map((id) => byId.get(id)).filter(Boolean);
  return html`<span class="faces" title="${list.map((e) => e.name).join(', ')}">${list.slice(0, max).map((e) => face(e, 'xs'))}${list.length > max ? html`<i>+${list.length - max}</i>` : ''}</span>`;
};

export const statusDot = (s) => html`<span class="st st-${s.status}" title="${STATUS[s.status].name}"></span>`;

export const sceneNo = (s) => S().label.get(s.id);

/* ---------------------------------------------------------- form controls */

export const field = (label, control, hint = '') => html`<label class="field"><span>${label}</span>${control}${hint ? html`<small>${hint}</small>` : ''}</label>`;

export const text = (bind, value, { placeholder = '', cls = '', as = '', type = 'text', live = false, label = '' } = {}) =>
  html`<input type="${type}" class="${cls}" data-bind="${bind}" value="${value ?? ''}" placeholder="${placeholder}" ${label ? html`aria-label="${label}"` : ''} ${as ? html`data-as="${as}"` : ''} ${live ? 'data-live' : ''} autocomplete="off">`;

/**
 * Field for a day in the story. Our calendar uses the browser's date field, an
 * invented one gets day, month and year. attrs are put on the element that
 * carries the value.
 */
export function dateInput(value, attrs = {}) {
  const day = String(value || '').split('T')[0], p = parseDate(day), cal = calendar();
  const list = html`${Object.entries(attrs).map(([k, v]) => (v === true ? raw(` ${k}`) : v === false ? '' : html` ${raw(k)}="${v}"`))}`;
  if (!cal && (!p || (p.y > 0 && p.y < 10000))) return html`<input type="date"${list} value="${day}">`;
  const key = Object.values(attrs).join('.');
  const of = [html`<input class="sd" id="sd.${key}" inputmode="numeric" value="${p?.d ?? ''}" placeholder="Tag" aria-label="Tag" data-edit>`, html`<select class="sm" id="sm.${key}" aria-label="Monat" data-edit><option value="">Monat</option>${(cal ? cal.months.map((m) => m.name) : MONTHS).map((m, i) => html`<option value="${i + 1}" ${p?.m === i + 1 ? 'selected' : ''}>${m}</option>`)}</select>`];
  return html`<span class="sdate ${monthFirst() ? 'mf' : ''}">${monthFirst() ? of.reverse() : of}<input class="sy" id="sy.${key}" inputmode="numeric" value="${p?.y ?? ''}" placeholder="Jahr" aria-label="Jahr" data-edit><input type="hidden"${list} value="${day}"></span>`;
}
document.addEventListener('change', (ev) => {
  const box = ev.target.closest?.('.sdate');
  if (!box || ev.target.type === 'hidden') return;
  const [d, m, y] = ['.sd', '.sm', '.sy'].map((c) => box.querySelector(c).value.trim()), out = box.querySelector('[type=hidden]');
  const v = d && m && y ? makeDate(Number(y), Number(m), Number(d)) : '';
  const wrong = d && m && y ? !validDate(v) : false;
  box.classList.toggle('wrong', wrong);
  if (wrong || (!v && (d || m || y))) return;
  out.value = v;
  out.dispatchEvent(new Event('change', { bubbles: true }));
});

export const avatar = (p, cls = '') => html`<span class="avatar ${cls}" style="--c:${p.color || 'var(--soft)'}" title="${p.name}">${initials(p.name)}</span>`;

export const area = (bind, value, { placeholder = '', cls = '', label = '' } = {}) =>
  html`<textarea rows="1" class="${cls}" data-bind="${bind}" placeholder="${placeholder}" ${label ? html`aria-label="${label}"` : ''}>${value ?? ''}</textarea>`;

export const options = (map, value, first) => html`${first === undefined ? '' : html`<option value="">${first}</option>`}${Object.entries(map).map(([k, v]) => html`<option value="${k}" ${k === value ? 'selected' : ''}>${v}</option>`)}`;

export const pick = (bind, map, value, first, label = '') => html`<select data-bind="${bind}" ${label ? html`aria-label="${label}"` : ''}>${options(map, value, first)}</select>`;

export const entityMap = (type) => Object.fromEntries(ofType(type).map((e) => [e.id, e.name]));

const MANY = 80;
/**
 * <option> list of all scenes, grouped by chapter. In a long book it holds
 * only the chosen scene until somebody turns to the field, because a view can
 * have a hundred such lists.
 */
export function sceneOptions(value, first, full = false) {
  const { all, chapters, inChapter, chapterNo } = S(), none = first === undefined ? '' : html`<option value="">${first}</option>`;
  if (!full && all.length > MANY) { const s = all.find((x) => x.id === value); return html`${none}<option value="${s?.id || ''}" data-more ${s ? 'selected' : 'hidden'}>${s ? `${sceneNo(s)}. ${s.title}` : ''}</option>`; }
  return html`${none}${chapters.map((c) => (inChapter.get(c.id).length ? html`<optgroup label="Kapitel ${chapterNo.get(c.id)}: ${c.title}">${inChapter.get(c.id).map((s) => html`<option value="${s.id}" ${s.id === value ? 'selected' : ''}>${sceneNo(s)}. ${s.title}</option>`)}</optgroup>` : ''))}`;
}

for (const type of ['pointerdown', 'focusin']) document.addEventListener(type, ({ target: el }) => {
  if (el.tagName !== 'SELECT' || !el.querySelector('[data-more]')) return;
  const { value } = el, first = el.options[0].dataset.more === undefined ? el.options[0].text : undefined;
  el.innerHTML = String(sceneOptions(value, first, true));
}, true);

export const typeChips = (action, value, extra = {}) => html`<div class="types" role="group" aria-label="Art der Verbindung">${Object.entries(RELATIONS).map(([k, r]) => html`<button type="button" data-act="${action}" data-type="${k}" ${Object.entries(extra).map(([a, b]) => html`data-${raw(a)}="${b}" `)} aria-pressed="${String(k === value)}">${stitchOf(k, 40)}<span>${r.name}</span></button>`)}</div>`;

export const sceneCard = (s, { extra = '' } = {}) => html`<button type="button" class="scard" data-act="select" data-kind="scene" data-id="${s.id}" style="--t:${db.p.threads.find((t) => t.id === s.threads[0])?.color || 'var(--soft)'}"><b>${sceneNo(s)}. ${s.title}</b><span>${short(s.summary, 90)}</span>${extra}</button>`;

export const placeAndTime = (s) => [s.place ? name(s.place) : '', fmtDate(s.when)].filter(Boolean).join(', ');
export { icon };

/** Where a copied entry comes from. */
export function fromLine(e) {
  const p = e.from && (db.list.find((x) => x.id === e.from.project) || db.list.find((x) => goesBy(x, e.from.project)));
  return p ? html`<button type="button" class="link fromline" data-act="project-entry" data-project="${p.id}" data-id="${e.from.id}">${icon('book-copy')}Auch in „${p.title}“</button>` : '';
}
