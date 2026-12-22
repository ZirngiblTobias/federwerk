// Logic check: contradictions, loose ends and hints, each with a way to fix it.

import { html, plural, tr } from '../lib.js';
import { act, redraw } from '../shell.js';
import { icon } from '../icons.js';
import { commit, db, entity } from '../store.js';
import { S, checks, name } from '../story.js';
import { face, sceneNo } from '../parts.js';
import { aiButton } from '../ai.js';

let root;
const LEVELS = { error: [tr('Widersprüche'), tr('Das kann so nicht gewesen sein.')], warn: [tr('Offene Enden'), tr('Hier fehlt noch etwas.')], hint: [tr('Hinweise'), tr('Vielleicht Absicht, vielleicht vergessen.')] };

const card = (c, off) => html`<li class="issue ${c.level} ${off ? 'off' : ''}">${c.ids[0] && entity(c.ids[0]) ? face(entity(c.ids[0]), 'md') : html`<span class="iic">${icon({ error: 'triangle-alert', warn: 'unlink', hint: 'lightbulb' }[c.level])}</span>`}
  <div><b>${c.title}</b><p>${c.text}</p><div class="chips">${c.scenes.map((id) => { const s = db.p.scenes.find((x) => x.id === id); return s ? html`<button type="button" class="chip" data-act="select" data-kind="scene" data-id="${id}">${sceneNo(s)}. ${s.title}</button>` : ''; })}${c.ids.map((id) => html`<button type="button" class="chip" data-act="select" data-kind="entity" data-id="${id}">${name(id)}</button>`)}</div></div>
  <button type="button" class="link" data-act="check-ignore" data-key="${c.key}">${off ? tr('Wieder anzeigen') : tr('Ist Absicht')}</button></li>`;

function draw() {
  if (!S().shown.length) { redraw(root.firstElementChild, html`<div class="empty"><h2>Noch nichts zu prüfen</h2><p>Sobald es Szenen gibt, findet die App Widersprüche: Figuren an zwei Orten zugleich, Tote, die weiterleben, Andeutungen ohne Auflösung.</p><button type="button" class="btn main" data-act="new-scene">Szene anlegen</button></div>`); return; }
  const all = checks(), open = all.filter((c) => !db.p.ignored.includes(c.key)), off = all.filter((c) => db.p.ignored.includes(c.key));
  const n = (l) => open.filter((c) => c.level === l).length;
  redraw(root.firstElementChild, html`<header class="sum"><h2>${open.length ? tr`${plural(n('error'), tr('Widerspruch'), tr('Widersprüche'))}, ${plural(n('warn'), tr('offenes Ende'), tr('offene Enden'))} und ${plural(n('hint'), tr('Hinweis'), tr('Hinweise'))}` : tr('Alles stimmig')}</h2><p class="soft">Geprüft werden ${plural(S().shown.length, tr('Szene'), tr('Szenen'))}: Orte und Uhrzeiten, Lebensdaten, Andeutungen, Perspektiven, lange Pausen, Namen und dein Text.</p>${aiButton('check', {}, tr('Handlung von der KI gegenlesen lassen'), 'btn quiet')}</header>
    ${Object.entries(LEVELS).map(([l, [title, sub]]) => { const list = open.filter((c) => c.level === l); return list.length ? html`<section><h2>${title}</h2><p class="soft">${sub}</p><ul>${list.map((c) => card(c, false))}</ul></section>` : ''; })}
    ${off.length ? html`<details><summary>${plural(off.length, tr('Punkt ist'), tr('Punkte sind'))} Absicht</summary><ul>${off.map((c) => card(c, true))}</ul></details>` : ''}`);
}

act('check-ignore', ({ key }) => commit('Hinweis abhaken', (p) => { p.ignored = p.ignored.includes(key) ? p.ignored.filter((k) => k !== key) : [...p.ignored, key]; }));

export default { title: tr('Prüfung'), books: true, tools: () => '', render(el) { root = el; el.innerHTML = '<div class="checks"></div>'; draw(); }, update: draw };
