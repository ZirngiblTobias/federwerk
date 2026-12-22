// Small force layout: nodes repel each other, links and groups pull together.

/**
 * nodes: [{ id, x, y, r, fixed }], links: [{ a, b, w }], clusters: [[id, ...]]
 * Mutates the node positions.
 */
export function arrange(nodes, links, clusters = [], rounds = 420) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  nodes.forEach((n, i) => {
    if (n.x === undefined) { const a = i * 2.4, d = 60 + 26 * Math.sqrt(i) * 2; n.x = Math.cos(a) * d; n.y = Math.sin(a) * d; }
    n.vx = n.vy = 0;
  });
  const springs = links.map((l) => ({ a: byId.get(l.a), b: byId.get(l.b), w: l.w || 1 })).filter((l) => l.a && l.b && l.a !== l.b);
  const packs = clusters.map((c) => c.map((id) => byId.get(id)).filter(Boolean)).filter((c) => c.length > 1);
  for (let step = 0; step < rounds; step++) {
    const heat = 1 - step / rounds;
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j];
      let dx = b.x - a.x, dy = b.y - a.y;
      const d2 = Math.max(60, dx * dx + dy * dy), d = Math.sqrt(d2);
      const gap = a.r + b.r + 58;
      const push = 21000 / d2 + (d < gap ? (gap - d) * 0.35 : 0);
      dx = (dx / d) * push; dy = (dy / d) * push;
      a.vx -= dx; a.vy -= dy; b.vx += dx; b.vy += dy;
    }
    for (const l of springs) {
      const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.hypot(dx, dy) || 1;
      const pull = (d - 215) * 0.018 * l.w;
      const x = (dx / d) * pull, y = (dy / d) * pull;
      l.a.vx += x; l.a.vy += y; l.b.vx -= x; l.b.vy -= y;
    }
    for (const pack of packs) {
      const cx = pack.reduce((s, n) => s + n.x, 0) / pack.length, cy = pack.reduce((s, n) => s + n.y, 0) / pack.length;
      for (const n of pack) { n.vx += (cx - n.x) * 0.02; n.vy += (cy - n.y) * 0.02; }
    }
    for (const n of nodes) {
      n.vx -= n.x * 0.004; n.vy -= n.y * 0.0065;
      if (!n.fixed) { const v = Math.hypot(n.vx, n.vy), cap = 34 * heat + 2, q = v > cap ? cap / v : 1; n.x += n.vx * q; n.y += n.vy * q; }
      n.vx *= 0.55; n.vy *= 0.55;
    }
  }
  return nodes;
}
