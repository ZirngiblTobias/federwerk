// What people see before they are inside: first set-up, login, invitations.
// A paper label on the cloth cover of the book.

import { $, html, LANG, LANGS, tr } from './lib.js';
import { icon } from './icons.js';
import { field } from './parts.js';
import { get, post } from './api.js';
import { ROLE } from './people.js';
import { stitch } from './threads.js';

const LOGO = $('.brand svg')?.outerHTML || '';
let box = null;

/** Five threads that cross the cover, each with its own stitch. */
const cover = () => `<svg class="doorart" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${[['family', '#ebae48', 120, 640, 900], ['love', '#ff6a7c', 700, 90, 180], ['friend', '#4fcac7', 330, 520, -260], ['secret', '#c598f5', 560, 300, 1050], ['work', '#82b0ff', 60, 260, 720]].map(([type, c, a, b, q]) => `<g style="--c:${c}">${stitch({ x1: -30, y1: a, cx: 600, cy: q, x2: 1230, y2: b }, type, 5, { knots: false, scale: 1.5 })}</g>`).join('')}</svg>`;

const show = (title, body, foot = '') => {
  if (!box) { box = document.createElement('div'); box.className = 'door'; document.body.append(box); document.body.classList.add('outside'); }
  box.innerHTML = cover() + String(html`<main class="label"><div class="mark"></div><h1>${title}</h1>${body}<p class="problem" role="alert" hidden></p>${foot}<div class="doorlang" role="group" aria-label="Sprache">${Object.entries(LANGS).map(([k, name]) => html`<button type="button" class="link" data-act="lang" data-value="${k}" lang="${k}" aria-pressed="${String(k === LANG)}">${name}</button>`)}</div></main>`);
  $('.mark', box).innerHTML = LOGO;
  $('input', box)?.focus();
  document.title = `${title} – Federwerk`;
};
export function closeDoor() { box?.remove(); box = null; document.body.classList.remove('outside'); }

/** Wires up the form. ok gets the answer; errors appear below the fields. */
function form(send, ok) {
  $('form', box).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const button = $('[type=submit]', box), p = $('.problem', box);
    button.disabled = true;
    p.hidden = true;
    try { const d = await send(Object.fromEntries(new FormData(ev.target))); await ok(d); } catch (err) { p.textContent = err.message; p.hidden = false; button.disabled = false; $('[name=password]', box)?.select(); }
  });
}
const input = (name, label, { type = 'text', auto = '', hint = '', min = '' } = {}) => field(label, html`<input type="${type}" name="${name}" required autocomplete="${auto}" ${min ? html`minlength="${min}"` : ''} ${name === 'login' ? 'autocapitalize="none" spellcheck="false"' : ''}>`, hint);
const account = () => html`${input('name', tr('Dein Name'), { auto: 'name', hint: tr('So sehen dich andere') })}${input('login', tr('Anmeldename'), { auto: 'username' })}${input('password', tr('Passwort'), { type: 'password', auto: 'new-password', hint: tr('Mindestens 8 Zeichen'), min: 8 })}`;
const go = (label) => html`<button type="submit" class="btn main wide">${label}</button>`;

export function setup(enter) {
  show(tr('Federwerk einrichten'), html`<p>Du bist als Erste oder Erster hier. Mit diesem Konto verwaltest du den Server und kannst später andere einladen.</p><form>${account()}${go(tr('Konto anlegen'))}</form>`);
  form((d) => post('setup', d), enter);
}

export function login(enter, { again = false, then = null } = {}) {
  show(again ? tr('Bitte neu anmelden') : tr('Anmelden'), html`${again ? html`<p>Deine Anmeldung ist abgelaufen. Was du noch nicht gespeichert hattest, ist in diesem Browser gesichert.</p>` : ''}<form>${input('login', tr('Anmeldename'), { auto: 'username' })}${input('password', tr('Passwort'), { type: 'password', auto: 'current-password' })}${go(tr('Anmelden'))}</form>`,
    then ? html`<button type="button" class="link" id="d-back">${icon('chevron-left')}Zurück zur Einladung</button>` : html`<p class="soft">Passwort vergessen? Wer den Server verwaltet, schickt dir einen Link für ein neues.</p>`);
  $('#d-back', box)?.addEventListener('click', then);
  form((d) => post('login', d), enter);
}

/** A link somebody sent: join a project, get an account, or set a new password. */
export async function invitation(token, user, enter) {
  let i;
  try { i = await get(`invites/${encodeURIComponent(token)}`); } catch (err) {
    show(tr('Dieser Link gilt nicht mehr'), html`<p>${err.message}</p><button type="button" class="btn main wide" id="d-home">Weiter zu Federwerk</button>`);
    $('#d-home', box).addEventListener('click', () => { location.hash = ''; location.reload(); });
    return;
  }
  const accept = (d) => post(`invites/${encodeURIComponent(token)}`, d);
  if (i.kind === 'reset') {
    show(tr('Neues Passwort'), html`<p>Für das Konto <b>${i.login}</b>.</p><form>${input('password', tr('Neues Passwort'), { type: 'password', auto: 'new-password', hint: tr('Mindestens 8 Zeichen'), min: 8 })}${go(tr('Passwort speichern'))}</form>`);
    form(accept, enter);
    return;
  }
  const what = i.project ? html`<p><b>${i.by}</b> lädt dich ein: <b class="work">${i.project}</b>Deine Rolle: ${ROLE[i.role]}.</p>` : html`<p><b>${i.by}</b> lädt dich ein, Federwerk zu benutzen.</p>`;
  if (user) {
    show(tr('Einladung'), html`${what}<form>${go(i.project ? tr('Projekt öffnen') : tr('Weiter'))}</form>`, html`<p class="soft">Du bist angemeldet als ${user.name}.</p>`);
    form(() => accept({}), enter);
    return;
  }
  show(tr('Einladung'), html`${what}<form>${account()}${go(tr('Konto anlegen und öffnen'))}</form>`, html`<button type="button" class="link" id="d-login">Ich habe schon ein Konto</button>`);
  form(accept, enter);
  // After logging in, the invitation is still open and only needs a yes
  $('#d-login', box).addEventListener('click', () => login((d) => invitation(token, d.user, enter), { then: () => invitation(token, null, enter) }));
}

/** The program's address, opened in a normal browser. */
export function elsewhere() {
  show(tr('Federwerk läuft als Programm'), html`<p>Diese Seite gehört zum Programmfenster. In einem Browser zeigt sie nichts an, damit niemand sonst an deine Daten kommt.</p>`);
}

export function unreachable(retry) {
  show(tr('Federwerk ist nicht erreichbar'), html`<p>Der Server antwortet nicht. Prüfe deine Verbindung, oder ob der Server läuft.</p><button type="button" class="btn main wide" id="d-retry">Noch einmal versuchen</button>`);
  $('#d-retry', box).addEventListener('click', retry);
}
