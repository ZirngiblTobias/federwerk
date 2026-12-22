// The story clock: a slider over all scenes. Views that depend on the state of
// the story (network, map, family tree) follow it.

import { $, html, tr } from './lib.js';
import { icon } from './icons.js';
import { act, redraw } from './shell.js';
import { emit, saveView, ui, db } from './store.js';
import { S, clockIndex, clockScene, sceneLine } from './story.js';
import { RELATIONS } from './schema.js';

let timer = 0;
const base = () => { const { shown, no } = S(); return shown.length ? no.get(shown[0].id) - 1 : 0; };

export function setClock(position) {
  const { shown } = S();
  ui.clock = position <= 0 ? 'start' : shown[Math.min(position, shown.length) - 1]?.id || 'end';
  saveView();
  emit({ clock: true });
}

export const stopClock = () => { clearInterval(timer); timer = 0; };

act('clock-play', () => {
  if (timer) { stopClock(); emit({ clock: true }); return; }
  const n = S().shown.length;
  if (clockIndex() - base() >= n) setClock(0);
  timer = setInterval(() => { const i = clockIndex() - base(); if (i >= n) { stopClock(); emit({ clock: true }); } else setClock(i + 1); }, 1500);
  emit({ clock: true });
});
act('clock-step', (d) => { stopClock(); setClock(clockIndex() - base() + Number(d.by)); });

document.addEventListener('input', (e) => { if (e.target.id === 'clock-range') { stopClock(); setClock(Number(e.target.value)); } });

const now = (s) => html`<b>${s ? tr`Szene ${S().label.get(s.id)}: ${s.title}` : tr('Vor der Geschichte')}</b><span>${s ? sceneLine(s) || tr('ohne Ort und Zeit') : tr('Was schon vorher feststeht')}</span>`;

export function renderClock(box) {
  const { shown, shownChapters, inChapter, chapterNo, label, no } = S();
  const n = shown.length;
  box.hidden = !n;
  if (!n) return;
  const i = clockIndex() - base();
  const s = i > 0 ? clockScene() : null;
  const spoken = s ? tr`Nach Szene ${label.get(s.id)}, ${s.title}` : tr('Vor der Geschichte');
  const key = `${db.p.id}:${db.rev}:${ui.book}:${!!timer}`;

  // Same scenes as before: only move the thread, so a slider being dragged survives
  if (box.dataset.key === key && $('#clock-range', box)) {
    const r = $('#clock-range', box), b = $('.now', box), [back, next] = box.querySelectorAll('.steps button');
    if (Number(r.value) !== i) r.value = i;
    r.style.setProperty('--v', `${(i / n) * 100}%`);
    r.setAttribute('aria-valuetext', spoken);
    b.innerHTML = String(now(s));
    b.dataset.act = s ? 'select' : 'clock-play';
    b.dataset.id = s?.id || '';
    back.disabled = i <= 0;
    next.disabled = i >= n;
    return;
  }
  box.dataset.key = key;
  const left = (k) => `calc(${(k / n).toFixed(4)} * (100% - 22px) + 11px)`;
  let k = 0;
  const marks = shownChapters.map((c) => { const len = inChapter.get(c.id).length; const from = k; k += len; return len ? { c, mid: from + (len + 1) / 2, end: k } : null; }).filter(Boolean);
  const changes = new Map();
  for (const r of db.p.relations) for (const x of [...(r.since ? [{ scene: r.since, type: r.type }] : []), ...(r.phases || [])]) if (no.has(x.scene)) { const p = no.get(x.scene) - base(); if (p > 0 && p <= n) changes.set(p, [...(changes.get(p) || []), x.type]); }
  redraw(box, html`
    <button type="button" class="play" data-act="clock-play" aria-label="${timer ? tr('Anhalten') : tr('Geschichte abspielen')}">${icon(timer ? 'pause' : 'play')}</button>
    <div class="track">
      <div class="knots" aria-hidden="true">${[...changes].map(([p, list]) => html`<span style="left:${left(p)}">${list.slice(0, 3).map((t) => html`<i style="background:${RELATIONS[t].color}"></i>`)}</span>`)}</div>
      <input type="range" id="clock-range" min="0" max="${n}" value="${i}" style="--v:${(i / n) * 100}%" aria-label="Stand der Geschichte" aria-valuetext="${spoken}">
      <div class="chapters" aria-hidden="true">${marks.map((m) => html`<span style="left:${left(m.mid)}">${chapterNo.get(m.c.id)}</span>${m.end < n ? html`<i style="left:${left(m.end + 0.5)}"></i>` : ''}`)}</div>
    </div>
    <button type="button" class="now" data-act="${s ? 'select' : 'clock-play'}" data-kind="scene" data-id="${s?.id || ''}">${now(s)}</button>
    <div class="steps"><button type="button" class="ib" data-act="clock-step" data-by="-1" aria-label="Eine Szene zurück" ${i <= 0 ? 'disabled' : ''}>${icon('chevron-left')}</button><button type="button" class="ib" data-act="clock-step" data-by="1" aria-label="Eine Szene weiter" ${i >= n ? 'disabled' : ''}>${icon('chevron-right')}</button></div>`);
}
