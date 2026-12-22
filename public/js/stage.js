// Pan and zoom for SVG and HTML canvases: mouse, trackpad and touch.

import { clamp } from './lib.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * box: element that receives the gestures. apply(view) draws the transform.
 * Pointers that start on something interactive are left alone via skip(event).
 */
export function stage(box, { apply, skip = () => false, min = 0.15, max = 2.6, onTap } = {}) {
  const v = { x: 0, y: 0, k: 1 };
  const pointers = new Map();
  let start = null, frame = 0, moved = false;

  let touched = false;
  const paint = () => apply(v);
  const local = (e) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const zoomAt = (p, k) => { k = clamp(k, min, max); v.x = p.x - ((p.x - v.x) / v.k) * k; v.y = p.y - ((p.y - v.y) / v.k) * k; v.k = k; paint(); };
  const stop = () => { cancelAnimationFrame(frame); frame = 0; };

  const onWheel = (e) => {
    if (e.target.closest('.no-pan')) return;
    e.preventDefault();
    stop();
    touched = true;
    const notch = !e.ctrlKey && !e.deltaX && Math.abs(e.deltaY) >= 100;
    if (e.ctrlKey || e.metaKey || notch) zoomAt(local(e), v.k * Math.exp(-e.deltaY * (notch ? 0.0016 : 0.011)));
    else { v.x -= e.deltaX; v.y -= e.deltaY; paint(); }
  };

  const snapshot = () => { const p = [...pointers.values()]; return { v: { ...v }, p, mid: p.length > 1 ? { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 } : p[0], d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 }; };

  const down = (e) => {
    if (e.target.closest('.no-pan') || (e.button && e.button !== 1) || (!pointers.size && skip(e))) return;
    stop();
    pointers.set(e.pointerId, local(e));
    box.setPointerCapture?.(e.pointerId);
    start = snapshot();
    moved = false;
  };
  const move = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, local(e));
    const s = snapshot();
    if (Math.hypot(s.mid.x - start.mid.x, s.mid.y - start.mid.y) > 4 || pointers.size > 1) { moved = touched = true; box.classList.add('panning'); }
    if (pointers.size > 1 && start.d) {
      const k = clamp(start.v.k * (s.d / start.d), min, max);
      v.x = s.mid.x - ((start.mid.x - start.v.x) / start.v.k) * k;
      v.y = s.mid.y - ((start.mid.y - start.v.y) / start.v.k) * k;
      v.k = k;
    } else { v.x = start.v.x + s.mid.x - start.mid.x; v.y = start.v.y + s.mid.y - start.mid.y; }
    paint();
  };
  const up = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (!pointers.size) { box.classList.remove('panning'); if (!moved && onTap && e.type === 'pointerup') onTap(e); }
    else start = snapshot();
  };

  box.addEventListener('wheel', onWheel, { passive: false });
  box.addEventListener('pointerdown', down);
  box.addEventListener('pointermove', move);
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);

  const api = {
    view: v,
    world: (e) => { const p = local(e); return { x: (p.x - v.x) / v.k, y: (p.y - v.y) / v.k }; },
    zoom: (factor) => { touched = true; const r = box.getBoundingClientRect(); zoomAt({ x: r.width / 2, y: r.height / 2 }, v.k * factor); },
    /** Brings a world rectangle into view. inset keeps overlays clear. */
    fit(b, { inset = {}, animate = true, top = 1.15 } = {}) {
      const r = box.getBoundingClientRect();
      const i = { t: 24, r: 24, b: 24, l: 24, ...inset };
      const w = Math.max(80, r.width - i.l - i.r), h = Math.max(80, r.height - i.t - i.b);
      const k = clamp(Math.min(w / Math.max(1, b.w), h / Math.max(1, b.h)), min, top);
      api.go({ k, x: i.l + (w - b.w * k) / 2 - b.x * k, y: i.t + (h - b.h * k) / 2 - b.y * k }, animate);
      touched = false;
    },
    /** True once the user has panned or zoomed since the last fit. */
    get touched() { return touched; },
    /** Moves a world point back into view if it is outside. */
    reveal(p, margin = 90) {
      const r = box.getBoundingClientRect(), x = p.x * v.k + v.x, y = p.y * v.k + v.y;
      const dx = x < margin ? margin - x : x > r.width - margin ? r.width - margin - x : 0, dy = y < margin ? margin - y : y > r.height - margin ? r.height - margin - y : 0;
      if (dx || dy) api.go({ k: v.k, x: v.x + dx, y: v.y + dy });
    },
    go(to, animate = true) {
      stop();
      if (!animate || calm() || document.hidden) { Object.assign(v, to); paint(); return; }
      const from = { ...v }, t0 = performance.now();
      const step = (t) => {
        const q = clamp((t - t0) / 320, 0, 1), e = 1 - (1 - q) ** 3;
        v.k = from.k + (to.k - from.k) * e; v.x = from.x + (to.x - from.x) * e; v.y = from.y + (to.y - from.y) * e;
        paint();
        frame = q < 1 ? requestAnimationFrame(step) : 0;
      };
      frame = requestAnimationFrame(step);
    },
    paint,
  };
  return api;
}

export function bounds(points, pad = 60) {
  if (!points.length) return { x: -300, y: -200, w: 600, h: 400 };
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}
