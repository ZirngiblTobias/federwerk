// Google Docs in the interface: signing in with a code, creating and syncing
// documents, links that open the right chapter and scene.

import { $, ago, html, num, plural, safeUrl, tr, trText } from './lib.js';
import { act, ask, openDialog, toast } from './shell.js';
import { icon } from './icons.js';
import { canEdit, chapter, commit, db, emit, me, online, people, scene, server } from './store.js';
import { S } from './story.js';
import { del, get, post } from './api.js';

const DOC = /^https:\/\/docs\.google\.com\/document\/d\/[\w-]{10,}/;
export const synced = (book) => people.google.find((g) => g.book === book);

/** Link to the document, opened at the chapter's tab and the scene's heading. */
export function docUrl(c, s) {
  const book = db.p.books.find((b) => b.id === c?.book);
  const url = safeUrl(c?.doc?.url || book?.doc);
  if (!url || c?.doc?.url || !c?.tab) return url;
  return `${url}?tab=${encodeURIComponent(c.tab)}${s?.heading ? `#heading=${encodeURIComponent(s.heading)}` : ''}`;
}

/** Way into the text of a chapter, and to its document if there is one. */
export function writeButton(c) {
  const url = docUrl(c);
  return html`<a class="doc" href="#schreiben" data-act="write-chapter" data-id="${c.id}">${icon('pen-line')}Schreiben</a>${url ? html`<a class="ib" href="${url}" target="_blank" rel="noopener" aria-label="In Google Docs öffnen" title="In Google Docs öffnen">${icon('external-link')}</a>` : ''}`;
}

/* ---------------------------------------------------------------- sign-in */

/** Asks for the Google account if there is none yet. Resolves to true once connected. */
export async function connectGoogle({ again = false } = {}) {
  let s;
  try { s = await get('google'); if (s.connected && !again) return true; if (!s.configured) { if (server.solo) { location.hash = 'einstellungen'; toast(tr('Trage hier zuerst deine Zugangsdaten von Google ein.')); } else toast(tr('Google ist auf diesem Server noch nicht eingerichtet. Das Handbuch erklärt, wie es geht.')); return false; } s = await post('google'); } catch (err) { toast(err.message); return false; }
  return new Promise((resolve) => {
    let done = false, timer = 0;
    const { el, close } = openDialog(tr('Mit Google verbinden'), html`<ol class="steps3"><li>Öffne die Google-Seite und melde dich mit deinem Konto an.</li><li>Gib dort diesen Code ein:<output class="code" id="g-code">${s.pending.code}</output></li><li>Erlaube den Zugriff. Federwerk darf nur Dokumente sehen, die es selbst anlegt.</li></ol>
      <div class="btnrow"><a class="btn main" id="g-open" href="${safeUrl(s.pending.url)}" target="_blank" rel="noopener">${icon('external-link')}Google-Seite öffnen</a><button type="button" class="btn quiet" id="g-copy">${icon('copy')}Code kopieren</button></div><p class="soft" id="g-info" role="status">Warte auf deine Bestätigung bei Google.</p>`,
    { onClose: () => { clearInterval(timer); if (!done) resolve(false); } });
    $('#g-copy', el).addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#g-code', el).textContent); toast(tr('Code kopiert.')); } catch { toast(tr('Kopieren ist hier nicht möglich. Tippe den Code ab.')); } });
    timer = setInterval(async () => {
      const now = await get('google').catch(() => null);
      if (!now || !el.isConnected) return;
      if (now.connected) { done = true; clearInterval(timer); close(); toast(tr`Verbunden mit ${now.email || tr('Google')}.`); resolve(true); } else if (now.pending?.error) { clearInterval(timer); $('#g-info', el).innerHTML = String(html`${trText(now.pending.error)} <button type="button" class="link" id="g-again">Neuer Code</button>`); $('#g-again', el).onclick = () => { done = true; close(); connectGoogle({ again: true }).then(resolve); }; }
    }, 2000);
  });
}

/* --------------------------------------------------------------- documents */

let busy = '';
const work = async (book, fn, done) => {
  if (busy) return;
  busy = book;
  emit({});
  try { const r = await fn(); if (r?.google) people.google = r.google; done?.(r); } catch (err) { toast(err.message, { ms: 7000 }); } finally { busy = ''; emit({}); }
};
const path = (book) => `projects/${db.p.id}/google/${book}`;

act('google-create', async ({ book }) => { if (await connectGoogle()) work(book, () => post(path(book)), () => toast(tr('Dokument angelegt. Jedes Kapitel hat seinen Tab.'))); });
act('google-sync', ({ book }) => work(book, () => post(path(book) + '/sync', { force: true }), (r) => toast(r.words ? tr`${plural(r.words, tr('neues Wort'), tr('neue Wörter'))} gezählt.` : r.changed ? tr('Abgeglichen.') : tr('Alles auf dem neuesten Stand.'))));
act('google-again', ({ book, ids }) => work(book, () => post(path(book) + '/sync', { again: ids.split(' ') }), () => toast(tr('Wieder eingefügt, mit dem letzten Textstand.'))));
act('google-seen', ({ book, ids }) => work(book, () => post(path(book) + '/sync', { seen: ids.split(' ') })));
act('google-unlink', async ({ book }) => { if (await ask({ title: tr('Verbindung zum Dokument trennen?'), text: tr('Das Dokument bleibt in deinem Google Drive, und dein Text bleibt in Federwerk. Nur der Abgleich endet.'), yes: tr('Trennen'), danger: true })) work(book, () => del(path(book))); });
act('google-connect', async () => { if (await connectGoogle({ again: true })) emit({}); });

/** Quietly fetches new text when somebody opens the writing view. */
let last = 0;
export function freshen(c) {
  if (!online || !c || !synced(c.book) || Date.now() - last < 60000) return;
  last = Date.now();
  post(path(c.book) + '/sync').catch(() => { /* the background sync reports problems */ });
}

/** State of the sync in a few words. */
export function syncLine(book) {
  const g = synced(book);
  if (!g) return '';
  return html`<span class="syncline ${g.error ? 'problem' : ''}" role="status">${busy === book ? tr('Gleiche ab …') : trText(g.error) || (g.synced ? tr`Abgeglichen ${ago(g.synced)}` : tr('Noch nicht abgeglichen'))}</span>`;
}

/** Both sides changed the same words: says which version counts and where the other one is. */
const clashNote = (book, ids) => html`<p class="gnote clash">${ids.length === 1 ? tr`„${scene(ids[0])?.title}“ wurde hier und im Dokument zugleich geändert.` : tr`${num(ids.length)} Szenen wurden hier und im Dokument zugleich geändert.`} Es gilt die Fassung aus dem Dokument, deine liegt bei den früheren Textständen. ${ids.length === 1 ? html`<button type="button" class="link" data-act="texts" data-id="${ids[0]}">Ansehen</button> ` : ''}<button type="button" class="link" data-act="google-seen" data-book="${book}" data-ids="${ids.join(' ')}">Verstanden</button></p>`;

/** What the writing view says about Google Docs. It works without them. */
export function googleLine(c, s) {
  const url = docUrl(c, s), g = synced(c.book), link = url && html`<a class="link" href="${url}" target="_blank" rel="noopener">${icon('external-link')}In Google Docs öffnen</a>`;
  if (g) return html`${s && g.clash.includes(s.id) ? clashNote(c.book, [s.id]) : ''}<div class="wgoogle">${syncLine(c.book)}<button type="button" class="link" data-act="google-sync" data-book="${c.book}">${icon('refresh-cw')}Jetzt abgleichen</button>${link}</div>`;
  if (url) return html`<div class="wgoogle">${link}</div>`;
  if (!online || !canEdit() || (!server.google && !server.solo && !me.admin)) return '';
  return html`<div class="wgoogle"><span>Auf Wunsch gleicht Federwerk deinen Text mit einem Google Doc ab.</span>${server.google ? html`<button type="button" class="link" data-act="google-create" data-book="${c.book}">${icon('link-2')}Google Docs dazuschalten</button>` : html`<a class="link" href="${server.solo ? '#einstellungen' : '#hilfe-google'}">${icon('link-2')}Google Docs einrichten</a>`}</div>`;
}

/** The Google section of the project page. */
export function googleSection() {
  const { chapterNo } = S();
  if (!online) return '';
  if (!server.google && !people.google.length && server.solo) return html`<section class="gdocs"><h2>Google Docs</h2><p class="soft">Du schreibst in Federwerk, mehr brauchst du nicht. Auf Wunsch gleicht es deinen Text zusätzlich mit einem Google Doc ab, in beide Richtungen. Dafür trägst du einmalig eigene Zugangsdaten von Google ein.</p><a class="btn quiet" href="#einstellungen">${icon('settings')}In den Einstellungen einrichten</a></section>`;
  if (!server.google && !people.google.length) return html`<section><h2>Google Docs</h2><p class="soft">Ihr schreibt in Federwerk, mehr braucht ihr nicht. Der Abgleich mit Google Docs ist auf diesem Server nicht eingerichtet. ${me.admin ? tr('Du brauchst dafür einmalig eigene Zugangsdaten von Google.') : tr('Das macht, wer den Server verwaltet.')}</p><a class="btn quiet" href="#hilfe-google">${icon('book-open')}Anleitung öffnen</a></section>`;
  return html`<section class="gdocs"><h2>Google Docs</h2><p class="soft">Freiwillige Zugabe: Federwerk gleicht deinen Text mit einem Google Doc ab, in beide Richtungen und von allein. Ein Dokument pro Band, ein Tab pro Kapitel, eine Überschrift pro Szene.</p><ul>${db.p.books.map((b) => {
    const g = synced(b.id), lost = g ? [...g.lostTabs, ...g.lost] : [], names = lost.map((id) => (chapter(id) ? tr`Kapitel ${chapterNo.get(id)}` : scene(id) ? `„${scene(id).title}“` : '')).filter(Boolean);
    return html`<li><div class="grow"><b>${b.title}</b>${g ? syncLine(b.id) : html`<span class="soft">${b.doc ? tr('Von Hand verknüpft') : tr('Noch kein Dokument')}</span>`}</div>
      <div class="btnrow">${b.doc ? html`<a class="btn quiet" href="${safeUrl(b.doc)}" target="_blank" rel="noopener">${icon('external-link')}Öffnen</a>` : ''}${g ? html`<button type="button" class="btn quiet" data-act="google-sync" data-book="${b.id}" ${busy ? 'disabled' : ''}>${icon('refresh-cw')}Jetzt abgleichen</button>${me.role === 'owner' ? html`<button type="button" class="ib" data-act="google-unlink" data-book="${b.id}" aria-label="Verbindung trennen" title="Verbindung trennen">${icon('unlink')}</button>` : ''}` : me.role === 'reader' ? '' : html`<button type="button" class="btn ${b === db.p.books.find((x) => !synced(x.id)) ? 'main' : 'quiet'}" data-act="google-create" data-book="${b.id}" ${busy ? 'disabled' : ''}>${busy === b.id ? tr('Lege an …') : tr('Dokument anlegen')}</button>`}</div>
      ${names.length ? html`<p class="gnote">Im Dokument fehlen: ${names.slice(0, 6).join(', ')}${names.length > 6 ? tr` und ${names.length - 6} weitere` : ''}. <button type="button" class="link" data-act="google-again" data-book="${b.id}" data-ids="${lost.join(' ')}">Wieder einfügen</button></p>` : ''}
      ${g?.clash.some((id) => scene(id)) ? clashNote(b.id, g.clash.filter((id) => scene(id))) : ''}
      ${g?.order.length ? html`<p class="gnote">Andere Reihenfolge als hier: ${g.order.filter((id) => chapter(id)).map((id) => tr`Kapitel ${chapterNo.get(id)}`).join(', ')}. Federwerk verschiebt keinen Text, ordne ihn im Dokument um.</p>` : ''}
      ${g?.error && /verbinde/i.test(g.error) && g.by === me.id ? html`<p class="gnote"><button type="button" class="link" data-act="google-connect">Google neu verbinden</button></p>` : ''}</li>`;
  })}</ul>${people.google.length && people.members.length > 1 ? html`<p class="soft">Ein Dokument gehört der Person, die es angelegt hat. Damit andere darin schreiben können, gibt sie es in Google Docs für sie frei.</p>` : ''}</section>`;
}

/** Links a document by hand, without syncing. */
act('doc-link', ({ id }) => {
  const c = chapter(id);
  const { el, close } = openDialog(tr('Google Doc verknüpfen'), html`${online && server.google && me.role !== 'reader' ? html`<p>Am einfachsten legt Federwerk das Dokument selbst an und gleicht es danach von allein ab.</p><button type="button" class="btn main" id="doc-make">Dokument für „${db.p.books.find((b) => b.id === c.book)?.title}“ anlegen</button><h3>Oder ein vorhandenes verknüpfen</h3>` : ''}
    <label class="field"><span>Link zum Dokument</span><input id="doc-url" type="url" value="${c.doc?.url || ''}" placeholder="https://docs.google.com/document/d/…" autocomplete="off"></label>
    <fieldset class="radios"><legend>Gilt für</legend><label><input type="radio" name="doc-for" value="chapter" checked>Kapitel ${S().chapterNo.get(id)}</label><label><input type="radio" name="doc-for" value="book">Den ganzen Band</label></fieldset>
    <p class="soft">Bei vorhandenen Dokumenten öffnet Federwerk nur den Link. Abgleichen kann es nur Dokumente, die es selbst angelegt hat.</p>`,
  { foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="button" class="btn ${online && server.google ? 'quiet' : 'main'}" id="doc-save">Link speichern</button>` });
  $('#doc-make', el)?.addEventListener('click', async () => { close(); if (await connectGoogle()) work(c.book, () => post(path(c.book)), () => toast(tr('Dokument angelegt. Jedes Kapitel hat seinen Tab.'))); });
  $('#doc-save', el).addEventListener('click', () => {
    const url = $('#doc-url', el).value.trim();
    if (url && !DOC.test(url)) { toast(tr('Das ist kein Link zu einem Google Doc. Er beginnt mit https://docs.google.com/document/d/')); return; }
    const book = $('[name=doc-for]:checked', el).value === 'book';
    commit('Google Doc verknüpfen', (p) => { if (book) p.books.find((b) => b.id === c.book).doc = url; else chapter(id).doc = url ? { url } : null; }, { quiet: true });
    close();
    emit({});
    toast(url ? tr('Dokument verknüpft.') : tr('Verknüpfung entfernt.'));
  });
});
