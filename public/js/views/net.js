// Relationship network: characters, places and things joined by stitched
// threads. The story clock decides which state of a thread is shown.

import { $, clamp, dateValue, esc, html, plural, raw, tr } from '../lib.js';
import { act, redraw, segmented, toast } from '../shell.js';
import { icon } from '../icons.js';
import { RELATIONS, ROLES } from '../schema.js';
import { canEdit, commit, db, emit, entity, expert, saveView, ui } from '../store.js';
import { S, clockIndex, clockScene, firstName, firstSeen, ofType, relationAt, relationText, together } from '../story.js';
import { faceInner, stitchOf } from '../parts.js';
import { curve, line, placeLabel, stitch } from '../threads.js';
import { bounds, stage } from '../stage.js';
import { arrange } from '../force.js';
import { newEntity, newRelation } from '../dialogs.js';
import { select } from '../inspector.js';

let root, svg, cam, drag = null, link = null, anim = 0;

// Simple mode shows people, places and their relations, nothing else to set
const mode = () => (expert() ? ui.net.mode : 'relations');
const layers = () => (expert() ? ui.net.layers : { character: true, place: true, item: false, group: true });
const LAYERS = { character: [tr('Figuren'), 'user-round'], place: [tr('Orte'), 'map-pin'], item: [tr('Gegenstände'), 'key-round'], group: [tr('Gruppen'), 'users-round'] };
const pos = (id) => db.p.net.pos[id];
const radius = (e) => (e.type === 'character' ? ROLES[e.role]?.r ?? 32 : e.type === 'place' ? 27 : 20);

function visible() {
  const on = layers();
  return db.p.entities.filter((e) => ['character', 'place', 'item'].includes(e.type) && on[e.type] && !e.offNet);
}

function edges(nodes) {
  const at = clockIndex();
  const shown = new Set(nodes.map((n) => n.id));
  let list;
  if (mode() === 'together') {
    list = together(at).filter((t) => shown.has(t.a) && shown.has(t.b)).map((t) => ({ id: t.a + '|' + t.b, kind: 'pair', from: t.a, to: t.b, n: t.n, label: plural(t.n, tr('gemeinsame Szene'), tr('gemeinsame Szenen')), place: entity(t.b)?.type === 'place' || entity(t.a)?.type === 'place' }));
  } else {
    list = db.p.relations.filter((r) => shown.has(r.from) && shown.has(r.to)).map((r) => { const s = relationAt(r, at); return s && !ui.net.off.includes(s.type) ? { id: r.id, kind: 'relation', from: r.from, to: r.to, r, ...s } : null; }).filter(Boolean);
  }
  // Fan out several threads between the same two nodes
  const groups = new Map();
  for (const e of list) { const k = e.from < e.to ? e.from + e.to : e.to + e.from; groups.set(k, [...(groups.get(k) || []), e]); }
  for (const g of groups.values()) g.forEach((e, i) => { const flip = e.from < e.to ? 1 : -1; e.bend = flip * (g.length > 1 ? (i - (g.length - 1) / 2) * 46 : 16); });
  return list;
}

/** Gives every visible node a place; new ones settle next to their relations. */
function settle(nodes) {
  const missing = nodes.filter((n) => !pos(n.id));
  if (!missing.length) return;
  const list = nodes.map((n) => ({ id: n.id, r: radius(n), fixed: !!pos(n.id), ...(pos(n.id) || {}) }));
  const known = list.filter((n) => n.x !== undefined);
  missing.forEach((m, i) => {
    const near = db.p.relations.filter((r) => r.from === m.id || r.to === m.id).map((r) => pos(r.from === m.id ? r.to : r.from)).filter(Boolean)[0];
    const n = list.find((x) => x.id === m.id);
    if (known.length) { const b = near || { x: Math.max(...known.map((k) => k.x)), y: 0 }; n.x = b.x + 90 + i * 14; n.y = b.y + 60 + i * 31; }
  });
  arrange(list, db.p.relations.map((r) => ({ a: r.from, b: r.to, w: 1 })), clusters(), known.length ? 120 : 420);
  for (const n of list) if (!n.fixed) db.p.net.pos[n.id] = { x: Math.round(n.x), y: Math.round(n.y) };
}
const clusters = () => ofType('group').filter((g) => g.inNet).map((g) => g.members || []);

/* ---------------------------------------------------------------- drawing */

function hullPath(ids) {
  const pts = ids.flatMap((id) => { const p = pos(id), r = radius(entity(id)) + 24; return Array.from({ length: 24 }, (_, i) => ({ x: p.x + Math.cos((i * Math.PI) / 12) * r, y: p.y + 7 + Math.sin((i * Math.PI) / 12) * (r + 7) })); }).sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && cross(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const h = [...half(pts), ...half([...pts].reverse())];
  return { d: 'M' + h.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L') + 'Z', top: h.reduce((a, p) => (p.y < a.y ? p : a), h[0]) };
}

/** Areas around the groups lie below the threads, their names above. Returns the room the names take. */
function drawHulls(nodes) {
  const areas = [], names = [], taken = [], zoom = labelZoom();
  const shown = new Set(nodes.map((n) => n.id));
  for (const g of layers().group ? ofType('group').filter((x) => x.inNet) : []) {
    const ids = (g.members || []).filter((m) => shown.has(m));
    if (ids.length < 2) continue;
    const { d, top } = hullPath(ids);
    areas.push(`<g class="hull" style="--c:${esc(g.color)}" data-group="${esc(g.id)}"><path d="${d}"/></g>`);
    names.push(`<g class="hull" style="--c:${esc(g.color)}" data-group="${esc(g.id)}"><text x="${top.x.toFixed(1)}" y="${(top.y - 9).toFixed(1)}" text-anchor="middle">${esc(g.name)}</text></g>`);
    taken.push({ x: top.x, y: top.y - 16, w: g.name.length * 9.5 * zoom, h: 24 * zoom, k: 2 });
  }
  $('.hulls', svg).innerHTML = areas.join('');
  $('.hullnames', svg).innerHTML = names.join('');
  return taken;
}
/** Labels grow when the whole web is small. */
const labelZoom = () => clamp(0.84 / (cam?.view.k || 1), 1, 1.7);

function drawEdges(nodes, taken) {
  const sel = ui.sel;
  const list = edges(nodes);
  const near = sel?.kind === 'entity' ? new Set([sel.id, ...list.filter((e) => e.from === sel.id || e.to === sel.id).flatMap((e) => [e.from, e.to])]) : sel?.kind === 'relation' || sel?.kind === 'pair' ? new Set(list.filter((e) => e.id === sel.id).flatMap((e) => [e.from, e.to])) : sel?.kind === 'scene' ? new Set([...(db.p.scenes.find((s) => s.id === sel.id)?.cast || []), db.p.scenes.find((s) => s.id === sel.id)?.place]) : null;
  const active = near && nodes.some((n) => near.has(n.id));
  const hot = (e) => !active || (sel.kind === 'entity' ? e.from === sel.id || e.to === sel.id : sel.kind === 'scene' ? near.has(e.from) && near.has(e.to) : e.id === sel.id);
  const out = [], labels = [], zoom = labelZoom();
  // Room taken by portraits and names, so thread labels can move out of the way
  const boxes = taken.concat(nodes.filter((n) => !active || near.has(n.id)).map((n) => { const r = radius(n), w = Math.max(2 * r, firstNameOr(n).length * 9.5 * zoom), p = pos(n.id); return { x: p.x, y: p.y + 13, w: Math.min(w, 150), h: 2 * r + 30, k: 3 }; }));
  for (const e of list) {
    const a = entity(e.from), b = entity(e.to);
    const g = curve(pos(e.from), pos(e.to), radius(a) + 9, radius(b) + 9, e.bend);
    const on = hot(e);
    const color = e.kind === 'pair' ? (e.place ? 'var(--water)' : 'var(--ink)') : RELATIONS[e.type].color;
    const art = e.kind === 'pair' ? `<path class="y" d="${line(g)}" stroke-width="${1 + e.n * 1.15}" opacity=".8"/>` : stitch(g, e.type, e.strength);
    out.push(`<g class="edge ${on ? '' : 'dim'} ${e.fresh && mode() === 'relations' && expert() ? 'fresh' : ''} ${sel?.id === e.id ? 'sel' : ''}" style="--c:${color}" data-edge="${esc(e.id)}" data-kind="${e.kind}" data-tip="${esc(tr`${firstName(a)} und ${firstName(b)}: ${e.label || RELATIONS[e.type]?.name || ''}`)}">${art}<path class="hit" d="${line(g)}"/></g>`);
    if (e.label && on && (ui.net.labels || active || (e.fresh && mode() === 'relations' && expert()))) {
      labels.push({ g, color, words: e.r ? relationText(e.r, e, sel?.id) : e.label, start: sel?.kind === 'entity' ? (e.from === sel.id ? 0.56 : 0.44) : 0.5 });
    }
  }
  // The long ones are the hardest to place, so they choose first
  const texts = labels.sort((a, b) => b.words.length - a.words.length).map(({ g, color, words, start }) => {
    const p = placeLabel(g, words.length * 8.4 * zoom, 20 * zoom, boxes, start);
    return `<text class="elabel" style="--c:${color}" x="${p.x.toFixed(1)}" y="${(p.y + 5).toFixed(1)}" text-anchor="middle">${esc(words)}</text>`;
  });
  return { markup: out.join(''), labels: texts.join(''), near: active ? near : null, list };
}

function drawNodes(nodes, near) {
  const at = clockIndex();
  const s = clockScene();
  const present = new Set(s ? [...s.cast, s.place] : []);
  return nodes.map((e) => {
    const p = pos(e.id), r = radius(e), round = e.type === 'character';
    const dead = e.died && s?.when && dateValue(s.when) > dateValue(e.died);
    const cls = ['node', e.type, near && !near.has(e.id) ? 'dim' : '', ui.sel?.id === e.id ? 'sel' : '', round && at > 0 && firstSeen(e.id) > at ? 'unseen' : '', dead ? 'dead' : '', present.has(e.id) ? 'here' : ''].join(' ');
    const shape = (q, extra = '') => (round ? `<circle r="${q}" ${extra}/>` : `<rect x="${-q}" y="${-q}" width="${q * 2}" height="${q * 2}" rx="${q * 0.36}" ${extra}/>`);
    const words = e.type === 'place' && e.name.length > 15 ? e.name.split(' ') : null;
    const lines = words && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [firstNameOr(e) + (dead ? ' †' : '')];
    return `<g class="${cls}" data-id="${esc(e.id)}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button" aria-label="${esc(e.name)}" style="--c:${esc(e.color || 'var(--water)')}">
      <g class="halo">${shape(r + 11)}</g><g class="ring">${shape(r + 4)}</g>
      <g class="face" clip-path="url(#${round ? 'cut-round' : 'cut-square'})" transform="translate(${-r} ${-r}) scale(${r / 50})">${faceInner(e)}</g>
      ${lines.map((l, i) => `<text class="nlabel" style="--i:${i}" y="${r + 8}" dy="${(1 + i * 0.98).toFixed(2)}em" text-anchor="middle">${esc(l)}</text>`).join(' ')}
      <g class="needle" transform="translate(${r * 0.76} ${-r * 0.76})"><circle r="11"/><path d="M-4.500 0H4.500M0 -4.500V4.500"/><title>${tr('Ziehen, um einen Faden zu knüpfen')}</title></g></g>`;
  }).join('');
}
const firstNameOr = (e) => (e.type === 'character' ? firstName(e) : e.name);

function draw() {
  if (!svg) return;
  const nodes = visible();
  settle(nodes);
  const e = drawEdges(nodes, drawHulls(nodes));
  $('.edges', svg).innerHTML = e.markup;
  $('.nodes', svg).innerHTML = drawNodes(nodes, e.near);
  $('.labels', svg).innerHTML = e.labels;
  drawNews(e.list);
  redraw($('.legend', root), legend());
  $('.nonodes', root).hidden = nodes.length > 0;
}

/** Threads only, used while a node is being dragged. */
function drawLight() {
  const nodes = visible();
  const e = drawEdges(nodes, drawHulls(nodes));
  $('.edges', svg).innerHTML = e.markup;
  $('.labels', svg).innerHTML = e.labels;
}

const legend = () => (mode() === 'together'
  ? html`<p class="lnote">Je dicker der Faden, desto mehr gemeinsame Szenen bis zu diesem Punkt.</p>`
  : html`${Object.entries(RELATIONS).map(([k, r]) => html`<button type="button" data-act="net-filter" data-type="${k}" aria-pressed="${String(!ui.net.off.includes(k))}">${stitchOf(k, 38)}<span>${r.name}</span></button>`)}`);

const hints = (touch) => {
  const second = tr`${touch ? tr('Tippe') : tr('Klick')} auf eine Figur. Vom roten Plus ziehst du neue Fäden zu anderen.`;
  return expert() ? [tr('Zieh den roten Faden unten: Die Beziehungen ändern sich mit jeder Szene.'), second] : [second];
};
function drawNews(list) {
  const box = $('.news', root);
  const s = clockScene();
  const fresh = mode() === 'relations' && s ? list.filter((e) => e.fresh) : [];
  const touch = matchMedia('(pointer: coarse)').matches;
  const hint = !list.length || !canEdit() ? '' : hints(touch)[ui.hint] || '';
  box.hidden = !fresh.length && !hint;
  box.innerHTML = box.hidden ? '' : String(html`${hint ? html`<p class="hint"><span>${hint}</span><button type="button" class="ib sm" data-act="hint-next" aria-label="Hinweis schließen">${icon('x')}</button></p>` : ''}${fresh.length ? html`<b>In dieser Szene</b>` : ''}${fresh.map((e) => html`<button type="button" data-act="select" data-kind="relation" data-id="${e.id}">${stitchOf(e.type, 30)}<span>${firstName(entity(e.from))} und ${firstName(entity(e.to))}: ${e.label}</span></button>`)}`);
}

const fit = (animate = true) => {
  const nodes = visible();
  const phone = root.clientWidth < 700;
  const t = $('.legend', root).offsetHeight + 20;
  cam.fit(bounds(nodes.map((n) => pos(n.id)).filter(Boolean), 62), { animate, inset: phone ? { t, l: 6, r: 6, b: 16 } : { t, l: 24, r: 24, b: 58 }, top: 1.25 });
};

/** First look: everything on a desktop, the lead character up close on a phone. */
function opening() {
  const lead = ofType('character').filter((c) => pos(c.id)).sort((a, b) => (ROLES[a.role]?.rank ?? 9) - (ROLES[b.role]?.rank ?? 9))[0];
  if (root.clientWidth >= 700 || !lead) { fit(false); return; }
  const p = pos(lead.id), k = 0.6;
  cam.go({ k, x: root.clientWidth / 2 - p.x * k, y: root.clientHeight * 0.47 - p.y * k }, false);
}

/* ------------------------------------------------------------ interaction */

act('net-mode', (d) => { ui.net.mode = d.value; if (ui.sel?.kind === 'pair' || ui.sel?.kind === 'relation') ui.sel = null; saveView(); emit({}); });
act('net-layer', (d) => { ui.net.layers[d.layer] = !ui.net.layers[d.layer]; saveView(); emit({}); });
act('net-filter', (d) => { const off = ui.net.off; ui.net.off = off.includes(d.type) ? off.filter((x) => x !== d.type) : [...off, d.type]; saveView(); emit({}); });
act('net-labels', () => { ui.net.labels = !ui.net.labels; saveView(); emit({}); });
act('net-fit', () => fit());
act('hint-next', () => { ui.hint++; saveView(); draw(); });
act('net-zoom', (d) => cam.zoom(Number(d.by)));
act('net-arrange', () => {
  const nodes = visible();
  const list = nodes.map((n) => ({ id: n.id, r: radius(n), ...pos(n.id) }));
  const from = new Map(list.map((n) => [n.id, { x: n.x, y: n.y }]));
  arrange(list, db.p.relations.map((r) => ({ a: r.from, b: r.to, w: r.kin ? 1.5 : 1 })), clusters());
  commit('Neu ordnen', (p) => { for (const n of list) p.net.pos[n.id] = { x: Math.round(n.x), y: Math.round(n.y) }; }, { quiet: true });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(); fit(false); return; }
  const target = new Map(list.map((n) => [n.id, { ...pos(n.id) }]));
  cancelAnimationFrame(anim);
  const t0 = performance.now();
  const step = (t) => {
    const q = Math.min(1, (t - t0) / 520), k = 1 - (1 - q) ** 3;
    for (const [id, b] of target) { const a = from.get(id); db.p.net.pos[id] = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
    draw();
    if (q < 1) anim = requestAnimationFrame(step); else { for (const [id, b] of target) db.p.net.pos[id] = b; fit(); emit({}); }
  };
  anim = requestAnimationFrame(step);
  toast(tr('Neu angeordnet. Rückgängig bringt deine Anordnung zurück.'));
});

function onDown(ev) {
  const needle = ev.target.closest('.needle'), node = ev.target.closest('.node');
  if (!node || ev.button) return;
  if (!canEdit()) { select('entity', node.dataset.id); return; }
  const id = node.dataset.id;
  const p = cam.world(ev);
  if (needle) { link = { from: id }; $('.live', svg).innerHTML = ''; } else drag = { id, node, dx: pos(id).x - p.x, dy: pos(id).y - p.y, sx: ev.clientX, sy: ev.clientY, moved: false };
  svg.setPointerCapture(ev.pointerId);
}
function onMove(ev) {
  if (drag) {
    if (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < 5) return;
    const p = cam.world(ev);
    if (!drag.moved) { drag.moved = true; drag.before = JSON.stringify(pos(drag.id)); svg.classList.add('dragging'); }
    db.p.net.pos[drag.id] = { x: Math.round(p.x + drag.dx), y: Math.round(p.y + drag.dy) };
    drag.node.setAttribute('transform', `translate(${pos(drag.id).x} ${pos(drag.id).y})`);
    drawLight();
  } else if (link) {
    const p = cam.world(ev);
    const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.node');
    link.to = over && over.dataset.id !== link.from ? over.dataset.id : null;
    for (const n of svg.querySelectorAll('.node.target')) n.classList.remove('target');
    if (link.to) over.classList.add('target');
    const a = pos(link.from), b = link.to ? pos(link.to) : p;
    $('.live', svg).innerHTML = stitch(curve(a, b, radius(entity(link.from)) + 9, link.to ? radius(entity(link.to)) + 9 : 0, 14), 'love', 3);
  } else tip(ev);
}
function onUp() {
  if (drag) {
    const { id, moved, before } = drag;
    drag = null;
    svg.classList.remove('dragging');
    if (!moved) select('entity', id);
    else { const now = pos(id); db.p.net.pos[id] = JSON.parse(before); commit('Verschieben', (p) => { p.net.pos[id] = now; }, { quiet: true }); emit({ moved: true }); }
  }
  if (link) { const { from, to } = link; link = null; $('.live', svg).innerHTML = ''; for (const n of svg.querySelectorAll('.node.target')) n.classList.remove('target'); if (to) newRelation(from, to); else toast(tr('Ziehe den Faden bis auf eine andere Figur oder einen Ort.')); }
}
function tip(ev) {
  const e = ev.target.closest?.('.edge');
  const box = $('.tip', root);
  if (!e || ev.pointerType === 'touch') { box.hidden = true; return; }
  const r = root.getBoundingClientRect();
  box.hidden = false;
  box.textContent = e.dataset.tip;
  box.style.left = Math.min(ev.clientX - r.left + 14, r.width - box.offsetWidth - 10) + 'px';
  box.style.top = ev.clientY - r.top + 16 + 'px';
}

/* ------------------------------------------------------------------- view */

export default {
  title: tr('Beziehungsnetz'), get clock() { return expert(); }, flush: true,
  tools: () => (!expert() ? '' : html`${segmented('net-mode', { relations: tr('Beziehungen'), together: tr('Gemeinsame Szenen') }, ui.net.mode, tr('Was die Fäden zeigen'))}
    <div class="toggles" role="group" aria-label="Ebenen">${Object.entries(LAYERS).map(([k, [v, i]]) => html`<button type="button" class="chip" data-act="net-layer" data-layer="${k}" aria-pressed="${String(!!ui.net.layers[k])}" title="${v}">${icon(i)}<span>${v}</span></button>`)}</div>`),
  render(el) {
    root = el;
    el.innerHTML = String(html`<div class="canvas net"><svg id="net-svg" aria-label="Beziehungsnetz"><defs><clipPath id="cut-round"><circle cx="50" cy="50" r="50"/></clipPath><clipPath id="cut-square"><rect width="100" height="100" rx="18"/></clipPath></defs><g class="world"><g class="hulls"></g><g class="edges"></g><g class="hullnames"></g><g class="live"></g><g class="nodes"></g><g class="labels"></g></g></svg>
      <div class="legend no-pan" role="group" aria-label="Fadenarten ein- und ausblenden"></div><div class="news no-pan" hidden></div><div class="tip" hidden></div>
      <div class="zoom no-pan"><button type="button" class="ib" data-act="net-labels" aria-label="Beschriftung" title="Alle Fäden beschriften">${icon('tag')}</button><button type="button" class="ib" data-act="net-arrange" aria-label="Neu ordnen" title="Neu ordnen">${icon('shuffle')}</button><button type="button" class="ib" data-act="net-fit" aria-label="Alles zeigen" title="Alles zeigen">${icon('maximize')}</button><button type="button" class="ib" data-act="net-zoom" data-by="0.8" aria-label="Verkleinern">${icon('minus')}</button><button type="button" class="ib" data-act="net-zoom" data-by="1.25" aria-label="Vergrößern">${icon('plus')}</button></div>
      <div class="nonodes empty" hidden><h2>Noch keine Figuren</h2><p>Lege zwei Figuren an und ziehe einen Faden von der einen zur anderen.</p><button type="button" class="btn main" data-act="new-entity" data-type="character">Erste Figur anlegen</button></div></div>`);
    svg = $('#net-svg', el);
    const world = $('.world', svg), canvas = $('.canvas', el);
    cam = stage(svg, {
      apply: (v) => { world.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`); canvas.style.backgroundSize = `${16 * v.k}px ${16 * v.k}px`; canvas.style.backgroundPosition = `${v.x}px ${v.y}px`; canvas.classList.toggle('far', v.k < 0.42); canvas.style.setProperty('--z', clamp(0.84 / v.k, 1, 1.7)); },
      skip: (ev) => !!ev.target.closest('.node'),
      onTap: (ev) => { const e = ev.target.closest?.('.edge') || document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.edge'); if (e) select(e.dataset.kind, e.dataset.edge); else if (ui.sel) select(null); },
    });
    svg.addEventListener('pointerdown', onDown);
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointerleave', () => { $('.tip', root).hidden = true; });
    svg.addEventListener('keydown', (ev) => { const n = ev.target.closest('.node'); if (n && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); select('entity', n.dataset.id); } });
    svg.addEventListener('dblclick', (ev) => { if (ev.target.closest('.node,.edge') || !canEdit()) return; const p = cam.world(ev); newEntity('character', { at: { x: Math.round(p.x), y: Math.round(p.y) } }); });
    draw();
    opening();
    let first = true;
    this.sizer = new ResizeObserver(() => {
      if (!cam.touched && !(first && root.clientWidth < 700)) fit(!first);
      else if (ui.sel?.kind === 'entity' && pos(ui.sel.id)) cam.reveal(pos(ui.sel.id));
      first = false;
    });
    this.sizer.observe(canvas);
  },
  update(info) {
    // The two hints disappear once the author has done what they suggest
    if ((info?.clock && ui.hint === 0) || (info?.selection && ui.sel && ui.hint === (expert() ? 1 : 0))) { ui.hint++; saveView(); }
    draw();
    if (info?.full) fit();
  },
  destroy() { this.sizer?.disconnect(); cancelAnimationFrame(anim); svg = null; },
};

export { raw, S };
