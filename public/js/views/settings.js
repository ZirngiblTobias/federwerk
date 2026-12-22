// Personal settings, where the data is, the Google connection, the account and,
// for admins, the server. The program shows access keys instead of accounts.

import { $, ago, fmtDay, html, LANG, LANGS, plural, raw, tr, trText } from '../lib.js';
import { act, ask, openDialog, redraw, segmented, toast } from '../shell.js';
import { icon } from '../icons.js';
import { emit, leave, me, online, prefs, server, setPrefs } from '../store.js';
import { avatar, field, options } from '../parts.js';
import { modeCards } from '../welcome.js';
import { tourChapters } from '../tour.js';
import { aiPossible } from '../ai.js';
import { edition, promise, whatLeaves } from '../privacy.js';
import { connectGoogle } from '../google.js';
import { linkDialog } from '../people.js';
import { api, del, get, post, put } from '../api.js';

let root, google = null, users = null, keys = null, provider = null, editGoogle = false;
const refused = (err) => toast(err.message, { ms: 6000 });

function draw() {
  redraw(root.firstElementChild, html`<section class="set-mode"><h2>Einfach oder Experte</h2><p class="soft">Beim Umschalten geht nichts verloren. Was du nicht siehst, bleibt gespeichert.</p>${modeCards(prefs.mode || 'simple', raw('data-act="mode"'))}</section>
    <section class="set-lang"><h2>Sprache</h2>${segmented('lang', LANGS, LANG, tr('Sprache'))}<p class="soft">Gilt für die Oberfläche. In welcher Sprache du schreibst, legst du für jedes Projekt auf der Projektseite fest.</p></section>
    <section class="set-look"><h2>Darstellung</h2><div class="rowset">${segmented('theme', { auto: tr('Wie das Gerät'), light: tr('Hell'), dark: tr('Dunkel') }, prefs.theme || 'auto', tr('Farben'))}${segmented('size', { normal: tr('Normale Schrift'), large: tr('Große Schrift') }, prefs.size || 'normal', tr('Schriftgröße'))}</div></section>
    <section class="set-help"><h2>Rundgang und Handbuch</h2><div class="btnrow"><button type="button" class="btn main" data-act="tour">${icon('compass')}Rundgang von vorn</button><select data-change="tour-from" aria-label="Rundgang ab einem Bereich"><option value="">Rundgang ab …</option>${options(Object.fromEntries(tourChapters().map((c) => [c.id, c.title])), '')}</select><a class="btn quiet" href="#hilfe">${icon('book-open')}Handbuch</a></div></section>
    <section class="set-data"><h2>Deine Daten</h2>${promise({ google, ai: aiPossible() })}${whatLeaves({ google, ai: aiPossible() })}${edition() === 'solo' ? html`<div class="btnrow"><button type="button" class="btn quiet" data-act="backup">${icon('download')}Backup sichern</button>${restoreButton()}</div><p class="soft">An jedem Tag, an dem du Federwerk benutzt, entsteht von allein eine Kopie im Datenordner. Du öffnest ihn über das Menü „Hilfe“.</p>` : ''}</section>
    <section class="set-ai"><h2>KI-Hilfe</h2>${server.solo ? aiKeys() : ''}${aiPossible() ? html`<label class="check"><input type="checkbox" data-change="ai-pref" ${prefs.ai !== false ? 'checked' : ''}> KI-Knöpfe anzeigen</label><p class="soft">${online ? tr`Fragen gehen an ${server.aiHost} (Modell ${server.aiModel}), und nur in Projekten, in denen die KI-Hilfe eingeschaltet ist.` : tr('In der Demo beantwortet dein eigener Claude-Zugang die Fragen. Beim ersten Mal wirst du um Erlaubnis gebeten.')}</p>` : server.solo ? '' : html`<p class="soft">${online ? tr('Auf diesem Server ist kein KI-Dienst eingerichtet. Alles andere funktioniert ohne.') : tr('In dieser Ansicht steht keine KI zur Verfügung.')}</p>`}</section>
    ${server.solo ? googlePart() : online ? html`${googlePart()}${accountPart()}${me.admin ? serverPart() : ''}` : html`<section class="hintbox"><h2>Mehr kann die richtige Version</h2><p><b>Als Programm</b> für Mac und Windows: alles auf deinem Rechner, mit Abgleich zu Google Docs, Verlauf und täglichen Sicherungen.</p><p><b>Auf einem eigenen Server:</b> dazu Konten für mehrere Personen und gemeinsames Arbeiten in Echtzeit.</p></section>`}
    <p class="soft version">Federwerk ${server.version}</p>`);
}

const googlePart = () => html`<section class="set-google"><h2>Google</h2>${!google ? html`<p class="soft">Lade …</p>` : server.solo && (!google.configured || editGoogle) ? googleKeys() : !google.configured ? html`<p class="soft">Auf diesem Server ist Google noch nicht eingerichtet.${me.admin ? '' : tr(' Das macht, wer den Server verwaltet.')}</p><a class="link" href="#hilfe-google">So geht es</a>` : google.connected ? html`<p>Verbunden mit <b>${google.email || tr('deinem Google-Konto')}</b>. Federwerk sieht dort nur Dokumente, die es selbst angelegt hat.</p><button type="button" class="btn quiet" data-act="google-off">Verbindung trennen</button>`
  : html`<p>${trText(google.error) || tr('Verbinde dein Konto, damit Federwerk Dokumente anlegen und deinen Text abgleichen kann.')}</p><button type="button" class="btn main" data-act="google-on">Mit Google verbinden</button>`}${server.solo && google?.configured && !editGoogle ? html`<button type="button" class="link" data-act="google-keys">Zugangsdaten ändern</button>` : ''}</section>`;

/* ---- access keys, only in the program ---- */

const secret = (name, stored) => html`<input type="password" name="${name}" autocomplete="off" placeholder="${stored ? tr('Gespeichert') : ''}">`;
const googleKeys = () => html`<p>Federwerk legt Dokumente in deinem Google Drive an und holt deinen Text von allein zurück. Dafür brauchst du einmalig eigene Zugangsdaten von Google. Das dauert etwa zehn Minuten.</p><a class="link" href="#hilfe-google">So geht es</a>
    <form id="google-form" class="keyform" data-kind="google">${field(tr('Client-ID'), html`<input name="id" value="${keys?.google.id || ''}" autocomplete="off" spellcheck="false" placeholder="….apps.googleusercontent.com">`)}${field(tr('Clientschlüssel'), secret('secret', keys?.google.secret))}<div class="btnrow"><button type="submit" class="btn main">Zugangsdaten speichern</button>${editGoogle ? html`<button type="button" class="btn quiet" data-act="google-keys">Abbrechen</button>` : ''}</div></form>`;

const AI = { '': tr('Keiner, KI-Hilfe bleibt aus'), anthropic: 'Anthropic (Claude)', openai: tr('OpenAI, Azure oder ein Modell auf eigener Hardware') };
const aiKeys = () => { const p = provider ?? keys?.ai.provider ?? '', same = p === keys?.ai.provider; return html`<form id="ai-form" class="keyform" data-kind="ai">${field(tr('Anbieter'), html`<select name="provider" data-change="ai-provider">${options(AI, p)}</select>`)}
    ${p ? html`${field(tr('Schlüssel'), secret('key', same && keys.ai.key), p === 'openai' ? tr('Eigene Modelle brauchen meist keinen.') : '')}${field(tr('Modell'), html`<input name="model" value="${same ? keys.ai.model : ''}" autocomplete="off" spellcheck="false" placeholder="${p === 'anthropic' ? 'claude-sonnet-5-6' : tr('Name des Modells')}">`)}` : ''}
    ${p === 'openai' ? field(tr('Adresse'), html`<input name="base" value="${same ? keys.ai.base : ''}" autocomplete="off" spellcheck="false" placeholder="https://api.openai.com/v1">`, tr('Für Ollama auf diesem Rechner: http://localhost:11434/v1')) : ''}
    ${p || keys?.ai.provider ? html`<div class="btnrow"><button type="submit" class="btn ${same ? 'quiet' : 'main'}">Speichern</button></div>` : html`<p class="soft">Alles andere funktioniert ohne KI genauso.</p>`}</form>`; };

const restoreButton = () => html`<label class="btn quiet file">${icon('upload')}Backup einspielen<input type="file" data-change="restore" accept=".db"></label>`;

const accountPart = () => html`<section class="set-account"><h2>Konto</h2><form id="name-form" class="inlineform">${avatar(me, 'big')}${field(tr('Dein Name'), html`<input name="name" value="${me.name}" required maxlength="60" autocomplete="name">`)}<button type="submit" class="btn quiet">Name ändern</button></form><p class="soft">Angemeldet als ${me.login}</p>
    <div class="btnrow"><button type="button" class="btn quiet" data-act="password">${icon('key-round')}Passwort ändern</button><button type="button" class="btn quiet" data-act="logout-others">${icon('monitor')}Andere Geräte abmelden</button><button type="button" class="btn quiet" data-act="logout">${icon('log-out')}Abmelden</button></div></section>`;

const serverPart = () => html`<section class="set-server"><h2>Server</h2>${!users ? html`<p class="soft">Lade …</p>` : html`<ul class="userlist">${users.map((u) => html`<li>${avatar(u)}<div class="grow"><b>${u.name}${u.id === me.id ? tr(' (du)') : ''}</b><span class="soft">${u.login}, ${plural(u.projects, tr('Projekt'), tr('Projekte'))}, ${u.seen_at ? tr`zuletzt ${ago(u.seen_at)}` : tr('noch nie da')}</span></div>
      <label class="check"><input type="checkbox" data-change="user-admin" data-id="${u.id}" ${u.admin ? 'checked' : ''} ${u.id === me.id ? 'disabled' : ''}> Verwaltung</label><button type="button" class="ib" data-act="user-reset" data-id="${u.id}" aria-label="Neues Passwort für ${u.name}" title="Link für ein neues Passwort">${icon('key-round')}</button>${u.id === me.id ? '' : html`<button type="button" class="ib" data-act="user-delete" data-id="${u.id}" aria-label="${u.name} löschen" title="Konto löschen">${icon('trash-2')}</button>`}</li>`)}</ul>`}
    <div class="btnrow"><button type="button" class="btn quiet" data-act="user-invite">${icon('user-plus')}Person auf den Server einladen</button></div>
    <h3>Sicherung</h3><p class="soft">Jede Nacht legt der Server von allein eine Kopie im Ordner „backups“ ab. Ein Backup enthält alle Projekte und Konten, aber keine Anmeldungen und Google-Zugänge.</p>
    <div class="btnrow"><button type="button" class="btn quiet" data-act="backup">${icon('download')}Backup herunterladen</button>${restoreButton()}</div></section>`;

act('theme', (d) => { setPrefs({ theme: d.value === 'auto' ? '' : d.value }); document.dispatchEvent(new CustomEvent('prefs')); draw(); });
act('size', (d) => { setPrefs({ size: d.value === 'normal' ? '' : d.value }); document.dispatchEvent(new CustomEvent('prefs')); draw(); });
act('ai-pref', (d) => { setPrefs({ ai: !!d.value }); emit({}); });

act('google-on', async () => { if (await connectGoogle({ again: true })) { google = await get('google'); draw(); } });
act('google-off', async () => { if (!(await ask({ title: tr('Google trennen?'), text: tr('Dokumente, die du angelegt hast, bleiben in deinem Google Drive. Federwerk gleicht sie nicht mehr ab, bis du dich wieder verbindest.'), yes: tr('Trennen'), danger: true }))) return; try { google = await del('google'); draw(); } catch (err) { refused(err); } });

act('google-keys', () => { editGoogle = !editGoogle; draw(); });
act('ai-provider', (d) => { provider = d.value; draw(); });
/** Saves access keys; what the server can do changes at once. */
async function saveKeys(form) {
  const { kind } = form.dataset; // form.id would be the field with that name
  try {
    const d = await put(`keys/${kind}`, Object.fromEntries(new FormData(form)));
    keys = d.keys;
    Object.assign(server, d.server);
    provider = null;
    editGoogle = false;
    form.reset();
    google = await get('google');
    emit({});
    draw();
    toast(kind === 'ai' ? (server.ai ? tr('KI-Hilfe eingerichtet.') : tr('KI-Hilfe ist aus.')) : google.configured ? tr('Gespeichert. Verbinde jetzt dein Google-Konto.') : tr('Zugangsdaten entfernt.'));
  } catch (err) { refused(err); }
}

act('logout', async () => { await leave(); await post('logout').catch(() => { /* the cookie is gone either way */ }); location.hash = ''; location.reload(); });
act('logout-others', async () => { try { await post('me/logout-others'); toast(tr('Alle anderen Geräte sind abgemeldet.')); } catch (err) { refused(err); } });
act('password', () => {
  const { el, close } = openDialog(tr('Passwort ändern'), html`<form id="pw-form">${field(tr('Bisheriges Passwort'), html`<input type="password" name="old" required autocomplete="current-password" autofocus>`)}${field(tr('Neues Passwort'), html`<input type="password" name="password" required minlength="8" autocomplete="new-password">`, tr('Mindestens 8 Zeichen'))}</form>`, { cls: 'small', foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="submit" form="pw-form" class="btn main">Passwort ändern</button>` });
  $('#pw-form', el).addEventListener('submit', async (ev) => { ev.preventDefault(); try { await put('me/password', Object.fromEntries(new FormData(ev.target))); close(); toast(tr('Passwort geändert. Andere Geräte sind abgemeldet.')); } catch (err) { refused(err); } });
});

act('user-invite', async () => { try { linkDialog(tr('Auf den Server einladen'), tr('Wer diesen Link öffnet, legt sich ein Konto an. Projekte teilst du danach auf der jeweiligen Projektseite.'), await post('admin/invites')); } catch (err) { refused(err); } });
act('user-reset', async ({ id }) => { const u = users.find((x) => x.id === id); try { linkDialog(tr`Neues Passwort für ${u.name}`, tr`Mit diesem Link legt ${u.name} ein neues Passwort fest.`, await post(`admin/users/${id}/reset`)); } catch (err) { refused(err); } });
act('user-admin', async (d, el) => { try { ({ users } = await put(`admin/users/${d.id}`, { admin: el.checked })); } catch (err) { refused(err); } draw(); });
act('user-delete', async ({ id }) => { const u = users.find((x) => x.id === id); if (!(await ask({ title: tr`Konto von ${u.name} löschen?`, text: tr`Projekte, die nur ${u.name} gehören und an denen sonst niemand arbeitet, werden mitgelöscht. Das lässt sich nur mit einem Backup rückgängig machen.`, yes: tr('Konto löschen'), danger: true }))) return; try { ({ users } = await del(`admin/users/${id}`)); draw(); toast(tr('Konto gelöscht.')); } catch (err) { refused(err); } });

act('backup', async () => {
  toast(tr('Backup wird vorbereitet.'));
  try { const blob = await get('admin/backup', { raw: true }), a = document.createElement('a'), day = new Date().toLocaleDateString('sv-SE'); a.href = URL.createObjectURL(blob); a.download = `federwerk-backup-${day}.db`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } catch (err) { refused(err); }
});
act('restore', async (d, el) => {
  const file = el.files[0];
  el.value = '';
  if (!file || !(await ask({ title: tr('Backup einspielen?'), text: server.solo ? tr`Alle Projekte auf diesem Rechner werden durch den Inhalt von „${file.name}“ ersetzt. Sichere vorher ein aktuelles Backup, falls du dir nicht sicher bist.` : tr`Alles auf diesem Server wird durch den Inhalt von „${file.name}“ ersetzt, auch Konten und Passwörter. Lade vorher ein aktuelles Backup herunter, falls du dir nicht sicher bist.`, yes: tr('Alles ersetzen'), danger: true }))) return;
  toast(tr('Backup wird eingespielt.'));
  try { await leave(); await api('POST', 'admin/restore', file); location.hash = ''; location.reload(); } catch (err) { refused(err); }
});

export default {
  title: tr('Einstellungen'), tools: () => '',
  render(el) {
    root = el;
    el.innerHTML = '<div class="settings"></div>';
    draw();
    el.addEventListener('submit', async (ev) => { if (ev.target.classList.contains('keyform')) { ev.preventDefault(); saveKeys(ev.target); return; } if (ev.target.id !== 'name-form') return; ev.preventDefault(); try { const { user } = await put('me', { name: ev.target.elements.name.value }); me.name = user.name; emit({}); toast(tr('Name geändert.')); } catch (err) { refused(err); } });
    if (!online) return;
    get('google').then((g) => { google = g; draw(); }).catch(() => { /* shown as loading */ });
    if (server.solo) { get('keys').then((d) => { keys = d; draw(); }).catch(() => { /* the forms start empty */ }); return; }
    if (me.admin) get('admin/users').then((d) => { ({ users } = d); draw(); }).catch(() => { /* same */ });
  },
  update: draw,
};
export { fmtDay };
