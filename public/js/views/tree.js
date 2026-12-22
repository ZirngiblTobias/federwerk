// Family tree from the "family" threads, with the other threads laid on top.

import { $, esc, html, parseDate, tr } from '../lib.js';
import { act } from '../shell.js';
import { icon } from '../icons.js';
import { RELATIONS } from '../schema.js';
import { db, emit, entity, saveView, ui } from '../store.js';
import { clockIndex, relationAt } from '../story.js';
import { faceInner } from '../parts.js';
import { curve, line, placeLabel, stitch } from '../threads.js';
import { bounds, stage } from '../stage.js';
import { select } from '../inspector.js';

let root, svg, cam, spots = new Map();
const R = 38, GAP_X = 150, GAP_Y = 205;

/** Lays out couples as units, generation by generation. */
function layout() {
  const kin = db.p.relations.filter((r) => r.type === 'family' && r.kin && entity(r.from)?.type === 'character' && entity(r.to)?.type === 'character');
  const people = [...new Set(kin.flatMap((r) => [r.from, r.to]))];
  const unitOf = new Map(), units = [];
  const unit = (id) => { if (!unitOf.has(id)) { const u = { members: [id], kids: new Set(), ups: new Set(), gen: 0 }; units.push(u); unitOf.set(id, u); } return unitOf.get(id); };
  people.forEach(unit);
  for (const r of kin.filter((k) => k.kin === 'partner')) {
    const a = unit(r.from), b = unit(r.to);
    if (a === b) continue;
    a.members.push(...b.members);
    for (const m of b.members) unitOf.set(m, a);
    units.splice(units.indexOf(b), 1);
  }
  const link = (up, down) => { if (up !== down) { up.kids.add(down); down.ups.add(up); } };
  for (const r of kin.filter((k) => k.kin === 'parent')) link(unit(r.from), unit(r.to));
  for (const r of kin.filter((k) => k.kin === 'sibling')) {
    const a = unit(r.from), b = unit(r.to);
    if (!a.ups.size && !b.ups.size) { const v = { members: [], kids: new Set(), ups: new Set(), gen: 0 }; units.push(v); link(v, a); link(v, b); }
    else if (!b.ups.size) for (const u of a.ups) link(u, b); else if (!a.ups.size) for (const u of b.ups) link(u, a);
  }
  for (let i = 0; i < units.length + 1; i++) for (const u of units) for (const k of u.kids) if (k.gen < u.gen + 1 && u.gen < 30) k.gen = u.gen + 1;
  for (const u of units) if (!u.ups.size && u.kids.size) u.gen = Math.min(...[...u.kids].map((k) => k.gen)) - 1;

  spots = new Map();
  const done = new Set();
  const width = (u, seen = new Set()) => { if (seen.has(u)) return 0; seen.add(u); const own = Math.max(1, u.members.length); const kids = [...u.kids].filter((k) => !done.has(k)).reduce((s, k) => s + width(k, seen), 0); return Math.max(own, kids); };
  const place = (u, left) => {
    done.add(u);
    const w = width(u), kids = [...u.kids].filter((k) => !done.has(k));
    let x = left + (w - kids.reduce((s, k) => s + width(k), 0)) / 2;
    const mids = [];
    for (const k of kids) { const kw = width(k); place(k, x); mids.push(k.x); x += kw; }
    u.x = mids.length ? (mids[0] + mids.at(-1)) / 2 : left + w / 2;
    u.members.forEach((m, i) => spots.set(m, { x: (u.x + i - (u.members.length - 1) / 2) * GAP_X, y: u.gen * GAP_Y }));
    return w;
  };
  let cursor = 0;
  for (const u of units.filter((x) => !x.ups.size).sort((a, b) => a.gen - b.gen || b.kids.size - a.kids.size)) if (!done.has(u)) cursor += place(u, cursor) + 0.9;
  return { units, kin };
}

const years = (c) => { const b = parseDate(c.born)?.y, d = parseDate(c.died)?.y; return b ? (d ? tr`${b} bis ${d}` : tr`geb. ${b}`) : ''; };

function draw() {
  if (!svg) return;
  const { units, kin } = layout();
  const sel = ui.sel;
  const out = [];
  for (const u of units) {
    const ps = u.members.map((m) => spots.get(m));
    const cx = u.x * GAP_X, top = u.gen * GAP_Y;
    for (const k of u.kids) {
      const target = k.members.find((m) => kin.some((r) => r.kin === 'parent' && r.to === m && u.members.includes(r.from))) || k.members[0];
      const t = spots.get(target);
      if (!t) continue;
      const y1 = u.members.length ? top + (u.members.length > 1 ? 0 : R + 46) : top + 20;
      const x1 = u.members.length === 1 ? ps[0].x : cx, y2 = t.y - R - 10;
      out.push(`<path class="blood" d="M${x1} ${y1}C${x1} ${y1 + (y2 - y1) * 0.62} ${t.x} ${y2 - (y2 - y1) * 0.5} ${t.x} ${y2}"/>`);
    }
    for (let i = 1; i < ps.length; i++) out.push(`<g class="edge" style="--c:var(--y-family)">${stitch(curve(ps[i - 1], ps[i], R + 9, R + 9, 0), 'family', 3)}</g>`);
  }
  const labels = [];
  const boxes = [...spots].map(([id, p]) => ({ x: p.x, y: p.y + 20, w: Math.max(2 * R, entity(id).name.length * 9), h: 2 * R + 48 }));
  if (ui.tree.threads) for (const r of db.p.relations) {
    const a = spots.get(r.from), b = spots.get(r.to), s = relationAt(r, clockIndex());
    if (!a || !b || !s || s.type === 'family') continue;
    const on = !sel || (sel.kind === 'entity' && !spots.has(sel.id)) || sel.id === r.id || sel.id === r.from || sel.id === r.to || !['entity', 'relation'].includes(sel.kind);
    const g = curve(a, b, R + 9, R + 9, Math.abs(a.y - b.y) < 10 ? -70 : 40);
    out.push(`<g class="edge ${on ? '' : 'dim'} ${s.fresh ? 'fresh' : ''}" style="--c:${RELATIONS[s.type].color}" data-edge="${esc(r.id)}">${stitch(g, s.type, s.strength)}<path class="hit" d="${line(g)}"/></g>`);
    if (on && sel && s.label) { const p = placeLabel(g, s.label.length * 8.4, 20, boxes); labels.push(`<text class="elabel" style="--c:${RELATIONS[s.type].color}" x="${p.x}" y="${p.y + 5}" text-anchor="middle">${esc(s.label)}</text>`); }
  }
  $('.edges', svg).innerHTML = out.join('');
  $('.labels', svg).innerHTML = labels.join('');
  $('.nodes', svg).innerHTML = [...spots].map(([id, p]) => { const c = entity(id); return `<g class="node character ${sel?.id === id ? 'sel' : ''} ${c.died ? 'dead' : ''}" data-id="${esc(id)}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button" aria-label="${esc(`${c.name} ${years(c)}`.trim())}" style="--c:${esc(c.color)}"><g class="halo"><circle r="${R + 11}"/></g><g class="ring"><circle r="${R + 4}"/></g><g class="face" clip-path="url(#tree-cut)" transform="translate(${-R} ${-R}) scale(${R / 50})">${faceInner(c)}</g><text class="nlabel" y="${R + 22}" text-anchor="middle">${esc(c.name)}</text> <text class="nsub" y="${R + 39}" text-anchor="middle">${esc(years(c))}</text></g>`; }).join('');
  $('.nonodes', root).hidden = spots.size > 0;
}

const fit = (animate = true) => cam.fit(bounds([...spots.values()], 100), { animate, top: 1.3, inset: { t: 20, l: 20, r: 20, b: 20 } });
act('tree-threads', () => { ui.tree.threads = !ui.tree.threads; saveView(); emit({}); });
act('tree-fit', () => fit());
act('tree-zoom', (d) => cam.zoom(Number(d.by)));

export default {
  title: tr('Stammbaum'), clock: true, flush: true,
  tools: () => html`<button type="button" class="chip" data-act="tree-threads" aria-pressed="${String(!!ui.tree.threads)}">Andere Fäden zeigen</button>`,
  render(el) {
    root = el;
    el.innerHTML = String(html`<div class="canvas net tree"><svg id="tree-svg" aria-label="Stammbaum"><defs><clipPath id="tree-cut"><circle cx="50" cy="50" r="50"/></clipPath></defs><g class="world"><g class="edges"></g><g class="nodes"></g><g class="labels"></g></g></svg>
      <div class="zoom no-pan"><button type="button" class="ib" data-act="tree-fit" aria-label="Alles zeigen" title="Alles zeigen">${icon('maximize')}</button><button type="button" class="ib" data-act="tree-zoom" data-by="0.8" aria-label="Verkleinern">${icon('minus')}</button><button type="button" class="ib" data-act="tree-zoom" data-by="1.25" aria-label="Vergrößern">${icon('plus')}</button></div>
      <div class="nonodes empty" hidden><h2>Noch keine Verwandtschaft</h2><p>Knüpfe einen Faden der Art „Familie“ und wähle Elternteil, Paar oder Geschwister. Der Stammbaum zeichnet sich dann selbst.</p><button type="button" class="btn main" data-act="new-relation">Faden knüpfen</button></div></div>`);
    svg = $('#tree-svg', el);
    const world = $('.world', svg), canvas = $('.canvas', el);
    cam = stage(svg, { apply: (v) => { world.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`); canvas.style.backgroundSize = `${16 * v.k}px ${16 * v.k}px`; canvas.style.backgroundPosition = `${v.x}px ${v.y}px`; }, skip: (ev) => !!ev.target.closest('.node'), onTap: (ev) => { const e = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.edge'); if (e?.dataset.edge) select('relation', e.dataset.edge); else if (ui.sel) select(null); } });
    svg.addEventListener('click', (ev) => { const n = ev.target.closest('.node'); if (n) select('entity', n.dataset.id); });
    svg.addEventListener('keydown', (ev) => { const n = ev.target.closest('.node'); if (n && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); select('entity', n.dataset.id); } });
    draw();
    fit(false);
    this.sizer = new ResizeObserver(() => { if (!cam.touched) fit(false); });
    this.sizer.observe(canvas);
  },
  update(info) { draw(); if (info?.full) fit(); },
  destroy() { this.sizer?.disconnect(); svg = null; },
};
