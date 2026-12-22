// Comments on characters, places, threads and scenes. Everybody in a project
// may write them, also people who otherwise only read.

import { ago, html, plural, tr, uid } from './lib.js';
import { act, openDialog } from './shell.js';
import { icon } from './icons.js';
import { commit, db, entity, me, people, relation, scene } from './store.js';
import { firstName, S } from './story.js';
import { avatar } from './parts.js';

const drafts = {};
export const comments = () => db.p.comments || [];
/** Comments are worth showing as soon as somebody else is involved. */
export const talking = () => people.members.length > 1 || comments().length > 0;
export const openComments = () => comments().filter((c) => !c.done);

const colorOf = (c) => people.members.find((m) => m.id === c.by)?.color || (c.by === me.id ? me.color : '#17708F');
const row = (c) => html`<li class="comment ${c.done ? 'done' : ''}">${avatar({ name: c.name, color: colorOf(c) })}<div><p><b>${c.name}</b><small>${ago(c.at)}</small></p><p>${c.text}</p>
  <div class="cact"><button type="button" class="link" data-act="comment-done" data-id="${c.id}">${c.done ? tr('Wieder öffnen') : tr('Erledigt')}</button>${c.by === me.id || me.role === 'owner' ? html`<button type="button" class="link" data-act="comment-delete" data-id="${c.id}">Löschen</button>` : ''}</div></div></li>`;

/** The comment section of a panel. on is "scene:s12" or "entity:jette". */
export function commentBox(on) {
  if (!talking()) return '';
  const mine = comments().filter((c) => c.on === on);
  return html`<section class="talk"><h3>Kommentare</h3>${mine.length ? html`<ul>${mine.map(row)}</ul>` : ''}
    <textarea rows="1" id="comment-new" data-on="${on}" placeholder="Was fällt dir auf?" aria-label="Neuer Kommentar">${drafts[on] || ''}</textarea><button type="button" class="btn quiet" data-act="comment-add" data-on="${on}">Kommentieren</button></section>`;
}

document.addEventListener('input', (ev) => { if (ev.target.id === 'comment-new') drafts[ev.target.dataset.on] = ev.target.value; });
act('comment-add', ({ on }) => {
  const text = (drafts[on] || '').trim();
  if (!text) { document.getElementById('comment-new')?.focus(); return; }
  delete drafts[on];
  commit('Kommentar schreiben', (p) => { (p.comments ||= []).push({ id: uid('c'), on, by: me.id, name: me.name, at: new Date().toISOString(), text, done: false }); }, { open: true });
});
act('comment-done', ({ id }) => commit('Kommentar abhaken', (p) => { const c = p.comments.find((x) => x.id === id); c.done = !c.done; }, { open: true }));
act('comment-delete', ({ id }) => commit('Kommentar löschen', (p) => { p.comments = p.comments.filter((c) => c.id !== id); }, { open: true }));

/** What a comment is about, in words. */
function subject(on) {
  const [kind, id] = on.split(':');
  if (kind === 'scene') { const s = scene(id); return s && { kind, id, title: tr`Szene ${S().label.get(id)}: ${s.title}` }; }
  if (kind === 'entity') { const e = entity(id); return e && { kind, id, title: e.name }; }
  const r = relation(id);
  return r && { kind, id, title: tr`${firstName(entity(r.from))} und ${firstName(entity(r.to))}` };
}

act('comments', () => {
  const list = openComments().map((c) => ({ c, s: subject(c.on) })).filter((x) => x.s).sort((a, b) => (a.c.at < b.c.at ? 1 : -1));
  const { el, close } = openDialog(list.length ? plural(list.length, tr('offener Kommentar'), tr('offene Kommentare')) : tr('Kommentare'), list.length ? html`<ul class="talklist">${list.map(({ c, s }) => html`<li><button type="button" data-kind="${s.kind}" data-id="${s.id}">${avatar({ name: c.name, color: colorOf(c) })}<span><b>${s.title}</b><small>${c.name}, ${ago(c.at)}</small><span>${c.text}</span></span></button></li>`)}</ul>`
    : html`<p>Alles beantwortet. Neue Kommentare schreibst du in der Seitenleiste einer Figur, eines Ortes, eines Fadens oder einer Szene.</p>`);
  el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-kind]'); if (!b) return; close(); document.dispatchEvent(new CustomEvent('show-entry', { detail: { kind: b.dataset.kind, id: b.dataset.id } })); });
});
export { icon };
