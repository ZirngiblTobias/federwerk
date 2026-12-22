// Writing progress: the book as a block of chapters, words per day, goals.

import { $, clamp, fmtDay, html, num, plural, sum, today, tr } from '../lib.js';
import { act, redraw, toast } from '../shell.js';
import { STATUS } from '../schema.js';
import { canEdit, commit, db } from '../store.js';
import { S, words } from '../story.js';
import { field, text } from '../parts.js';

let root;
const DAYS = 42;

function draw() {
  const { shown, shownChapters, inChapter, chapterNo } = S();
  const total = words(shown), goals = db.p.goals;
  const log = new Map(db.p.log.map((l) => [l.date, l.words]));
  const days = Array.from({ length: DAYS }, (_, i) => ({ date: today(i - DAYS + 1), words: log.get(today(i - DAYS + 1)) || 0 }));
  const top = Math.max(goals.daily * 1.25, ...days.map((d) => d.words), 1);
  const active = days.filter((d) => d.words);
  const mean = active.length ? sum(active, (d) => d.words) / active.length : 0;
  let streak = 0;
  for (let i = log.get(today()) ? 0 : 1; log.get(today(-i)); i++) streak++;
  const left = Math.max(0, goals.words - total);
  const until = goals.deadline ? Math.ceil((new Date(goals.deadline + 'T12:00') - new Date(today() + 'T12:00')) / 86400000) : 0;
  const pace = sum(days.slice(-28), (d) => d.words) / 28;
  const tallest = Math.max(...shownChapters.map((c) => Math.max(c.target, words(inChapter.get(c.id)))), 1);
  const states = Object.entries(STATUS).map(([k, v]) => ({ k, v, n: shown.filter((s) => s.status === k).length }));
  redraw(root.firstElementChild, html`
    <section class="bookblock"><header><h2>${num(total)} von ${num(goals.words)} Wörtern</h2><p class="soft">Das sind ${plural(Math.round(total / 250), tr('Normseite'), tr('Normseiten'))} und ${Math.round((total / (goals.words || 1)) * 100)} Prozent.</p></header>
      <div class="block">${shownChapters.map((c) => { const w = words(inChapter.get(c.id)); return html`<a href="#kapitel" title="${c.title}: ${num(w)} von ${num(c.target)} Wörtern"><span class="col" style="height:${(Math.max(c.target, w) / tallest) * 100}%"><i style="height:${clamp((w / Math.max(c.target, w, 1)) * 100, 0, 100)}%"></i></span><b>${chapterNo.get(c.id)}</b></a>`; })}</div></section>
    <section class="facts">${[[num(mean), tr('Wörter an einem Schreibtag')], [plural(streak, tr('Tag'), tr('Tage')), tr('in Folge geschrieben')], [until > 0 ? num(left / until) : '–', until > 0 ? tr`Wörter pro Tag bis zum ${fmtDay(goals.deadline)}` : tr('Wörter pro Tag, sobald ein Termin feststeht')], [pace > 0 && left ? fmtDay(today(Math.ceil(left / pace))) : '–', tr('fertig, wenn es so weitergeht')]].map(([a, b]) => html`<div><b>${a}</b><span>${b}</span></div>`)}</section>
    <section class="daily"><div><h2>Die letzten sechs Wochen</h2><p class="soft">Die gestrichelte Linie ist dein Tagesziel von ${plural(goals.daily, tr('Wort'), tr('Wörtern'))}.</p></div><div class="bars" style="--goal:${(goals.daily / top) * 100}%">${days.map((d) => html`<span class="${d.words >= goals.daily ? 'hit' : ''}" title="${fmtDay(d.date, { year: false })}: ${plural(d.words, tr('Wort'), tr('Wörter'))}"><i style="height:${(d.words / top) * 100}%"></i></span>`)}</div><div class="axis"><span>${fmtDay(days[0].date, { year: false })}</span><span>heute</span></div>
      <form id="log-form" class="logform" ${canEdit() ? '' : 'hidden'}><label class="field"><span>Heute geschrieben</span><input id="log-words" inputmode="numeric" value="${log.get(today()) || ''}" placeholder="0"></label><button type="submit" class="btn quiet">Eintragen</button></form></section>
    <section class="states"><h2>Stand der Szenen</h2><div class="stack">${states.filter((s) => s.n).map((s) => html`<span class="st-${s.k}" style="flex:${s.n}"><b>${s.n}</b>${s.v.name}</span>`)}</div></section>
    <section class="goals"><h2>Ziele</h2><div class="three">${field(tr('Umfang in Wörtern'), text('project:x:goals.words', goals.words, { as: 'number' }))}${field(tr('Tagesziel'), text('project:x:goals.daily', goals.daily, { as: 'number' }))}${field(tr('Fertig bis'), text('project:x:goals.deadline', goals.deadline, { type: 'date' }))}</div></section>`);
}

export default {
  title: tr('Fortschritt'), books: true, tools: () => '',
  render(el) {
    root = el;
    el.innerHTML = '<div class="progress"></div>';
    draw();
    el.addEventListener('submit', (ev) => { if (ev.target.id !== 'log-form') return; ev.preventDefault(); const n = Number($('#log-words', el).value.replace(/\D/g, '')) || 0; commit('Wörter eintragen', (p) => { p.log = p.log.filter((l) => l.date !== today()); if (n) p.log.push({ date: today(), words: n }); }); toast(n ? tr`${num(n)} Wörter für heute eingetragen.` : tr('Eintrag für heute entfernt.')); });
  },
  update: draw,
};
export { act };
