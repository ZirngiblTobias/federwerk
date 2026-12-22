// Plot grid: threads as rows, chapters as columns, scenes as cards.

import { html, plural, short, tr, uid } from '../lib.js';
import { act, ask, dragScenes, redraw } from '../shell.js';
import { icon } from '../icons.js';
import { STATUS, THREAD_COLORS } from '../schema.js';
import { commit, db, placeScene, thread, ui } from '../store.js';
import { S } from '../story.js';
import { faces, sceneNo } from '../parts.js';

let root;

const card = (s) => html`<div role="button" tabindex="0" class="pcard ${ui.sel?.id === s.id ? 'sel' : ''}" draggable="true" data-drag="${s.id}" data-act="select" data-kind="scene" data-id="${s.id}"><b>${sceneNo(s)}. ${s.title}</b><span>${short(s.summary, 84)}</span><em>${faces(s.cast, 4)}<i class="st st-${s.status}" title="${STATUS[s.status].name}"></i></em></div>`;
const ghost = (s) => html`<button type="button" class="pghost" data-act="select" data-kind="scene" data-id="${s.id}" title="Läuft hier mit">${sceneNo(s)}. ${s.title}</button>`;

function draw() {
  const { shownChapters, inChapter, chapterNo, shown } = S();
  const threads = db.p.threads;
  redraw(root.firstElementChild, html`<div class="pgrid" style="--n:${shownChapters.length}" data-scroll="grid">
    <div class="pcorner"></div>${shownChapters.map((c, i) => html`<div class="phead ${i && shownChapters[i - 1].act !== c.act ? 'newact' : ''}"><span>${chapterNo.get(c.id)}</span><b>${c.title}</b></div>`)}
    ${threads.map((t) => html`<div class="prowhead" style="--t:${t.color}"><button type="button" class="tdot" data-act="thread-color" data-id="${t.id}" aria-label="Farbe wechseln" title="Farbe wechseln"></button><textarea rows="1" data-bind="thread:${t.id}:title" aria-label="Name des Handlungsstrangs">${t.title}</textarea><textarea rows="1" class="soft" data-bind="thread:${t.id}:note" placeholder="Worum geht es in diesem Strang?" aria-label="Notiz zum Strang">${t.note}</textarea><small>${plural(shown.filter((s) => s.threads.includes(t.id)).length, tr('Szene'), tr('Szenen'))}</small><button type="button" class="ib sm" data-act="thread-delete" data-id="${t.id}" aria-label="Strang löschen">${icon('trash-2')}</button></div>
      ${shownChapters.map((c) => { const list = inChapter.get(c.id); return html`<div class="pcell" style="--t:${t.color}" data-chapter="${c.id}" data-thread="${t.id}">${list.filter((s) => s.threads.includes(t.id)).map((s) => (s.threads[0] === t.id ? card(s) : ghost(s)))}<button type="button" class="padd" data-act="new-scene" data-chapter="${c.id}" data-thread="${t.id}" aria-label="Szene in ${c.title} für ${t.title}">${icon('plus')}</button></div>`; })}`)}
    <div class="prowhead add"><button type="button" class="btn quiet" data-act="thread-new">${icon('plus')}Handlungsstrang</button></div></div>`);
}

act('thread-new', () => commit('Handlungsstrang anlegen', (p) => p.threads.push({ id: uid('t'), title: tr('Neuer Strang'), color: THREAD_COLORS[p.threads.length % THREAD_COLORS.length], note: '' })));
act('thread-color', ({ id }) => commit('Farbe ändern', () => { const t = thread(id); t.color = THREAD_COLORS[(THREAD_COLORS.indexOf(t.color) + 1) % THREAD_COLORS.length]; }));
act('thread-delete', async ({ id }) => {
  const t = thread(id), n = db.p.scenes.filter((s) => s.threads.includes(id)).length;
  if (n && !(await ask({ title: tr`„${t.title}“ löschen?`, text: tr`${plural(n, tr('Szene verliert'), tr('Szenen verlieren'))} damit diesen Strang. Die Szenen selbst bleiben erhalten.`, yes: tr('Löschen'), danger: true }))) return;
  commit('Handlungsstrang löschen', (p) => { p.threads = p.threads.filter((x) => x.id !== id); for (const s of p.scenes) s.threads = s.threads.filter((x) => x !== id); });
});

export default {
  title: tr('Plotraster'), books: true, flush: true,
  tools: () => '',
  render(el) { root = el; el.innerHTML = '<div class="gridwrap"></div>'; dragScenes(el, (d) => commit('Szene verschieben', (p) => placeScene(p, d.id, d))); draw(); },
  update: draw,
};
