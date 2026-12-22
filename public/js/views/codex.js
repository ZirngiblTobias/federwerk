// Characters, places and everything else in the world, as browsable galleries.

import { html, low, norm, plural, raw, short, tr, trMany } from '../lib.js';
import { act, redraw, segmented } from '../shell.js';
import { icon } from '../icons.js';
import { RELATIONS, ROLES, TYPES } from '../schema.js';
import { db, emit, expert, ui } from '../store.js';
import { S, ofType, relationAt, relationsOf, scenesOf } from '../story.js';
import { face, faces } from '../parts.js';
import { vignetteInner } from '../art.js';

let root, type = 'character', q = '', tag = '';
const OTHER = { group: tr('Gruppen'), item: tr('Gegenstände'), lore: tr('Weltwissen'), note: tr('Notizen') };

const match = (e) => (!q || norm([e.name, ...(e.aliases || []), e.summary, e.job, e.text].join(' ')).includes(norm(q))) && (!tag || (e.tags || []).includes(tag));
const strip = (id) => { if (!expert()) return ''; const { shown } = S(); return html`<span class="ministrip" aria-hidden="true">${shown.map((s) => html`<i class="${s.cast.includes(id) || s.place === id || (s.items || []).includes(id) ? 'on' : ''}"></i>`)}</span>`; };
const yarns = (id) => { const n = {}; for (const r of relationsOf(id)) { const t = (relationAt(r, 1e9) || r).type; n[t] = (n[t] || 0) + 1; } return html`<span class="yarns">${Object.entries(RELATIONS).filter(([k]) => n[k]).map(([k, r]) => html`<i style="background:${r.color}" title="${n[k]} × ${r.name}">${n[k]}</i>`)}</span>`; };

function people() {
  const list = ofType('character').filter(match);
  return html`<div class="people">${Object.entries(ROLES).map(([k, r]) => { const mine = list.filter((c) => (c.role || 'extra') === k); return mine.length ? html`<section class="cast ${mine.length < 3 ? 'few' : ''}"><h2>${{ lead: tr('Hauptfiguren'), rival: trMany('Gegenspieler'), support: tr('Nebenfiguren'), extra: tr('Randfiguren') }[k]}</h2><div class="wall">${mine.map((c) => html`<a class="bio" href="#blatt-${c.id}" style="--c:${c.color}">${face(c, 'xl')}<b>${c.name}</b><span>${c.job}</span><p>${short(c.summary, 120)}</p>${yarns(c.id)}${strip(c.id)}</a>`)}</div></section>` : ''; })}</div>`;
}

function sights() {
  const all = ofType('place'), list = all.filter(match);
  const card = (p) => { const who = [...new Set(scenesOf(p.id).flatMap((s) => s.cast))]; return html`<a class="sight" href="#blatt-${p.id}">${p.image ? face(p, 'wide') : raw(`<svg class="wide" viewBox="0 18 100 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${vignetteInner(p.vignette)}</svg>`)}<b>${p.name}</b><p>${short(p.summary, 130)}</p><span class="sfoot">${plural(scenesOf(p.id).length, tr('Szene'), tr('Szenen'))}${faces(who, 5)}</span></a>`; };
  const roots = list.filter((p) => !p.parent || !list.some((x) => x.id === p.parent));
  const kids = (id) => list.filter((p) => p.parent === id);
  const single = roots.filter((p) => !kids(p.id).length);
  return html`${roots.filter((p) => kids(p.id).length).map((p) => html`<section class="region"><h2><a href="#blatt-${p.id}">${face(p, 'sm')}${p.name}</a></h2><p class="soft">${p.summary}</p><div class="sights">${kids(p.id).map(card)}</div></section>`)}
    ${single.length ? html`<section class="region">${roots.length > single.length ? html`<h2>Anderswo</h2>` : ''}<div class="sights">${single.map(card)}</div></section>` : ''}`;
}

const rest = (t) => html`<div class="entries">${ofType(t).filter(match).map((e) => html`<a class="entry" href="#blatt-${e.id}">${face(e, 'md')}<div><b>${e.name}</b><p>${short(e.summary || e.text, 170)}</p>${e.members?.length ? faces(e.members, 8) : ''}</div></a>`)}</div>`;

function draw() {
  const list = ofType(type), tags = [...new Set(list.flatMap((e) => e.tags || []))].sort();
  const hits = list.filter(match).length;
  redraw(root.firstElementChild, html`<div class="filter">${list.length > 5 ? html`<input type="search" id="codex-q" value="${q}" placeholder="${low(TYPES[type].many)} durchsuchen" aria-label="Durchsuchen">` : ''}${(expert() ? tags : []).map((t) => html`<button type="button" class="chip" data-act="codex-tag" data-tag="${t}" aria-pressed="${String(t === tag)}">${t}</button>`)}</div>
    ${!list.length ? html`<div class="empty"><h2>${{ character: tr('Noch keine Figuren'), place: tr('Noch keine Orte'), group: tr('Noch keine Gruppen'), item: tr('Noch keine Gegenstände'), lore: tr('Noch kein Weltwissen'), note: tr('Noch keine Notizen') }[type]}</h2><p>${{ character: tr('Beginne mit der Person, die in deiner Geschichte am meisten zu verlieren hat.'), place: tr('Wo spielt die erste Szene?'), group: tr('Familien, Banden, Behörden: Gruppen umranden ihre Mitglieder im Beziehungsnetz.'), item: tr('Dinge, die Bedeutung tragen oder den Besitzer wechseln.'), lore: tr('Regeln, Bräuche und Geschichte deiner Welt.'), note: tr('Recherche, Einfälle und offene Fragen.') }[type]}</p><button type="button" class="btn main" data-act="new-entity" data-type="${type}">${low(TYPES[type].one)} anlegen</button></div>`
      : !hits ? html`<div class="empty"><h2>Kein Treffer</h2><p>Ändere den Suchbegriff oder nimm den Filter heraus.</p></div>` : type === 'character' ? people() : type === 'place' ? sights() : rest(type)}`);
}

document.addEventListener('input', (e) => { if (e.target.id === 'codex-q') { q = e.target.value; draw(); } });
act('codex-tag', (d) => { tag = tag === d.tag ? '' : d.tag; draw(); });
act('codex-type', (d) => { ui.codex.type = type = d.value; q = tag = ''; emit({}); });

export const codex = (kind) => ({
  title: kind === 'other' ? tr('Lexikon') : TYPES[kind].many,
  tools: () => html`${kind === 'other' ? segmented('codex-type', OTHER, type, tr('Bereich')) : ''}<button type="button" class="chip" data-act="new-entity" data-type="${type}">${icon('plus')}${TYPES[type].one}</button>`,
  before() { type = kind === 'other' ? (OTHER[ui.codex.type] ? ui.codex.type : 'group') : kind; q = tag = ''; },
  render(el) { root = el; el.innerHTML = '<div class="codex"></div>'; draw(); },
  update: draw,
});
export { db };
