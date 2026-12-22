// Where the data is, and what leaves this place. One source for the welcome
// window and the settings, so the promise is the same everywhere.

import { html, tr } from './lib.js';
import { icon } from './icons.js';
import { online, people, server } from './store.js';

/** solo: the program, server: a server people log in to, demo: only this browser. */
export const edition = () => (!online ? 'demo' : server.solo ? 'solo' : 'server');

const WHERE = { solo: tr('auf deinem Rechner'), server: tr('auf diesem Server'), demo: tr('in diesem Browser') };
const QUIET = {
  solo: tr('Federwerk wird nirgends gehostet und braucht kein Konto. Google Docs und KI sind aus, bis du sie selbst einrichtest.'),
  server: tr('Dahinter steht kein Dienst, der mitliest oder mitzählt.'),
  demo: tr('Was du hier eingibst, wird nirgends hochgeladen.'),
};
const OWN = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|host\.docker\.internal|\[?::1|[^.]+(:\d+)?$|.+\.(local|lan|home|fritz\.box)(:\d+)?$)/;

/** What may leave this place right now: { docs, ai }. */
const leaving = ({ google = null, ai = false }) => ({ docs: online && (people.google.length > 0 || !!google?.connected), ai: ai && !(online && OWN.test(server.aiHost)) });

/** The promise in one line. It names the exceptions as soon as there are any. */
export function promise(state = {}) {
  const at = edition(), out = leaving(state), names = [out.docs && tr('dein Text in Google Docs'), out.ai && tr('Fragen an die KI')].filter(Boolean);
  return html`<p class="private">${icon('shield-check')}<span><b>${names.length ? tr('Deine Daten liegen') : tr('Alles bleibt')} ${WHERE[at]}.</b> ${names.length ? tr`Hinaus geht nur, was du selbst anstößt: ${names.join(tr(' und '))}.` : QUIET[at]}</span></p>`;
}

/** What is stored where, line by line. */
export function whatLeaves(state = {}) {
  const at = edition(), out = leaving(state);
  const rows = [
    ['hard-drive', tr('Deine Projekte'), { solo: tr('In einer Datei auf diesem Rechner.'), server: tr('In einer Datei auf dem Server. Wer ihn verwaltet, kommt an sie heran.'), demo: tr('Im Speicher dieses Browsers. Löschst du die Browserdaten, sind sie weg.') }[at], false],
    ['file-text', tr('Google Docs'), at === 'demo' ? tr('Gibt es in der Demo nicht. Nichts geht an Google.') : out.docs ? tr('Verbunden. An Google gehen Titel von Kapiteln und Szenen und der Text, der dort steht. Figuren, Beziehungen und Notizen nicht.') : tr('Nicht verbunden. Nichts geht an Google.'), out.docs],
    ['message-circle', tr('KI-Hilfe'), !state.ai ? tr('Aus. Nichts geht an eine KI.') : at === 'demo' ? tr('Fragen gehen an Claude, aber nur, wenn du eine stellst.') : out.ai ? tr`Fragen gehen an ${server.aiHost}, aber nur, wenn du eine stellst.` : tr`Läuft auf eigener Hardware (${server.aiHost}). Fragen bleiben in deinem Netz.`, out.ai],
    ['cloud-off', tr('Sonst'), tr('Nichts. Keine Statistik, keine Werbung, keine Suche nach Updates.'), false],
  ];
  return html`<ul class="leaves">${rows.map(([i, name, text, leaves]) => html`<li class="${leaves ? 'out' : ''}">${icon(i)}<div><b>${name}</b><span>${text}</span></div></li>`)}</ul>`;
}
