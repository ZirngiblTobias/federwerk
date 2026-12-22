// Hints and payoffs: arcs from the scene that plants something to the scene
// that resolves it. Open ends hang loose.

import { esc, html, raw, tr, uid } from '../lib.js';
import { act, redraw } from '../shell.js';
import { icon } from '../icons.js';
import { commit, db, emit, ui } from '../store.js';
import { S } from '../story.js';
import { area, sceneNo, sceneOptions } from '../parts.js';

let root, hot = '';

function arcs() {
  const { shown } = S();
  const n = shown.length;
  const W = Math.max(320, root.clientWidth - (root.clientWidth < 700 ? 32 : 64));
  const at = new Map(shown.map((s, i) => [s.id, 20 + ((i + 0.5) / n) * (W - 40)])), x = (id) => at.get(id) ?? null;
  const every = Math.ceil(24 / ((W - 40) / n));
  // Every arc gets its own height, so tops and labels never share a line
  const list = db.p.seeds.map((s) => ({ s, a: x(s.setup), b: x(s.payoff) })).filter((d) => d.a !== null || d.b !== null)
    .map((d) => { const open = d.a === null || d.b === null, p = d.a ?? d.b; return { ...d, open, p, q: open ? Math.min(W - 30, p + Math.max(90, W * 0.2)) : d.b }; })
    .sort((c, d) => Math.abs(c.q - c.p) - Math.abs(d.q - d.p));
  const step = Math.min(34, 330 / Math.max(1, list.length)), base = 62 + list.length * step, H = base + 46;
  const paths = list.map(({ s, a, b, open, p, q }, i) => {
    const h = 34 + i * step;
    const d = open ? `M${p} ${base}C${p} ${base - h * 1.33} ${q - 30} ${base - h * 1.33} ${q} ${base - h * 0.45}c7 13 -13 15 -9 2s20 -13 22 0` : `M${p} ${base}C${p} ${base - h * 1.33} ${q} ${base - h * 1.33} ${q} ${base}`;
    const w = s.title.length * 7.2, cx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, (p + q) / 2));
    return `<g class="seedarc ${open ? 'open' : ''} ${hot === s.id ? 'sel' : hot ? 'dim' : ''}" data-act="seed-hot" data-id="${esc(s.id)}"><path class="fat" d="${d}"/><path d="${d}"/>${a !== null ? `<circle cx="${a}" cy="${base}" r="6"/>` : ''}${b !== null ? `<circle class="end" cx="${b}" cy="${base}" r="6"/>` : ''}<text x="${cx}" y="${base - h - 7}" text-anchor="middle">${esc(s.title)}</text></g>`;
  }).reverse().join('');
  return raw(`<svg width="${W}" height="${H}" aria-label="${tr('Andeutungen und Auflösungen')}"><path class="ground" d="M0 ${base}H${W}"/>${shown.map((s, i) => `<g class="tick" data-act="select" data-kind="scene" data-id="${esc(s.id)}"><title>${esc(s.title)}</title><path d="M${x(s.id)} ${base}v7"/><text x="${x(s.id)}" y="${base + 25}" text-anchor="middle">${i % every ? '' : sceneNo(s)}</text></g>`).join('')}${paths}</svg>`);
}

function draw() {
  const { shown } = S();
  const seeds = db.p.seeds;
  redraw(root.firstElementChild, html`${shown.length && seeds.length ? arcs() : ''}
    <div class="seedlist">${seeds.map((s) => html`<div class="seed ${hot === s.id ? 'sel' : ''} ${s.setup && s.payoff ? '' : 'open'}"><div class="s1">${area(`seed:${s.id}:title`, s.title, { label: tr('Andeutung') })}<button type="button" class="ib sm" data-act="seed-delete" data-id="${s.id}" aria-label="Andeutung löschen">${icon('trash-2')}</button></div>
      <label class="field"><span>Angedeutet in</span><select data-bind="seed:${s.id}:setup">${sceneOptions(s.setup, tr('Noch offen'))}</select></label><label class="field"><span>Aufgelöst in</span><select data-bind="seed:${s.id}:payoff">${sceneOptions(s.payoff, tr('Noch offen'))}</select></label>${area(`seed:${s.id}:note`, s.note, { placeholder: tr('Notiz') })}</div>`)}
      ${seeds.length ? '' : html`<div class="empty"><h2>Noch keine Andeutung</h2><p>Merke dir hier, was du früh zeigst und später auflöst: die Waffe an der Wand, das Hinken, die klemmende Tür.</p></div>`}</div>`);
}

act('seed-hot', ({ id }) => { hot = hot === id ? '' : id; draw(); });
act('seed-new', () => { const id = uid('a'); commit('Andeutung anlegen', (p) => p.seeds.unshift({ id, title: tr('Neue Andeutung'), setup: '', payoff: '', note: '' }), { quiet: true }); hot = id; emit({}); root.querySelector(`[data-bind="seed:${id}:title"]`)?.select(); });
act('seed-delete', ({ id }) => commit('Andeutung löschen', (p) => { p.seeds = p.seeds.filter((s) => s.id !== id); }));

export default {
  title: tr('Andeutungen'), books: true,
  tools: () => html`<button type="button" class="chip" data-act="seed-new">${icon('plus')}Andeutung</button>`,
  render(el) { root = el; el.innerHTML = '<div class="seeds"></div>'; draw(); this.sizer = new ResizeObserver(() => draw()); this.sizer.observe(el); },
  update: draw,
  destroy() { this.sizer?.disconnect(); hot = ''; },
};
export { ui };
