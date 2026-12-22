// Outline: acts, chapters and scenes in reading order.

import { $, html, num, plural, sum, tr, uid } from '../lib.js';
import { act, ask, dragScenes, openDialog, redraw, toast } from '../shell.js';
import { icon } from '../icons.js';
import { STATUS } from '../schema.js';
import { chapter, commit, db, emit, expert, placeScene, removeScene, ui } from '../store.js';
import { S, firstName, name, words } from '../story.js';
import { face, options, pick, sceneNo } from '../parts.js';
import { fmtDate } from '../lib.js';
import { writeButton } from '../google.js';

let root;

const row = (s) => {
  const { byId } = S();
  return html`<li class="srow ${ui.sel?.id === s.id ? 'sel' : ''}" draggable="true" data-drag="${s.id}">
    <span class="grip" aria-hidden="true">${icon('grip-vertical')}</span><span class="nr">${sceneNo(s)}</span>
    <button type="button" class="stitle" data-act="select" data-kind="scene" data-id="${s.id}"><b>${s.title}</b><span>${s.summary || tr('Noch ohne Beschreibung')}</span></button>
    <span class="spov" title="${s.pov ? tr('Perspektive: ') + name(s.pov) : tr('Noch keine Perspektive')}">${face(byId.get(s.pov), 'xs')}<span>${s.pov ? firstName(byId.get(s.pov)) : tr('offen')}</span></span>
    <span class="splace"><span>${s.place ? name(s.place) : tr('ohne Ort')}</span><small>${fmtDate(s.when, { year: !(s.when || '').startsWith(S().mainYear + '-') })}</small></span>
    <span class="sthreads">${!expert() ? '' : s.threads.map((t) => { const x = db.p.threads.find((y) => y.id === t); return x ? html`<i style="background:${x.color}" title="${x.title}"></i>` : ''; })}</span>
    <span class="swords">${s.words ? num(s.words) : ''}</span>
    <span class="sstat st-${s.status}">${pick(`scene:${s.id}:status`, Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.name])), s.status, undefined, tr('Stand'))}</span></li>`;
};

const block = (c) => {
  const { inChapter, chapterNo } = S();
  const list = inChapter.get(c.id), w = words(list);
  return html`<section class="chapter" data-chapter="${c.id}"><header><span class="cno">${chapterNo.get(c.id)}</span><input class="ctitle" data-bind="chapter:${c.id}:title" value="${c.title}" aria-label="Kapiteltitel" autocomplete="off">
    ${writeButton(c)}<span class="cwords" title="Wörter und Ziel"><b>${num(w)}</b> von ${num(c.target)}<i style="--p:${Math.min(100, (w / (c.target || 1)) * 100)}%"></i></span>
    <button type="button" class="ib" data-act="chapter-menu" data-id="${c.id}" aria-label="Kapitel bearbeiten">${icon('ellipsis')}</button></header>
    <ol>${list.map(row)}</ol><button type="button" class="addrow" data-act="new-scene" data-chapter="${c.id}">${icon('plus')}Szene hinzufügen</button></section>`;
};

function draw() {
  const { shownChapters, shown } = S();
  const acts = [...new Set(shownChapters.map((c) => c.act))];
  redraw(root.firstElementChild, html`${!expert() ? html`<section class="act">${shownChapters.map(block)}</section>` : acts.map((a) => { const list = shownChapters.filter((c) => c.act === a); return html`<section class="act"><h2>${a}. Akt<span>${plural(sum(list, (c) => S().inChapter.get(c.id).length), tr('Szene'), tr('Szenen'))}</span></h2>${list.map(block)}</section>`; })}
    ${shownChapters.length ? '' : html`<div class="empty"><h2>Noch kein Kapitel</h2><p>Lege ein Kapitel an oder füge eine fertige Gliederung ein.</p></div>`}
    <div class="after-list"><button type="button" class="btn quiet" data-act="new-chapter">${icon('plus')}Kapitel hinzufügen</button><button type="button" class="btn quiet" data-act="paste-outline">${icon('list-tree')}Gliederung einfügen</button><p class="soft">${plural(shown.length, tr('Szene'), tr('Szenen'))}, ${plural(words(shown), tr('Wort'), tr('Wörter'))}</p></div>`);
}

const bookId = () => (ui.book === 'all' ? db.p.books.at(-1).id : ui.book);
act('new-chapter', () => { const { shownChapters } = S(); commit('Kapitel anlegen', (p) => p.chapters.push({ id: uid('k'), book: bookId(), title: tr('Neues Kapitel'), act: shownChapters.at(-1)?.act || 1, target: 5000, doc: null })); });

act('paste-outline', () => {
  const { el, close } = openDialog(tr('Gliederung einfügen'), html`<p>Eine Zeile mit <code>#</code> wird ein Kapitel, jede andere Zeile eine Szene darin. Text nach einem Doppelpunkt wird zur Beschreibung.</p><textarea id="outline" rows="10" placeholder="# Ankunft&#10;Am Hafen: Sie steigt als Letzte aus.&#10;Der falsche Koffer&#10;# Der Brief"></textarea>`, { foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="button" class="btn main" id="outline-go">Gliederung übernehmen</button>` });
  $('#outline-go', el).addEventListener('click', () => {
    const lines = $('#outline', el).value.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) { toast(tr('Füge zuerst einen Text ein.')); return; }
    let nc = 0, ns = 0;
    commit('Gliederung einfügen', (p) => {
      let c = S().shownChapters.at(-1);
      for (const l of lines) {
        if (l.startsWith('#')) { c = { id: uid('k'), book: bookId(), title: l.replace(/^#+\s*/, ''), act: c?.act || 1, target: 5000, doc: null }; p.chapters.push(c); nc++; continue; }
        if (!c) { c = { id: uid('k'), book: bookId(), title: tr('Kapitel 1'), act: 1, target: 5000, doc: null }; p.chapters.push(c); nc++; }
        const [title, ...rest] = l.replace(/^[-*•]\s*/, '').split(':');
        p.scenes.push({ id: uid('s'), chapter: c.id, title: title.trim(), summary: rest.join(':').trim(), when: '', place: '', pov: '', cast: [], items: [], threads: p.threads[0] ? [p.threads[0].id] : [], tension: 5, status: 'planned', words: 0, target: 1800, mood: {} });
        ns++;
      }
    }, { quiet: true });
    close();
    emit({});
    toast(tr`${plural(nc, tr('Kapitel'), tr('Kapitel'))} und ${plural(ns, tr('Szene'), tr('Szenen'))} angelegt.`);
  });
});

act('chapter-menu', ({ id }) => {
  const c = chapter(id);
  const { el, close } = openDialog(c.title, html`<div class="two"><label class="field" ${expert() ? '' : 'hidden'}><span>Akt</span><select id="ch-act">${options({ 1: tr('1. Akt'), 2: tr('2. Akt'), 3: tr('3. Akt'), 4: tr('4. Akt'), 5: tr('5. Akt') }, String(c.act))}</select></label><label class="field"><span>Ziel in Wörtern</span><input id="ch-target" inputmode="numeric" value="${c.target}"></label></div>
    <label class="field" ${db.p.books.length > 1 ? '' : 'hidden'}><span>Band</span><select id="ch-book">${options(Object.fromEntries(db.p.books.map((b) => [b.id, b.title])), c.book)}</select></label>
    <div class="btnrow"><button type="button" class="btn quiet" data-by="-1">${icon('arrow-up')}Nach vorn</button><button type="button" class="btn quiet" data-by="1">${icon('arrow-down')}Nach hinten</button><button type="button" class="btn quiet" data-act="doc-link" data-id="${id}" data-close>${icon('link-2')}Google Doc verknüpfen</button><button type="button" class="btn quiet danger" id="ch-del">${icon('trash-2')}Kapitel löschen</button></div>`,
  { cls: 'small', foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="button" class="btn main" id="ch-ok">Übernehmen</button>` });
  $('#ch-ok', el).addEventListener('click', () => { const v = { act: Number($('#ch-act', el).value), target: Number($('#ch-target', el).value.replace(/\D/g, '')) || 0, book: $('#ch-book', el).value }; commit('Kapitel ändern', () => Object.assign(chapter(id), v), { quiet: true }); close(); emit({}); });
  el.querySelectorAll('[data-by]').forEach((b) => b.addEventListener('click', () => { commit('Kapitel verschieben', (p) => { const list = p.chapters.filter((x) => x.book === c.book), t = list[list.indexOf(chapter(id)) + Number(b.dataset.by)]; if (!t) return; const i = p.chapters.findIndex((x) => x.id === id), j = p.chapters.indexOf(t); [p.chapters[i], p.chapters[j]] = [p.chapters[j], p.chapters[i]]; }); }));
  $('#ch-del', el).addEventListener('click', async () => {
    close();
    const list = S().inChapter.get(id);
    if (!(await ask({ title: tr`Kapitel „${c.title}“ löschen?`, text: list.length ? tr`Damit verschwinden auch ${plural(list.length, tr('Szene'), tr('Szenen'))}. Auch ihre Texte sind dann hier weg. In einem Google Doc blieben sie stehen.` : tr('Du kannst das Löschen rückgängig machen.'), yes: tr('Löschen'), danger: true }))) return;
    ui.sel = null;
    commit('Kapitel löschen', (p) => { for (const s of list) removeScene(p, s.id); p.chapters = p.chapters.filter((x) => x.id !== id); });
  });
});

export default {
  title: tr('Kapitel und Szenen'), books: true,
  tools: () => '',
  render(el) { root = el; el.innerHTML = '<div class="outline"></div>'; dragScenes(el, (d) => commit('Szene verschieben', (p) => placeScene(p, d.id, d))); draw(); },
  update: draw,
};
