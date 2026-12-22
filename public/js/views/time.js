// Timeline: how the story is told above, how it happened below.

import { $, ageAt, clockText, dateValue, esc, fmtDate, gapText, html, plural, raw, tr, uid } from '../lib.js';
import { act, openDialog, redraw, toast } from '../shell.js';
import { icon } from '../icons.js';
import { commit, db, emit, ui } from '../store.js';
import { S, firstName, name, ofType } from '../story.js';
import { dateInput, entityMap, face, options, sceneNo } from '../parts.js';

let root;
let life = false;

function moments() {
  const { shown } = S();
  const list = shown.filter((s) => dateValue(s.when) !== null).map((s) => ({ kind: 'scene', id: s.id, s, when: s.when, title: s.title, place: s.place, cast: s.cast }));
  for (const e of db.p.events) if (dateValue(e.when) !== null) list.push({ kind: 'event', id: e.id, when: e.when, title: e.title, place: e.place, cast: e.cast || [] });
  if (life) for (const c of ofType('character')) { if (c.born) list.push({ kind: 'life', id: c.id, when: c.born, title: tr`${c.name} wird geboren`, cast: [c.id] }); if (c.died) list.push({ kind: 'life', id: c.id, when: c.died, title: tr`${c.name} stirbt`, cast: [c.id] }); }
  return list.sort((a, b) => dateValue(a.when) - dateValue(b.when));
}

function rails(list) {
  const { shown } = S();
  const wide = 60 * 24 * 60;
  const slots = [];
  let units = 0;
  list.forEach((m, i) => { if (i && dateValue(m.when) - dateValue(list[i - 1].when) > wide) units += 1.1; slots.push(units + 0.5); units += 1; });
  const W = Math.max(root.clientWidth - (root.clientWidth < 700 ? 32 : 48), units * 32, shown.length * 32, 320), H = 262, top = 44, low = 190;
  const x = (i, len) => ((i + 0.5) / len) * W;
  const told = new Map(shown.map((s, i) => [s.id, x(i, shown.length)]));
  const out = [`<path class="rail" d="M0 ${top}H${W}M0 ${low}H${W}"/>`];
  list.forEach((m, i) => {
    const at = (k) => (slots[k] / units) * W;
    const px = at(i);
    if (i) { const gap = dateValue(m.when) - dateValue(list[i - 1].when); if (gap > wide) { const mid = (px + at(i - 1)) / 2; out.push(`<path class="gap" d="M${mid - 5} ${low + 8}L${mid + 1} ${low - 8}M${mid} ${low + 8}L${mid + 6} ${low - 8}"/><text class="gaptext" x="${mid}" y="${low + 34}" text-anchor="middle">${esc(gapText(gap))}</text>`); } }
    if (m.kind === 'scene') {
      const tx = told.get(m.id), color = db.p.threads.find((t) => t.id === m.s.threads[0])?.color || 'var(--soft)';
      const on = ui.sel?.id === m.id;
      out.push(`<g class="hop ${m.s.flashback ? 'flash' : ''} ${on ? 'sel' : ''}" style="--c:${esc(color)}" data-act="select" data-kind="scene" data-id="${esc(m.id)}"><title>${esc(m.title)}</title><path d="M${tx} ${top + 13}C${tx} ${top + 80} ${px} ${low - 80} ${px} ${low - 13}"/><circle cx="${tx}" cy="${top}" r="13"/><text x="${tx}" y="${top + 5}" text-anchor="middle">${sceneNo(m.s)}</text><circle cx="${px}" cy="${low}" r="13"/><text x="${px}" y="${low + 5}" text-anchor="middle">${sceneNo(m.s)}</text></g>`);
    } else out.push(`<g class="moment"><title>${esc(`${fmtDate(m.when)}: ${m.title}`)}</title><rect x="${px - 6}" y="${low - 6}" width="12" height="12" rx="2" transform="rotate(45 ${px} ${low})"/></g>`);
  });
  for (const s of shown) if (dateValue(s.when) === null) out.push(`<g class="hop nodate"><title>${esc(tr`${s.title}: noch ohne Datum`)}</title><circle cx="${told.get(s.id)}" cy="${top}" r="13"/><text x="${told.get(s.id)}" y="${top + 5}" text-anchor="middle">${sceneNo(s)}</text></g>`);
  return html`<div class="rails"><div class="scroll" data-scroll="rails" tabindex="0" role="group" aria-label="Erzählreihenfolge und zeitliche Reihenfolge">${raw(`<svg width="${W}" height="${H}"><text class="railname" x="0" y="16">${tr('So wird erzählt')}</text>${out.join('')}<text class="railname" x="0" y="${H - 8}">${tr('So ist es geschehen')}</text></svg>`)}</div></div>`;
}

function draw() {
  const list = moments();
  const { byId } = S();
  let day = '';
  redraw(root.firstElementChild, list.length ? html`${rails(list)}<div class="chrono"><table><thead><tr><th>Wann</th><th>Was</th><th>Wo</th><th>Wer, und wie alt</th></tr></thead><tbody>${list.map((m, i) => {
    const d = fmtDate(m.when, { time: false }), t = m.when.split('T')[1]?.split(':').map(Number);
    const gap = i ? dateValue(m.when) - dateValue(list[i - 1].when) : 0;
    const first = d !== day;
    day = d;
    return html`${gap > 60 * 24 * 60 ? html`<tr class="jump"><td></td><td colspan="3">${gapText(gap)} später</td></tr>` : ''}<tr class="${m.kind} ${ui.sel?.id === m.id ? 'sel' : ''}"><td>${first ? html`<b>${d}</b>` : ''}${t ? html`<span>${clockText(...t)}</span>` : ''}</td>
      <td>${m.kind === 'scene' ? html`<button type="button" class="link strong" data-act="select" data-kind="scene" data-id="${m.id}"><span class="nr">${sceneNo(m.s)}</span>${m.title}</button>${m.s.flashback ? html`<span class="tag">Rückblende</span>` : ''}` : m.kind === 'event' ? html`<button type="button" class="link" data-act="event" data-id="${m.id}">${m.title}</button>` : m.title}</td>
      <td>${m.place ? html`<button type="button" class="link" data-act="select" data-kind="entity" data-id="${m.place}">${name(m.place)}</button>` : ''}</td>
      <td class="ages">${m.cast.map((c) => { const e = byId.get(c), a = e && ageAt(e.born, m.when); return e ? html`<button type="button" data-act="select" data-kind="entity" data-id="${c}" title="${e.name}">${face(e, 'xs')}<span>${firstName(e)}${a !== null && a >= 0 ? ` ${a}` : ''}</span></button>` : ''; })}</td></tr>`;
  })}</tbody></table></div>` : html`<div class="empty"><h2>Noch keine Daten</h2><p>Gib Szenen ein Datum oder lege Ereignisse aus der Vorgeschichte an. Die App ordnet beides und rechnet das Alter deiner Figuren aus.</p><button type="button" class="btn main" data-act="event">Ereignis anlegen</button></div>`);
}

act('time-life', () => { life = !life; emit({}); });
act('event', ({ id }) => {
  const e = db.p.events.find((x) => x.id === id) || { title: '', when: '', place: '', cast: [] };
  const [d, t] = e.when.split('T');
  const { el, close } = openDialog(id ? tr('Ereignis bearbeiten') : tr('Ereignis anlegen'), html`<form id="ev-form"><label class="field"><span>Was geschieht?</span><input name="title" value="${e.title}" required autofocus autocomplete="off"></label><div class="two"><label class="field"><span>Datum</span>${dateInput(d, { name: 'd' })}</label><label class="field"><span>Uhrzeit</span><input type="time" name="t" value="${t || ''}"></label></div><label class="field"><span>Ort</span><select name="place">${options(entityMap('place'), e.place, tr('Kein Ort'))}</select></label><fieldset class="castpick"><legend>Wer ist beteiligt?</legend>${ofType('character').map((c) => html`<label><input type="checkbox" name="cast" value="${c.id}" ${e.cast.includes(c.id) ? 'checked' : ''}>${face(c, 'xs')}<span>${firstName(c)}</span></label>`)}</fieldset></form>`,
    { foot: html`${id ? html`<button type="button" class="btn quiet danger" id="ev-del">Löschen</button>` : ''}<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="submit" form="ev-form" class="btn main">${id ? tr('Speichern') : tr('Ereignis anlegen')}</button>` });
  $('#ev-del', el)?.addEventListener('click', () => { commit('Ereignis löschen', (p) => { p.events = p.events.filter((x) => x.id !== id); }, { quiet: true }); close(); emit({}); });
  $('#ev-form', el).addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    if (!f.get('d')) { toast(tr('Wähle noch ein Datum.')); return; }
    const v = { title: f.get('title').trim(), when: f.get('d') + (f.get('t') ? 'T' + f.get('t') : ''), place: f.get('place'), cast: f.getAll('cast') };
    commit('Ereignis speichern', (p) => { const x = p.events.find((y) => y.id === id); if (x) Object.assign(x, v); else p.events.push({ id: uid('e'), ...v }); }, { quiet: true });
    close();
    emit({});
  });
});

export default {
  title: tr('Zeitachse'), books: true,
  tools: () => html`<button type="button" class="chip" data-act="time-life" aria-pressed="${String(life)}">Geburt und Tod</button><button type="button" class="chip" data-act="event">${icon('plus')}Ereignis</button>`,
  render(el) { root = el; el.innerHTML = '<div class="timeline"></div>'; draw(); this.sizer = new ResizeObserver(() => draw()); this.sizer.observe(el); },
  update: draw,
  destroy() { this.sizer?.disconnect(); },
};
export { plural };
