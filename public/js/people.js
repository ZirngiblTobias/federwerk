// Who takes part in a project: roles, invitation links, who is here now.

import { $, fmtDay, html, tr } from './lib.js';
import { act, ask, openDialog, toast } from './shell.js';
import { icon } from './icons.js';
import { db, deleteProject, emit, me, online, people, refreshList, server } from './store.js';
import { avatar, options } from './parts.js';
import { del, post, put } from './api.js';

export const ROLE = { owner: tr('Gehört das Projekt'), editor: tr('Schreibt mit'), reader: tr('Liest und kommentiert') };

/** Faces of everybody else who has the project open. */
export function hereNow(titleOf) {
  const seen = new Map();
  for (const p of people.here) if (p.id !== me.id) seen.set(p.id, p);
  return seen.size ? html`<div class="here" aria-label="Gerade hier">${[...seen.values()].slice(0, 5).map((p) => { const where = titleOf(p.view); return avatar({ ...p, name: where ? tr`${p.name}, gerade in: ${where}` : p.name }); })}</div>` : '';
}

export function peopleSection() {
  if (!online || server.solo) return '';
  const own = me.role === 'owner', owners = people.members.filter((m) => m.role === 'owner').length;
  return html`<section class="folk"><h2>Wer mitmacht</h2><ul>${people.members.map((m) => html`<li>${avatar(m)}<div class="grow"><b>${m.name}${m.id === me.id ? tr(' (du)') : ''}</b><span class="soft">${m.login}</span></div>
      ${own && !(m.role === 'owner' && owners < 2) ? html`<select data-change="member-role" data-id="${m.id}" aria-label="Rolle von ${m.name}">${options(ROLE, m.role)}</select>` : html`<span class="soft">${ROLE[m.role]}</span>`}
      ${(own && m.id !== me.id) || (m.id === me.id && !(m.role === 'owner' && owners < 2)) ? html`<button type="button" class="ib sm" data-act="member-remove" data-id="${m.id}" aria-label="${m.id === me.id ? tr('Projekt verlassen') : m.name + tr(' entfernen')}" title="${m.id === me.id ? tr('Projekt verlassen') : tr('Entfernen')}">${icon(m.id === me.id ? 'log-out' : 'x')}</button>` : ''}</li>`)}</ul>
    ${own ? html`<div class="btnrow"><button type="button" class="btn quiet" data-act="invite" data-role="editor">${icon('user-plus')}Zum Mitschreiben einladen</button><button type="button" class="btn quiet" data-act="invite" data-role="reader">${icon('eye')}Zum Lesen einladen</button></div>` : ''}</section>`;
}

/** Shows a link that works once. */
export function linkDialog(title, text, invite) {
  const url = `${location.origin}${location.pathname}#einladung-${invite.token}`;
  const { el } = openDialog(title, html`<p>${text}</p><div class="copyrow"><input readonly value="${url}" aria-label="Link" id="inv-url"><button type="button" class="btn main" id="inv-copy">${icon('copy')}Kopieren</button></div><p class="soft">Gilt bis ${fmtDay(invite.expires.slice(0, 10))} und nur ein Mal.</p>`);
  const input = $('#inv-url', el);
  input.addEventListener('focus', () => input.select());
  $('#inv-copy', el).addEventListener('click', async () => { try { await navigator.clipboard.writeText(url); toast(tr('Link kopiert.')); } catch { input.focus(); input.select(); toast(tr('Kopiere den markierten Link mit Strg C.')); } });
}

const tell = async (fn) => { try { const r = await fn(); if (r?.members) people.members = r.members; emit({}); return r || true; } catch (err) { toast(err.message); emit({}); return null; } };

act('invite', async ({ role }) => { const i = await tell(() => post(`projects/${db.p.id}/invites`, { role })); if (i) linkDialog(role === 'editor' ? tr('Zum Mitschreiben einladen') : tr('Zum Lesen einladen'), role === 'editor' ? tr('Schick diesen Link einer Person, die am Projekt mitarbeiten soll.') : tr('Schick diesen Link einer Person, die alles sehen und kommentieren, aber nichts ändern soll.'), i); });
act('member-role', (d, el) => tell(() => put(`projects/${db.p.id}/members/${d.id}`, { role: el.value })));
act('member-remove', async ({ id }) => {
  const m = people.members.find((x) => x.id === id), self = id === me.id, title = db.p.title;
  if (!(await ask(self ? { title: tr`„${title}“ verlassen?`, text: tr('Du siehst das Projekt danach nicht mehr. Zurück kommst du nur mit einer neuen Einladung.'), yes: tr('Verlassen'), danger: true } : { title: `${m.name} entfernen?`, text: tr`${m.name} verliert den Zugriff auf dieses Projekt. Was ${m.name} geschrieben hat, bleibt.`, yes: tr('Entfernen'), danger: true }))) return;
  if (await tell(() => del(`projects/${db.p.id}/members/${id}`)) && self) { await refreshList(); document.dispatchEvent(new CustomEvent('left-project')); }
});
export { deleteProject };
