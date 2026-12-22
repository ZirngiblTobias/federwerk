// Pinboard: a free canvas for notes, pictures and story entries.

import { $, esc, html, raw, short, tr, uid } from '../lib.js';
import { act, openDialog, toast } from '../shell.js';
import { icon } from '../icons.js';
import { TYPES } from '../schema.js';
import { commit, db, emit, entity } from '../store.js';
import { ofType } from '../story.js';
import { face } from '../parts.js';
import { curve, line } from '../threads.js';
import { stage } from '../stage.js';
import { loadImage } from '../dialogs.js';

let root, box, cam, drag = null, link = null, sel = '';
const PAPER = ['#F6CF8E', '#F2B8B5', '#BFE0DC', '#B9D3EE', '#D9C7EA', '#CFD8C0'];
const item = (id) => db.p.board.items.find((i) => i.id === id);

const body = (i) => {
  if (i.kind === 'entity') { const e = entity(i.ref); return e ? html`<div class="pent">${face(e, 'md')}<div><b>${e.name}</b><p>${short(e.summary, 80)}</p></div></div>` : html`<p>Gelöschter Eintrag</p>`; }
  if (i.kind === 'image') return html`<img src="${i.src}" alt="" draggable="false">`;
  return html`<textarea rows="2" data-bind="board:${i.id}:text" placeholder="Gedanke" aria-label="Zettel">${i.text}</textarea>`;
};

function draw() {
  if (!box) return;
  const { items } = db.p.board;
  $('.pins', box).innerHTML = items.map((i) => `<div class="pinned ${i.kind} ${sel === i.id ? 'sel' : ''}" data-item="${esc(i.id)}" style="left:${Number(i.x)}px;top:${Number(i.y)}px;width:${Number(i.w) || 220}px;${i.color ? `--paper:${esc(i.color)}` : ''}">${body(i)}<button type="button" class="needle" aria-label="${tr('Faden ziehen')}" title="${tr('Ziehen, um zu verbinden')}">${icon('plus')}</button>${sel === i.id ? String(html`<div class="ptools no-pan">${i.kind === 'note' ? PAPER.map((c) => html`<button type="button" class="pcol" style="background:${c}" data-act="board-color" data-id="${i.id}" data-color="${c}" aria-label="Farbe"></button>`) : ''}${i.kind === 'entity' ? html`<button type="button" class="ib sm" data-act="select" data-kind="entity" data-id="${i.ref}" aria-label="Eintrag öffnen">${icon('eye')}</button>` : ''}<button type="button" class="ib sm" data-act="board-delete" data-id="${i.id}" aria-label="Entfernen">${icon('trash-2')}</button></div>`) : ''}</div>`).join('');
  $('.nonodes', root).hidden = items.length > 0;
  threads();
}

const mid = (el) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 });
function threads() {
  const els = new Map([...box.querySelectorAll('[data-item]')].map((el) => [el.dataset.item, el]));
  $('.lines', box).innerHTML = db.p.board.links.map(([a, b], i) => { const p = els.get(a), q = els.get(b); if (!p || !q) return ''; const g = curve(mid(p), mid(q), 0, 0, 22); return `<g class="edge" data-act="board-cut" data-i="${i}"><title>${tr('Klicken, um den Faden zu lösen')}</title><path class="y" d="${line(g)}" stroke-width="3.400"/><path class="twist" d="${line(g)}" stroke-width="2.400"/><path class="hit" d="${line(g)}"/></g>`; }).join('') + (link ? `<path class="y" d="${line(curve(mid(els.get(link.from)), link.at, 0, 0, 14))}" stroke-width="3.400"/>` : '');
}

const centre = () => { const r = box.getBoundingClientRect(); const c = cam.world({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); return { x: Math.round(c.x - 110 + Math.random() * 40), y: Math.round(c.y - 60 + Math.random() * 40) }; };
const add = (v, at = centre()) => { const i = { id: uid('p'), ...at, ...v }; commit('An die Pinnwand heften', (p) => p.board.items.push(i), { quiet: true }); sel = i.id; draw(); return i; };
const note = (at) => { const i = add({ kind: 'note', w: 220, color: PAPER[db.p.board.items.length % PAPER.length], text: '' }, at); $(`[data-item="${i.id}"] textarea`, box)?.focus(); };

act('board-note', () => note());
act('board-entity', () => {
  const { el, close } = openDialog(tr('Eintrag anheften'), html`${['character', 'place', 'item', 'group', 'lore', 'note'].map((t) => (ofType(t).length ? html`<h3>${TYPES[t].many}</h3><div class="whos">${ofType(t).map((e) => html`<button type="button" class="who" data-ref="${e.id}">${face(e, 'xs')}<span>${e.name}</span></button>`)}</div>` : ''))}`, { cls: 'wide' });
  el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-ref]'); if (b) { close(); add({ kind: 'entity', ref: b.dataset.ref, w: 230 }); } });
});
act('board-image', async (d, el) => { try { const src = await loadImage(el.files[0], 700, 0.78); add({ kind: 'image', src, w: 260 }); } catch (err) { toast(err.message); } });
act('board-color', (d) => { commit('Farbe ändern', () => { item(d.id).color = d.color; }, { quiet: true }); draw(); });
act('board-delete', ({ id }) => { sel = ''; commit('Von der Pinnwand nehmen', (p) => { p.board.items = p.board.items.filter((i) => i.id !== id); p.board.links = p.board.links.filter((l) => !l.includes(id)); }, { quiet: true }); draw(); });
act('board-cut', ({ i }) => { commit('Faden lösen', (p) => p.board.links.splice(Number(i), 1), { quiet: true }); draw(); toast(tr('Faden gelöst.')); });
act('board-fit', () => fit());
act('board-zoom', (d) => cam.zoom(Number(d.by)));

function fit(animate = true) {
  const els = [...box.querySelectorAll('[data-item]')];
  if (!els.length) { cam.go({ x: 0, y: 0, k: 1 }, false); return; }
  const x = Math.min(...els.map((e) => e.offsetLeft)) - 30, y = Math.min(...els.map((e) => e.offsetTop)) - 30;
  cam.fit({ x, y, w: Math.max(...els.map((e) => e.offsetLeft + e.offsetWidth)) + 30 - x, h: Math.max(...els.map((e) => e.offsetTop + e.offsetHeight)) + 40 - y }, { animate, top: 1.1 });
}

export default {
  title: tr('Pinnwand'), flush: true,
  tools: () => html`<button type="button" class="chip" data-act="board-note">${icon('sticky-note')}Zettel</button><button type="button" class="chip" data-act="board-entity">${icon('user-round')}Eintrag</button><label class="chip file">${icon('image-plus')}Bild<input type="file" data-change="board-image" data-edit accept="image/png,image/jpeg,image/webp"></label>`,
  render(el) {
    root = el;
    el.innerHTML = String(html`<div class="canvas board"><div class="world"><svg class="lines" aria-hidden="true"></svg><div class="pins"></div></div>
      <div class="zoom no-pan"><button type="button" class="ib" data-act="board-fit" aria-label="Alles zeigen" title="Alles zeigen">${icon('maximize')}</button><button type="button" class="ib" data-act="board-zoom" data-by="0.8" aria-label="Verkleinern">${icon('minus')}</button><button type="button" class="ib" data-act="board-zoom" data-by="1.25" aria-label="Vergrößern">${icon('plus')}</button></div>
      <div class="nonodes empty" hidden><h2>Leere Pinnwand</h2><p>Doppelklicke auf eine freie Stelle, um einen Zettel anzuheften. Ziehe Fäden zwischen allem, was zusammengehört.</p><button type="button" class="btn main" data-act="board-note">Ersten Zettel anheften</button></div></div>`);
    box = $('.canvas', el);
    const world = $('.world', box);
    cam = stage(box, {
      min: 0.25, max: 2.2,
      apply: (v) => { world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`; box.style.backgroundSize = `${16 * v.k}px ${16 * v.k}px`; box.style.backgroundPosition = `${v.x}px ${v.y}px`; },
      skip: (ev) => !!ev.target.closest('.pinned,.nonodes,.edge'), onTap: () => { if (sel) { sel = ''; document.activeElement?.blur?.(); draw(); } },
    });
    box.addEventListener('pointerdown', (ev) => {
      const p = ev.target.closest('.pinned');
      if (!p || ev.button || ev.target.closest('.ptools')) return;
      const id = p.dataset.item, w = cam.world(ev);
      if (ev.target.closest('.needle')) { link = { from: id, at: w }; box.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
      if (document.activeElement === ev.target && ev.target.tagName === 'TEXTAREA') return;
      drag = { id, el: p, dx: item(id).x - w.x, dy: item(id).y - w.y, sx: ev.clientX, sy: ev.clientY, moved: false, field: ev.target.closest('textarea') };
      if (drag.field) ev.preventDefault();
      box.setPointerCapture(ev.pointerId);
    });
    box.addEventListener('pointermove', (ev) => {
      const w = cam.world(ev);
      if (link) { link.at = w; threads(); return; }
      if (!drag || (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < 5)) return;
      drag.moved = true;
      drag.to = { x: Math.round(w.x + drag.dx), y: Math.round(w.y + drag.dy) };
      drag.el.style.left = drag.to.x + 'px';
      drag.el.style.top = drag.to.y + 'px';
      threads();
    });
    box.addEventListener('pointerup', (ev) => {
      if (link) {
        const from = link.from;
        link = null;
        const to = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.pinned')?.dataset.item;
        if (to && to !== from && !db.p.board.links.some((l) => l.includes(from) && l.includes(to))) commit('Faden ziehen', (p) => p.board.links.push([from, to]), { quiet: true });
        draw();
        return;
      }
      if (!drag) return;
      const d = drag;
      drag = null;
      if (d.moved) { commit('Verschieben', () => Object.assign(item(d.id), d.to), { quiet: true }); return; }
      if (sel !== d.id) { sel = d.id; draw(); }
      if (d.field) $(`[data-item="${CSS.escape(d.id)}"] textarea`, box)?.focus();
    });
    box.addEventListener('dblclick', (ev) => { if (ev.target.closest('.pinned,.zoom,.nonodes,.edge')) return; const w = cam.world(ev); note({ x: Math.round(w.x - 20), y: Math.round(w.y - 20) }); });
    box.addEventListener('input', () => threads());
    draw();
    fit(false);
    document.fonts?.ready.then(() => { if (box) { threads(); } });
    this.sizer = new ResizeObserver(() => { if (!cam.touched) fit(false); });
    this.sizer.observe(box);
  },
  update(info) { draw(); if (info?.full) fit(); },
  destroy() { this.sizer?.disconnect(); box = null; sel = ''; },
};
export { emit, raw };
