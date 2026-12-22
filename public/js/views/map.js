// Map: places as pins, characters as tokens that move along with the clock.

import { $, clamp, esc, html, plural, tr } from '../lib.js';
import { act, redraw, toast } from '../shell.js';
import { icon } from '../icons.js';
import { commit, db, emit, entity, ui } from '../store.js';
import { S, clockIndex, clockScene, firstName, journey, ofType, whereabouts } from '../story.js';
import { face, faceInner } from '../parts.js';
import { curve, stitch } from '../threads.js';
import { stage } from '../stage.js';
import { MAP_SIZE, mapArt } from '../sample-map.js';
import { loadImage } from '../dialogs.js';
import { select } from '../inspector.js';

let root, svg, cam, drag = null, moving = false;
const pin = (id) => db.p.map.pins[id];
const size = () => (db.p.map.image?.startsWith('builtin:') ? MAP_SIZE : { w: 1200, h: db.p.map.h || 800 });

/** Without a map, places settle on a simple grid. */
function autopins() {
  if (db.p.map.image) return;
  const free = ofType('place').filter((p) => !pin(p.id) && !ofType('place').some((x) => x.parent === p.id));
  free.forEach((p, i) => { const n = Object.keys(db.p.map.pins).length; db.p.map.pins[p.id] = { x: 180 + (n % 5) * 210, y: 170 + Math.floor(n / 5) * 210 + (n % 2) * 50 }; if (i > 60) return; });
}

const art = () => {
  const m = db.p.map;
  if (m.image?.startsWith('builtin:')) return mapArt(m.image);
  if (m.image) return `<image href="${esc(m.image)}" width="1200" height="${size().h}" preserveAspectRatio="none"/>`;
  return '';
};

function drawPins() {
  const now = clockScene();
  $('.pins', svg).innerHTML = ofType('place').filter((p) => pin(p.id)).map((p) => {
    const { x, y } = pin(p.id);
    const on = now?.place === p.id;
    return `<g class="pin ${on ? 'on' : ''} ${ui.sel?.id === p.id ? 'sel' : ''}" data-id="${esc(p.id)}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${esc(p.name)}"><path class="tail" d="M-9 -8H9L0 6Z"/><rect class="frame" x="-27" y="-58" width="54" height="54" rx="13"/><g transform="translate(-24 -55) scale(.48)" clip-path="url(#pin-cut)">${faceInner(p)}</g><text y="24" text-anchor="middle">${esc(p.name)}</text></g>`;
  }).join('');
}

function drawTokens() {
  const at = clockIndex();
  const where = whereabouts(at);
  const groups = new Map();
  for (const [id, w] of where) if (entity(id) && pin(w.place)) groups.set(w.place, [...(groups.get(w.place) || []), { id, ...w }]);
  const box = $('.tokens', svg);
  const live = new Set();
  for (const [place, list] of groups) {
    list.sort((a, b) => b.here - a.here);
    const p = pin(place), step = Math.min(30, 150 / Math.max(1, list.length));
    list.forEach((t, i) => {
      live.add(t.id);
      let el = box.querySelector(`[data-token="${CSS.escape(t.id)}"]`);
      if (!el) {
        const c = entity(t.id);
        el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        el.dataset.token = t.id;
        el.dataset.id = t.id;
        el.innerHTML = `<circle class="ring" r="19"/><g clip-path="url(#tok-cut)" transform="translate(-16 -16) scale(.32)">${faceInner(c)}</g><title>${esc(c.name)}</title>`;
        el.style.setProperty('--c', c.color || 'var(--ink)');
        box.append(el);
      }
      el.setAttribute('class', `token ${t.here ? 'here' : ''} ${t.ghost || t.away ? 'ghost' : ''} ${ui.sel?.id === t.id ? 'sel' : ''}`);
      el.style.transform = `translate(${p.x + (i - (list.length - 1) / 2) * step}px, ${p.y - 82 - (t.here ? 4 : 0)}px)`;
    });
  }
  for (const el of [...box.children]) if (!live.has(el.dataset.token)) el.remove();
}

function drawPaths() {
  const at = clockIndex();
  const now = clockScene();
  const chosen = ui.sel?.kind === 'entity' && entity(ui.sel.id)?.type === 'character' ? [ui.sel.id] : null;
  const out = [];
  for (const id of chosen || (now && !now.flashback ? now.cast : [])) {
    const c = entity(id);
    const stops = journey(id, at).filter((s) => pin(s.place));
    const legs = stops.slice(1).map((s, i) => [stops[i].place, s.place]);
    (chosen ? legs : now && stops.at(-1)?.scene === now.id ? legs.slice(-1) : []).forEach(([a, b], i, all) => {
      const p = pin(a), q = pin(b);
      const g = curve({ x: p.x, y: p.y - 4 }, { x: q.x, y: q.y - 4 }, 10, 10, 34 + (i % 3) * 16);
      out.push(`<g class="leg" style="--c:${esc(c.color)};opacity:${chosen ? 0.45 + (0.55 * (i + 1)) / all.length : 0.75}">${stitch(g, 'friend', chosen ? 3 : 2)}</g>`);
    });
  }
  $('.legs', svg).innerHTML = out.join('');
}

function draw() {
  if (!svg) return;
  autopins();
  drawPins(); drawPaths(); drawTokens();
  const missing = ofType('place').filter((p) => !pin(p.id) && !ofType('place').some((x) => x.parent === p.id));
  const tray = $('.tray', root);
  redraw(tray, html`${missing.length ? html`<b>Noch nicht auf der Karte</b>${missing.map((p) => html`<button type="button" data-act="map-place" data-id="${p.id}">${face(p, 'sm')}<span>${p.name}</span></button>`)}` : ''}`);
  tray.hidden = !missing.length;
  $('.nonodes', root).hidden = ofType('place').length > 0;
  svg.classList.toggle('moving', moving);
}

const fit = (animate = true) => { const s = size(); const phone = root.clientWidth < 700; const i = phone ? 6 : 14; cam.fit({ x: 0, y: 0, w: s.w, h: s.h }, { animate, inset: { t: i, l: i, r: i, b: i }, top: 2 }); };

/** First look: the whole map on a desktop, the current scene on a phone. */
function opening() {
  const here = pin(clockScene()?.place);
  if (root.clientWidth >= 700 || !here) { fit(false); return; }
  const k = 0.72;
  cam.go({ k, x: root.clientWidth / 2 - here.x * k, y: root.clientHeight * 0.52 - here.y * k }, false);
}

act('map-move', () => { moving = !moving; toast(moving ? tr('Ziehe die Orte an ihre Stelle.') : tr('Orte sind wieder fest.')); emit({}); });
act('map-fit', () => fit());
act('map-zoom', (d) => cam.zoom(Number(d.by)));
act('map-place', (d) => { const r = svg.getBoundingClientRect(); const c = cam.world({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); moving = true; commit('Ort auf die Karte setzen', (p) => { p.map.pins[d.id] = { x: Math.round(c.x), y: Math.round(c.y) }; }); toast(tr('Ziehe den Ort an seine Stelle.')); });
act('map-upload', async (d, el) => {
  try {
    const file = el.files[0];
    const image = await loadImage(file, 1600, 0.78);
    const img = new Image();
    img.onload = () => { commit('Karte ändern', (p) => { p.map.image = image; p.map.h = Math.round((1200 * img.height) / img.width); }, { quiet: true }); moving = true; emit({ full: true }); toast(tr('Karte geladen. Ziehe jetzt die Orte an ihre Stelle.')); };
    img.src = image;
  } catch (err) { toast(err.message); }
});

export default {
  title: tr('Karte'), clock: true, flush: true,
  tools: () => html`<button type="button" class="chip" data-act="map-move" aria-pressed="${String(moving)}">${icon('map-pin')}Orte verschieben</button><label class="chip file">${icon('image-plus')}Eigene Karte<input type="file" data-change="map-upload" data-edit accept="image/png,image/jpeg,image/webp"></label>`,
  render(el) {
    root = el;
    el.innerHTML = String(html`<div class="canvas map"><svg id="map-svg" aria-label="Karte"><defs><clipPath id="pin-cut"><rect width="100" height="100" rx="20"/></clipPath><clipPath id="tok-cut"><circle cx="50" cy="50" r="50"/></clipPath></defs><g class="world"><g class="art"></g><g class="legs"></g><g class="pins"></g><g class="tokens"></g></g></svg>
      <div class="tray no-pan" hidden></div>
      <div class="zoom no-pan"><button type="button" class="ib" data-act="map-fit" aria-label="Alles zeigen" title="Alles zeigen">${icon('maximize')}</button><button type="button" class="ib" data-act="map-zoom" data-by="0.8" aria-label="Verkleinern">${icon('minus')}</button><button type="button" class="ib" data-act="map-zoom" data-by="1.25" aria-label="Vergrößern">${icon('plus')}</button></div>
      <div class="nonodes empty" hidden><h2>Noch keine Orte</h2><p>Lege Schauplätze an und setze sie auf eine eigene Karte. Ohne Karte ordnet die App sie nebeneinander an.</p><button type="button" class="btn main" data-act="new-entity" data-type="place">Ersten Ort anlegen</button></div></div>`);
    svg = $('#map-svg', el);
    $('.art', svg).innerHTML = art();
    const world = $('.world', svg);
    cam = stage(svg, {
      min: 0.2, max: 4, apply: (v) => { world.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`); svg.style.setProperty('--z', clamp(0.84 / v.k, 1, 1.9)); },
      skip: (ev) => !!ev.target.closest('.pin,.token'), onTap: () => ui.sel && select(null),
    });
    svg.addEventListener('pointerdown', (ev) => {
      const n = ev.target.closest('.pin,.token');
      if (!n || ev.button) return;
      const p = cam.world(ev), isPin = n.classList.contains('pin');
      drag = { id: n.dataset.id, n, isPin, dx: isPin ? pin(n.dataset.id).x - p.x : 0, dy: isPin ? pin(n.dataset.id).y - p.y : 0, sx: ev.clientX, sy: ev.clientY };
      svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener('pointermove', (ev) => {
      if (!drag || !drag.isPin || !moving || (!drag.to && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < 5)) return;
      const p = cam.world(ev);
      drag.to = { x: Math.round(p.x + drag.dx), y: Math.round(p.y + drag.dy) };
      drag.n.setAttribute('transform', `translate(${drag.to.x} ${drag.to.y})`);
    });
    svg.addEventListener('pointerup', () => { if (!drag) return; const d = drag; drag = null; if (d.to) commit('Ort verschieben', (p) => { p.map.pins[d.id] = d.to; }); else select('entity', d.id); });
    svg.addEventListener('keydown', (ev) => { const n = ev.target.closest('.pin'); if (n && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); select('entity', n.dataset.id); } });
    draw();
    opening();
    this.sizer = new ResizeObserver(() => { if (!cam.touched && root.clientWidth >= 700) fit(false); });
    this.sizer.observe($('.canvas', el));
  },
  update(info) { if (info?.full) { $('.art', svg).innerHTML = art(); $('.tokens', svg).innerHTML = ''; fit(); } draw(); },
  destroy() { this.sizer?.disconnect(); svg = null; moving = false; },
};
export { S, firstName, plural };
