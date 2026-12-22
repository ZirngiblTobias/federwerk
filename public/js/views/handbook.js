// The handbook: everything the tour explains, to read and to search.

import { $, html, norm, tr } from '../lib.js';
import { act, redraw } from '../shell.js';
import { icon } from '../icons.js';
import { GUIDE, applies, chapterOf, moreOf } from '../guide.js';
import { expert, prefs, ui } from '../store.js';
import { edition } from '../privacy.js';
import { about, stepsOf } from '../tour.js';

let root, q = '', all = false;
/** Chapters for this mode, or every chapter if asked for. The demo also shows what a server adds. */
const visible = () => GUIDE.filter((c) => c.only !== 'simple' ? all || expert() || c.only !== 'expert' : !expert() || all);
const tags = (x) => html`${x.only === 'expert' ? html`<i class="tag">Expertenmodus</i>` : x.only === 'simple' ? html`<i class="tag">Einfacher Modus</i>` : ''}${TAGS[x.where]?.[edition()] ? html`<i class="tag">${TAGS[x.where][edition()]}</i>` : ''}`;
const TAGS = { full: { demo: tr('Programm und Server') }, team: { demo: tr('Server-Version'), solo: tr('Server-Version') }, admin: { server: tr('Verwaltung') } };
/** The demo also mentions what the full versions can do. */
const here = (s) => applies({ where: s.where }, about()) || (edition() === 'demo' && ['full', 'team'].includes(s.where) && !['.set-ai', '#saved'].includes(s.at));
const steps = (c) => (c.steps || []).filter((s) => s.at && (all || !s.only || (s.only === 'expert') === expert()) && here(s));

const article = (c) => html`<article><header><h2>${c.title}</h2>${tags(c)}</header><p class="lead">${c.lead}</p>
  ${stepsOf(c).length ? html`<button type="button" class="btn main" data-act="tour" data-id="${c.id}">${icon('compass')}Zeig es mir</button>` : c.route && !applies(c, about()) && c.only === 'expert' ? html`<p class="more">Dieser Bereich gehört zum Expertenmodus.<button type="button" class="link" data-act="mode" data-value="expert">Umschalten</button></p>` : ''}
  ${steps(c).length ? html`<dl>${steps(c).map((s) => html`<dt>${s.title}${s.only !== c.only ? tags({ only: s.only, where: s.where }) : tags({ where: s.where })}</dt><dd>${s.text}</dd>`)}</dl>` : ''}
  ${moreOf(c, about()).map(([t, x]) => html`<h3>${t}</h3><p>${x}</p>`)}
  ${c.keys ? html`<table class="keys"><tbody>${c.keys.map(([k, t]) => html`<tr><th><kbd>${k}</kbd></th><td>${t}</td></tr>`)}</tbody></table>` : ''}</article>`;

/** Every explanation that contains the search word. */
function hits() {
  const n = norm(q), out = [];
  for (const c of GUIDE) for (const [t, x, step] of [[c.title, c.lead], ...(c.steps || []).filter(here).map((s) => [s.title, s.text, s]), ...moreOf(c, about()).map(([t, x]) => [t, x]), ...(c.keys || []).map(([k, x]) => [x, k])]) if (norm(t + ' ' + x).includes(n)) out.push({ c, t, x, step });
  return out;
}

function draw() {
  const id = ui.param || 'start', c = chapterOf(id) || GUIDE[0], list = visible();
  redraw(root.firstElementChild, html`<nav class="toc" aria-label="Kapitel des Handbuchs"><input type="search" id="help-q" value="${q}" placeholder="Handbuch durchsuchen" aria-label="Handbuch durchsuchen"><ul>${list.map((x) => html`<li><a href="#hilfe-${x.id}" ${!q && x.id === c.id ? 'aria-current="page"' : ''}>${x.title}${prefs.seen?.[x.id] ? icon('check') : ''}</a></li>`)}</ul>
      ${expert() ? '' : html`<label class="check"><input type="checkbox" data-change="help-all" ${all ? 'checked' : ''}> Auch Expertenfunktionen</label>`}<button type="button" class="btn quiet wide" data-act="tour">${icon('compass')}Ganzer Rundgang</button></nav>
    <div class="leaf">${q.trim() ? html`<h2>${hits().length ? tr`Gefunden für „${q}“` : tr('Nichts gefunden')}</h2>${hits().length ? html`<dl>${hits().slice(0, 40).map((h) => html`<dt><a href="#hilfe-${h.c.id}" data-act="help-open">${h.c.title === h.t ? h.t : `${h.c.title}: ${h.t}`}</a></dt><dd>${h.x}</dd>`)}</dl>` : html`<p>Versuch es mit einem anderen Wort, zum Beispiel „Faden“, „Backup“ oder „Kalender“.</p>`}` : article(c)}</div>`);
}

document.addEventListener('input', (ev) => { if (ev.target.id === 'help-q') { q = ev.target.value; draw(); } });
act('help-all', (d) => { all = !!d.value; draw(); });
act('help-open', () => { q = ''; setTimeout(draw, 0); });

export default { title: tr('Handbuch'), tools: () => '', render(el) { root = el; el.innerHTML = '<div class="handbook"></div>'; draw(); $('.toc [aria-current]', el)?.scrollIntoView({ block: 'nearest' }); }, update: draw, destroy() { q = ''; } };
