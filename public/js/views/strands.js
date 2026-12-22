// Story strands: every character is a line that runs through the scenes and
// meets others at places. The matrix shows the same data as a table to edit.

import { dateValue, esc, fmtDate, html, raw, short, tr } from '../lib.js';
import { act, redraw, segmented } from '../shell.js';
import { commit, db, emit, entity, saveView, scene, ui } from '../store.js';
import { S, firstName, ofType } from '../story.js';
import { face, faceInner, sceneNo } from '../parts.js';
import { ROLES } from '../schema.js';

let root;

function columns() {
  const list = [...S().shown];
  if (ui.strands.order === 'time') return list.filter((s) => dateValue(s.when) !== null).sort((a, b) => dateValue(a.when) - dateValue(b.when));
  return list;
}

/** Header groups: chapters in reading order, months in time order. */
function groups(cols) {
  const out = [];
  for (const s of cols) {
    const key = ui.strands.order === 'time' ? fmtDate(s.when, { time: false }).replace(/^\d+\. /, '') : s.chapter;
    if (out.at(-1)?.key === key) out.at(-1).n++;
    else out.push({ key, n: 1, title: ui.strands.order === 'time' ? key : `${S().chapterNo.get(s.chapter)}. ${S().chapterOf.get(s.chapter).title}` });
  }
  return out;
}

const head = (cols, W) => html`<div class="shead" style="width:${cols.length * W}px"><div class="sgroups">${groups(cols).map((g) => html`<span style="width:${g.n * W}px" title="${g.title}">${g.title}</span>`)}</div><div class="scols">${cols.map((s) => html`<button type="button" style="width:${W}px" class="${ui.sel?.id === s.id ? 'sel' : ''} ${s.flashback ? 'flash' : ''}" data-act="select" data-kind="scene" data-id="${s.id}" title="${s.summary}"><b>${sceneNo(s)}</b>${s.title}</button>`)}</div></div>`;

function threadsView() {
  const phone = root.clientWidth < 700;
  const W = 92, SIDE = phone ? 104 : 196;
  const cols = columns();
  const cast = ofType('character').map((c) => ({ c, on: cols.map((s) => s.cast.includes(c.id)) })).filter((x) => x.on.some(Boolean));
  if (!cols.length || !cast.length) return html`<div class="empty"><h2>Noch keine Fäden</h2><p>Sobald Szenen einen Ort und eine Besetzung haben, läuft hier jede Figur als Faden durch die Geschichte.</p><button type="button" class="btn main" data-act="new-scene">Szene anlegen</button></div>`;
  const NONE = '-';
  const rank = new Map([...cast].sort((a, b) => a.on.indexOf(true) - b.on.indexOf(true) || ROLES[a.c.role].rank - ROLES[b.c.role].rank).map((x, i) => [x.c.id, i]));

  // Where is everyone in each column? Between scenes a character rests where last seen.
  for (const x of cast) {
    x.first = x.on.indexOf(true);
    x.last = x.on.lastIndexOf(true);
    x.at = cols.map((s, i) => {
      if (i < x.first || i > x.last) return null;
      if (x.on[i]) return s.place || NONE;
      let k = i;
      while (k >= x.first && !(x.on[k] && !cols[k].flashback)) k--;
      if (k < x.first) { k = i; while (!x.on[k]) k--; }
      return cols[k].place || NONE;
    });
  }
  const lanes = [...new Set(cols.flatMap((s, i) => cast.filter((x) => x.on[i]).map((x) => x.at[i])))].map((id) => ({ id, e: entity(id) }));
  const ON = 17, OFF = 8, PAD = 15;
  for (const l of lanes) {
    l.slots = cols.map((_, i) => {
      const here = cast.filter((x) => x.at[i] === l.id).sort((a, b) => b.on[i] - a.on[i] || rank.get(a.c.id) - rank.get(b.c.id));
      let y = PAD;
      const list = here.map((x) => { const p = x.on[i] ? ON : OFF; const row = { x, y: y + p / 2 }; y += p; return row; });
      return { list, h: y + PAD };
    });
    l.h = Math.max(54, ...l.slots.map((s) => s.h));
  }
  let top = 0;
  for (const l of lanes) { l.y = top; top += l.h; }
  for (const x of cast) x.y = cols.map(() => null);
  for (const l of lanes) l.slots.forEach((s, i) => { const shift = (l.h - s.h) / 2; s.list.forEach((r) => { r.x.y[i] = l.y + r.y + (s.list.some((q) => q.x.on[i]) ? Math.min(shift, 14) : shift); }); });

  const X = (i) => i * W + W / 2;
  const chosen = ui.sel?.kind === 'entity' && cast.some((x) => x.c.id === ui.sel.id) ? ui.sel.id : null;
  const lines = cast.map((x) => {
    let d = '';
    for (let i = x.first; i < x.last; i++) {
      const a = X(i), b = X(i + 1), w = x.on[i] && x.on[i + 1] ? 5 : x.on[i] || x.on[i + 1] ? 3.2 : 1.7;
      d += `<path d="M${a} ${x.y[i].toFixed(1)}C${a + W * 0.45} ${x.y[i].toFixed(1)} ${b - W * 0.45} ${x.y[i + 1].toFixed(1)} ${b} ${x.y[i + 1].toFixed(1)}" stroke-width="${w}" ${w < 2 ? 'stroke-dasharray="2 6"' : ''}/>`;
    }
    return `<g class="strand ${chosen && chosen !== x.c.id ? 'dim' : ''} ${chosen === x.c.id ? 'sel' : ''}" style="--c:${esc(x.c.color)}" data-act="select" data-kind="entity" data-id="${esc(x.c.id)}"><title>${esc(x.c.name)}</title>${d}</g>`;
  }).join('');
  const knots = cols.map((s, i) => {
    const mine = cast.filter((x) => x.on[i]);
    if (!mine.length) return '';
    const ys = mine.map((x) => x.y[i]), a = Math.min(...ys), b = Math.max(...ys);
    return `<g class="meet ${ui.sel?.id === s.id ? 'sel' : ''} ${s.flashback ? 'flash' : ''}" data-act="select" data-kind="scene" data-id="${esc(s.id)}"><title>${esc(`${sceneNo(s)}. ${s.title}`)}</title><rect x="${X(i) - 11}" y="${a - 11}" width="22" height="${b - a + 22}" rx="11"/>${mine.map((x) => `<circle cx="${X(i)}" cy="${x.y[i]}" r="6" style="--c:${esc(x.c.color)}" class="${chosen && chosen !== x.c.id ? 'dim' : ''}"/>${s.pov === x.c.id ? `<circle class="pov" cx="${X(i)}" cy="${x.y[i]}" r="2.400"/>` : ''}`).join('')}</g>`;
  }).join('');
  const heads = cast.map((x) => `<g class="shead-face ${chosen && chosen !== x.c.id ? 'dim' : ''}" transform="translate(${X(x.first) - 31} ${x.y[x.first]})" data-act="select" data-kind="entity" data-id="${esc(x.c.id)}" style="--c:${esc(x.c.color)}"><title>${esc(x.c.name)}</title><path d="M12 0H22"/><circle r="13.500"/><g clip-path="url(#strand-cut)" transform="translate(-11.500 -11.500) scale(.23)">${faceInner(x.c)}</g></g>`).join('');

  return html`<div class="castbar" data-scroll="castbar">${cast.map((x) => html`<button type="button" class="${chosen === x.c.id ? 'sel' : ''}" style="--c:${x.c.color}" data-act="${chosen === x.c.id ? 'deselect' : 'select'}" data-kind="entity" data-id="${x.c.id}">${face(x.c, 'xs')}<span>${firstName(x.c)}</span></button>`)}</div>
    <div class="sgrid" data-scroll="strands" style="--side:${SIDE}px"><div class="corner"></div>${head(cols, W)}
      <div class="slanes">${lanes.map((l) => html`<button type="button" style="height:${l.h}px" ${l.e ? html`data-act="select" data-kind="entity" data-id="${l.id}"` : 'disabled'}>${l.e ? face(l.e, 'md') : ''}<span>${l.e ? l.e.name : tr('Ohne Ort')}</span></button>`)}</div>
      <svg width="${cols.length * W}" height="${top}" aria-label="Erzählfäden"><defs><clipPath id="strand-cut"><circle cx="50" cy="50" r="50"/></clipPath></defs>
        ${raw(lanes.map((l, i) => `<rect class="lane ${i % 2 ? 'odd' : ''}" y="${l.y}" width="${cols.length * W}" height="${l.h}"/>`).join('') + (ui.sel?.kind === 'scene' && cols.some((s) => s.id === ui.sel.id) ? `<rect class="mark" x="${cols.findIndex((s) => s.id === ui.sel.id) * W}" width="${W}" height="${top}"/>` : '') + lines + knots + heads)}</svg></div>`;
}

function matrixView() {
  const phone = root.clientWidth < 700;
  const W = phone ? 78 : 92;
  const cols = columns();
  if (!cols.length) return html`<div class="empty"><h2>Noch keine Szenen</h2><p>Lege Szenen an, dann kannst du hier mit einem Klick festlegen, wer dabei ist.</p><button type="button" class="btn main" data-act="new-scene">Szene anlegen</button></div>`;
  const rows = (type) => ofType(type).map((e) => { const n = cols.filter((s) => (type === 'place' ? s.place === e.id : s.cast.includes(e.id))).length; return html`<div class="mrow"><button type="button" class="mname" data-act="select" data-kind="entity" data-id="${e.id}">${face(e, 'sm')}<span>${e.name}</span><i>${n}</i></button>${cols.map((s) => { const on = type === 'place' ? s.place === e.id : s.cast.includes(e.id); return html`<button type="button" class="cell ${on ? 'on' : ''} ${s.pov === e.id ? 'pov' : ''}" style="width:${W}px;--c:${e.color || 'var(--water)'}" data-act="matrix" data-kind="${type}" data-id="${e.id}" data-scene="${s.id}" aria-pressed="${String(on)}" aria-label="${e.name} in Szene ${sceneNo(s)}"></button>`; })}</div>`; });
  return html`<div class="sgrid matrix" data-scroll="strands" style="--side:${phone ? 128 : 230}px"><div class="corner"></div>${head(cols, W)}<div class="mbody" style="width:${cols.length * W + (phone ? 128 : 230)}px">${rows('character')}<div class="mgap">Orte</div>${rows('place')}</div></div>`;
}

act('strands-mode', (d) => { ui.strands.mode = d.value; saveView(); emit({}); });
act('strands-order', (d) => { ui.strands.order = d.value; saveView(); emit({}); });
act('matrix', (d) => commit('Besetzung ändern', () => {
  const s = scene(d.scene);
  if (d.kind === 'place') { s.place = s.place === d.id ? '' : d.id; return; }
  if (!s.cast.includes(d.id)) s.cast.push(d.id); else if (s.pov !== d.id) s.cast = s.cast.filter((x) => x !== d.id); else { s.pov = ''; s.cast = s.cast.filter((x) => x !== d.id); }
}));

export default {
  title: tr('Erzählfäden'), flush: true,
  tools: () => html`${segmented('strands-mode', { threads: tr('Fäden'), matrix: tr('Matrix') }, ui.strands.mode, tr('Darstellung'))}${segmented('strands-order', { told: tr('Wie erzählt'), time: tr('Wie geschehen') }, ui.strands.order, tr('Reihenfolge'))}`,
  render(el) { root = el; el.innerHTML = '<div class="strands"></div>'; this.update(); this.sizer = new ResizeObserver(() => this.update()); this.sizer.observe(el); },
  update() { redraw(root.firstElementChild, ui.strands.mode === 'matrix' ? matrixView() : threadsView()); },
  destroy() { this.sizer?.disconnect(); },
};
export { db, short };
