// Story arc: tension per scene, fortunes of single characters and the beats
// of a plot template.

import { $, clamp, esc, html, plural, raw, tr } from '../lib.js';
import { act, redraw } from '../shell.js';
import { TEMPLATES } from '../schema.js';
import { commit, db, emit, saveView, scene, ui } from '../store.js';
import { S, beats, firstName, ofType } from '../story.js';
import { face, sceneNo, sceneOptions } from '../parts.js';

let root, drag = null;
const PAD = 26;

/** Smooth line through points without overshooting. */
function smooth(pts) {
  if (!pts.length) return '';
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], m = (a.x + b.x) / 2; d += `C${m.toFixed(1)} ${a.y.toFixed(1)} ${m.toFixed(1)} ${b.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`; }
  return d;
}

function chart() {
  const { shown, shownChapters, inChapter } = S();
  const n = shown.length;
  const W = Math.max(320, root.clientWidth - (root.clientWidth < 700 ? 32 : 64)), H = 330, T = 58, B = 40;
  const x = (i) => PAD + ((i + 0.5) / n) * (W - PAD * 2);
  const y = (v) => T + ((10 - v) / 9) * (H - T - B);
  const pts = shown.map((s, i) => ({ x: x(i), y: y(s.tension || 5), s }));
  const acts = [];
  let k = 0;
  for (const c of shownChapters) { const len = inChapter.get(c.id).length; if (acts.at(-1)?.act === c.act) acts.at(-1).n += len; else acts.push({ act: c.act, from: k, n: len }); k += len; }
  const bs = beats(), every = Math.ceil(24 / ((W - PAD * 2) / n));
  const by = (b) => (W < 620 ? (b.i % 2 ? 37 : 13) : 21);
  const line = smooth(pts);
  const bx = (b) => PAD + (b.at / 100) * (W - PAD * 2);
  return raw(`<svg id="arc-svg" width="${W}" height="${H}" aria-label="${tr('Spannungsbogen')}">
    ${acts.filter((a) => a.n).map((a, i) => { const l = x(a.from) - (x(1) - x(0)) / 2, r = x(a.from + a.n - 1) + (x(1) - x(0)) / 2; return `<rect class="actband ${i % 2 ? 'odd' : ''}" x="${n > 1 ? l : 0}" y="${T - 14}" width="${n > 1 ? r - l : W}" height="${H - T - B + 28}"/><text class="actname" x="${(n > 1 ? l : 0) + 10}" y="${H - B + 6}">${tr`${a.act}. Akt`}</text>`; }).join('')}
    <path class="area" d="${line}L${pts.at(-1).x} ${H - B + 14}L${pts[0].x} ${H - B + 14}Z"/>
    ${bs.map((b) => { const i = shown.findIndex((s) => s.id === b.scene); return `<g class="beat ${i < 0 ? 'open' : ''}"><title>${esc(`${b.i + 1}. ${b.name}`)}</title>${i >= 0 ? `<path d="M${bx(b)} ${by(b) + 11}C${bx(b)} ${by(b) + 25} ${x(i)} ${Math.max(42, pts[i].y - 34)} ${x(i)} ${pts[i].y - 9}"/>` : ''}<circle cx="${bx(b)}" cy="${by(b)}" r="11"/><text x="${bx(b)}" y="${by(b) + 5}" text-anchor="middle">${b.i + 1}</text></g>`; }).join('')}
    <path class="arcline" d="${line}"/><path class="arctwist" d="${line}"/>
    ${pts.map((p, i) => `<g class="arcdot ${ui.sel?.id === p.s.id ? 'sel' : ''}" data-scene="${esc(p.s.id)}" tabindex="0" role="slider" aria-label="${esc(tr`Spannung in Szene ${sceneNo(p.s)}, ${p.s.title}`)}" aria-valuemin="1" aria-valuemax="10" aria-valuenow="${p.s.tension}"><title>${esc(`${sceneNo(p.s)}. ${p.s.title}`)}</title><circle class="grab" cx="${p.x}" cy="${p.y}" r="17"/><circle class="dot" cx="${p.x}" cy="${p.y}" r="7"/><text x="${p.x}" y="${H - 8}" text-anchor="middle">${i % every ? '' : sceneNo(p.s)}</text></g>`).join('')}</svg>`);
}

function fortunes() {
  const { shown, byId } = S();
  const n = shown.length;
  const W = Math.max(320, root.clientWidth - (root.clientWidth < 700 ? 32 : 64)), H = 190;
  const x = (i) => PAD + ((i + 0.5) / n) * (W - PAD * 2), y = (v) => H / 2 - (v / 3) * (H / 2 - 24);
  const people = ui.curve.people.map((id) => byId.get(id)).filter(Boolean);
  const cast = ofType('character').filter((c) => shown.some((s) => s.cast.includes(c.id)));
  return html`<section class="fortunes"><h2>Wie es den Figuren geht</h2><div class="chips">${cast.map((c) => html`<button type="button" class="chip person" style="--t:${c.color}" data-act="curve-person" data-id="${c.id}" aria-pressed="${String(ui.curve.people.includes(c.id))}">${face(c, 'xs')}${firstName(c)}</button>`)}</div>
    ${people.length ? raw(`<svg id="mood-svg" width="${W}" height="${H}" aria-label="${tr('Verlauf')}"><path class="zero" d="M0 ${H / 2}H${W}"/><text class="soft" x="0" y="15">${tr('gut')}</text><text class="soft" x="0" y="${H - 5}">${tr('schlecht')}</text>${people.map((c) => { const pts = shown.map((s, i) => (s.cast.includes(c.id) && s.mood?.[c.id] !== undefined ? { x: x(i), y: y(s.mood[c.id]), s } : null)).filter(Boolean); return `<g class="mood" style="--c:${esc(c.color)}"><path d="${smooth(pts)}"/>${pts.map((p) => `<g data-mood="${esc(p.s.id)}" data-who="${esc(c.id)}"><title>${esc(tr`${c.name}, Szene ${sceneNo(p.s)}: ${p.s.title}`)}</title><circle class="grab" cx="${p.x}" cy="${p.y}" r="15"/><circle class="dot" cx="${p.x}" cy="${p.y}" r="6"/></g>`).join('')}${pts.length ? (pts.at(-1).x > W - 80 ? `<text x="${pts.at(-1).x + 6}" y="${pts.at(-1).y + (pts.at(-1).y < 40 ? 25 : -13)}" text-anchor="end">${esc(firstName(c))}</text>` : `<text x="${pts.at(-1).x + 11}" y="${pts.at(-1).y + 5}">${esc(firstName(c))}</text>`) : ''}</g>`; }).join('')}</svg>`) : html`<p class="soft">Wähle eine Figur, um ihren Verlauf zu sehen.</p>`}</section>`;
}

function draw() {
  const { shown, no } = S();
  const bs = beats();
  const n = shown.length;
  const base = n ? no.get(shown[0].id) : 1;
  redraw(root.firstElementChild, n ? html`${chart()}<p class="soft note">Ziehe einen Punkt nach oben oder unten, um die Spannung einer Szene zu ändern.</p>${fortunes()}
    <section class="beats"><header><h2>Struktur</h2><label class="inline"><span class="sr">Vorlage</span><select data-change="beat-template" data-edit>${Object.entries(TEMPLATES).map(([k, t]) => html`<option value="${k}" ${k === db.p.beats.template ? 'selected' : ''}>${t.name}</option>`)}</select></label></header>
      <ol>${bs.map((b) => { const want = clamp(Math.round((b.at / 100) * n + 0.5), 1, n); const is = b.scene && no.has(b.scene) ? no.get(b.scene) - base + 1 : 0; const off = is ? is - want : 0; return html`<li class="${is ? '' : 'open'}"><span class="bno">${b.i + 1}</span><div><b>${b.name}</b><p>${b.hint}</p></div><div class="bset"><select data-change="beat-scene" data-edit data-i="${b.i}" aria-label="Szene für ${b.name}">${sceneOptions(b.scene, tr('Noch keine Szene'))}</select><small>${is ? (Math.abs(off) <= 1 ? tr('Sitzt gut') : tr`${plural(Math.abs(off), tr('Szene'), tr('Szenen'))} ${off < 0 ? tr('früher') : tr('später')} als üblich`) : tr`Üblich um Szene ${want}`}</small></div></li>`; })}</ol></section>`
    : html`<div class="empty"><h2>Noch keine Szenen</h2><p>Der Spannungsbogen entsteht aus deinen Szenen.</p><button type="button" class="btn main" data-act="new-scene">Szene anlegen</button></div>`);
}

act('curve-person', ({ id }) => { const l = ui.curve.people; ui.curve.people = l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-4); saveView(); emit({}); });
act('beat-template', (d) => commit('Vorlage wechseln', (p) => { p.beats = { template: d.value, scenes: [] }; }));
act('beat-scene', (d) => commit('Szene zuordnen', (p) => { const list = beats().map((b) => b.scene); list[Number(d.i)] = d.value; p.beats.scenes = list; }));

export default {
  title: tr('Spannungsbogen'), books: true,
  tools: () => '',
  render(el) {
    root = el;
    el.innerHTML = '<div class="arc"></div>';
    draw();
    el.addEventListener('pointerdown', (ev) => {
      const g = ev.target.closest('.arcdot'), m = ev.target.closest('[data-mood]');
      if (!g && !m) return;
      ev.preventDefault();
      const svg = ev.target.closest('svg');
      drag = { svg, id: g?.dataset.scene || m.dataset.mood, who: m?.dataset.who, y: ev.clientY, moved: false, key: 'drag' + ev.timeStamp };
      el.setPointerCapture(ev.pointerId);
    });
    el.addEventListener('pointermove', (ev) => {
      if (!drag || (!drag.moved && Math.abs(ev.clientY - drag.y) < 4)) return;
      drag.moved = true;
      const r = (drag.who ? $('#mood-svg', el) : $('#arc-svg', el)).getBoundingClientRect(), py = ev.clientY - r.top;
      const s = scene(drag.id);
      if (drag.who) { const v = clamp(Math.round(((95 - py) / 71) * 3), -3, 3); if (v !== s.mood[drag.who]) commit('Verlauf ändern', () => { scene(drag.id).mood[drag.who] = v; }, { key: drag.key }); }
      else { const v = clamp(Math.round(10 - ((py - 58) / (330 - 58 - 40)) * 9), 1, 10); if (v !== s.tension) commit('Spannung ändern', () => { scene(drag.id).tension = v; }, { key: drag.key }); }
    });
    el.addEventListener('pointerup', () => { if (!drag) return; const d = drag; drag = null; if (!d.moved) { ui.sel = { kind: 'scene', id: d.id }; emit({}); } });
    el.addEventListener('keydown', (ev) => { const g = ev.target.closest('.arcdot'); if (!g) return; const by = { ArrowUp: 1, ArrowDown: -1 }[ev.key]; if (by) { ev.preventDefault(); const id = g.dataset.scene; commit('Spannung ändern', () => { const s = scene(id); s.tension = clamp(s.tension + by, 1, 10); }, { key: 'tension' + id }); $(`[data-scene="${CSS.escape(id)}"]`, el)?.focus(); } if (ev.key === 'Enter') { ui.sel = { kind: 'scene', id: g.dataset.scene }; emit({}); } });
    this.sizer = new ResizeObserver(() => draw());
    this.sizer.observe(el);
  },
  update: draw,
  destroy() { this.sizer?.disconnect(); drag = null; },
};
