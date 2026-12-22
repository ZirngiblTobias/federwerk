// Draws relations as stitches. Every relation type has its own colour and its
// own stitch, so types can be told apart without relying on colour alone.

import { RELATIONS } from './schema.js';

const f = (n) => Math.round(n * 10) / 10;
const toward = (p, q, r) => { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1; return { x: p.x + (dx / d) * r, y: p.y + (dy / d) * r }; };

/** Curve between two nodes with radii ra and rb. bend pushes it sideways. */
export function curve(a, b, ra = 0, rb = 0, bend = 0) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  const c = { x: (a.x + b.x) / 2 - (dy / d) * bend, y: (a.y + b.y) / 2 + (dx / d) * bend };
  const s = toward(a, c, Math.min(ra, d / 2 - 2)), e = toward(b, c, Math.min(rb, d / 2 - 2));
  return { x1: s.x, y1: s.y, cx: c.x, cy: c.y, x2: e.x, y2: e.y };
}

export const at = (g, t) => ({ x: (1 - t) ** 2 * g.x1 + 2 * (1 - t) * t * g.cx + t * t * g.x2, y: (1 - t) ** 2 * g.y1 + 2 * (1 - t) * t * g.cy + t * t * g.y2 });
export const line = (g) => `M${f(g.x1)} ${f(g.y1)}Q${f(g.cx)} ${f(g.cy)} ${f(g.x2)} ${f(g.y2)}`;

function zigzag(g, amp, step) {
  const len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
  const n = Math.max(4, Math.round(len / step));
  let d = `M${f(g.x1)} ${f(g.y1)}`;
  for (let i = 1; i < n; i++) {
    const t = i / n, p = at(g, t), q = at(g, Math.min(1, t + 0.01));
    const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, s = i % 2 ? amp : -amp;
    d += `L${f(p.x - (dy / l) * s)} ${f(p.y + (dx / l) * s)}`;
  }
  return d + `L${f(g.x2)} ${f(g.y2)}`;
}

/** SVG markup of one stitched thread. Colour comes from --c on a parent. */
export function stitch(g, type, strength = 3, { knots = true, scale = 1 } = {}) {
  const w = (0.72 + strength * 0.13) * scale;
  const d = line(g);
  const y = (width, extra = '') => `<path class="y" d="${d}" stroke-width="${f(width * w)}" ${extra}/>`;
  const kind = RELATIONS[type]?.stitch || 'fine';
  const body = {
    yarn: () => y(5) + `<path class="twist" d="${d}" stroke-width="${f(3.6 * w)}"/>`,
    chain: () => y(7, 'stroke-dasharray="4.500 9.500"') + `<path class="hole" d="${d}" stroke-width="${f(2.8 * w)}" stroke-dasharray="4.500 9.500"/>`,
    running: () => y(3.6, 'stroke-dasharray="11 9"'),
    zigzag: () => `<path class="y" d="${zigzag(g, 4.2 * scale, 6 * scale)}" stroke-width="${f(2.2 * w)}"/>`,
    dots: () => y(5, 'stroke-dasharray=".1 9.500"'),
    back: () => y(2.8, 'stroke-dasharray="17 3" style="stroke-linecap:butt"'),
    fine: () => y(1.7),
  }[kind]();
  const knot = knots ? `<circle class="knot" cx="${f(g.x1)}" cy="${f(g.y1)}" r="${f(3.4 * scale)}"/><circle class="knot" cx="${f(g.x2)}" cy="${f(g.y2)}" r="${f(3.4 * scale)}"/>` : '';
  return body + knot;
}

/**
 * Finds a free spot for a label on or next to a thread, or the one where it
 * hides least. boxes holds the rooms already taken as { x, y, w, h } around
 * their centres and gets the new one added; k says how much a room matters.
 */
export function placeLabel(g, width, height, boxes, start = 0.5) {
  const line = [0, 0.1, -0.1, 0.18, -0.18, 0.26, -0.26, 0.33, -0.33].map((d) => at(g, start + d));
  const spots = [0, -0.8, 0.8].flatMap((k) => line.map((q) => ({ x: q.x, y: q.y + k * height })));
  const hides = (q) => boxes.reduce((n, b) => n + (b.k || 1) * Math.max(0, (b.h + height) / 2 - Math.abs(b.y - q.y)) * Math.max(0, (b.w + width) / 2 + 5 - Math.abs(b.x - q.x)), 0);
  let p = spots[0], least = Infinity;
  for (const q of spots) { const n = hides(q); if (n < least) { p = q; least = n; } if (!n) break; }
  boxes.push({ x: p.x, y: p.y, w: width, h: height });
  return p;
}

/** Small sample of a stitch for legends and chips. */
export function swatch(type, width = 44) {
  const g = { x1: 5, y1: 8, cx: width / 2, cy: 8, x2: width - 5, y2: 8 };
  return `<svg class="swatch" viewBox="0 0 ${width} 16" width="${width}" height="16" aria-hidden="true" style="--c:${RELATIONS[type].color}">${stitch(g, type, 3, { knots: false, scale: 0.8 })}</svg>`;
}
