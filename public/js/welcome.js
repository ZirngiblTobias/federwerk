// How to begin: how much to show and which example to try it with. Opens on the
// first visit and again whenever somebody starts the whole tour.

import { $$, html, LANG, LANGS, plural, tr } from './lib.js';
import { openDialog, segmented } from './shell.js';
import { face, stitchOf } from './parts.js';
import { icon } from './icons.js';
import { db, prefs } from './store.js';
import { applies, GUIDE } from './guide.js';
import { SAMPLES } from './samples.js';
import { edition } from './privacy.js';

export const MODES = {
  simple: { name: tr('Einfach'), text: tr('Figuren, Orte, Szenen und ihre Beziehungen. Mehr nicht.'), more: tr('Gut zum Einstieg und für alle, die einfach losschreiben wollen.') },
  expert: { name: tr('Experte'), text: tr('Alles: Zeitregler, Karte, Stammbaum, Plotraster, Zeitachse, Spannungsbogen, Prüfung und mehr.'), more: tr('Gut für verwickelte Handlungen, Reihen und erfundene Welten.') },
};
const areas = (mode) => GUIDE.filter((c) => c.route && c.id !== 'start' && applies(c, { expert: mode === 'expert', edition: edition() })).length;
const braid = { simple: ['love'], expert: ['family', 'love', 'friend', 'secret', 'work'] };

/** The two modes as cards to choose from. */
export const modeCards = (value, action) => html`<div class="modes" role="radiogroup" aria-label="Einfach oder Experte">${Object.entries(MODES).map(([k, m]) => html`<button type="button" role="radio" ${action} data-value="${k}" aria-checked="${String(k === value)}"><span class="braid" aria-hidden="true">${braid[k].map((t) => stitchOf(t, 440))}</span><b>${m.name}</b><span>${m.text}</span><small>${m.more}</small><em>${plural(areas(k), tr('Bereich'), tr('Bereiche'))}</em></button>`)}</div>`;

/** The examples as cards, with the faces of their cast. own adds the open project. */
export function sampleCards(value, own) {
  const card = (k, { name, title, people, size }) => html`<button type="button" role="radio" data-sample="${k}" aria-checked="${String(k === value)}"><span class="castrow" aria-hidden="true">${people.slice(0, 8).map((p) => face(p, 'sm'))}</span><b>${name}</b><i>${title}</i><small>${plural(size.characters, tr('Figur'), tr('Figuren'))}, ${plural(size.places, tr('Ort'), tr('Orte'))}, ${plural(size.scenes, tr('Szene'), tr('Szenen'))}</small></button>`;
  const mine = () => { const of = (t) => db.p.entities.filter((e) => e.type === t); return { name: tr('Mein Projekt'), title: db.p.title, people: of('character'), size: { characters: of('character').length, places: of('place').length, scenes: db.p.scenes.length } }; };
  return html`<div class="samples" role="radiogroup" aria-label="Beispiel">${Object.entries(SAMPLES).map(([k, s]) => card(k, s))}${own ? card('own', mine()) : ''}</div>`;
}

/**
 * Asks for mode and example. Resolves to { mode, sample, yes } or to null if
 * the dialog was closed. sample is empty if there was nothing to choose. first
 * is the very first visit: then the language can be changed as well.
 */
export function chooseStart({ title, intro = '', modes = true, samples = true, own = false, yes, no, first = false }) {
  return new Promise((resolve) => {
    let mode = prefs.mode || 'simple', sample = !samples ? '' : own ? 'own' : db.p.sample || 'short', answer = null;
    const { el, close } = openDialog(title, html`${first ? html`<div class="langline">${segmented('lang', LANGS, LANG, tr('Sprache'))}</div>` : ''}${intro}
      ${modes ? html`<h3>Wie viel soll Federwerk dir zeigen?</h3>${modeCards(mode, html`data-pick`)}` : ''}
      ${samples ? html`<h3>Womit möchtest du es ausprobieren?</h3>${sampleCards(sample, own)}` : ''}
      ${modes ? html`<p class="soft">${samples ? tr('Beides kannst du') : tr('Das kannst du')} jederzeit ändern, dabei geht nichts verloren.</p>` : ''}`,
    { cls: 'wide welcome', stay: first, onClose: () => resolve(answer), foot: html`<button type="button" class="btn quiet" data-go="">${no}</button><button type="button" class="btn main" data-go="1" autofocus>${icon('compass')}${yes}</button>` });
    const mark = (sel, on) => $$(sel, el).forEach((x) => x.setAttribute('aria-checked', String(on(x))));
    el.addEventListener('click', (ev) => {
      const m = ev.target.closest('[data-pick]'), s = ev.target.closest('[data-sample]'), go = ev.target.closest('[data-go]');
      if (m) { mode = m.dataset.value; mark('[data-pick]', (x) => x === m); }
      if (s) { sample = s.dataset.sample; mark('[data-sample]', (x) => x === s); }
      if (go) { answer = { mode, sample, yes: !!go.dataset.go }; close(); }
    });
  });
}
