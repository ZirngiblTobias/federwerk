// Project page: premise, connections, volumes, people, Google Docs and export.

import { html, LANG, plural, tr, uid } from '../lib.js';
import { act, redraw, toast } from '../shell.js';
import { icon } from '../icons.js';
import { commit, db, emit, expert, importProject, online, status, ui } from '../store.js';
import { S, ofType } from '../story.js';
import { QUOTES } from '../prose.js';
import { area, field, pick, text } from '../parts.js';
import { linksSection } from './shelf.js';
import '../export.js';
import { peopleSection } from '../people.js';
import { googleSection } from '../google.js';
import { historySection } from '../history.js';
import { calendarLine } from '../calendar-editor.js';

let root;

function draw() {
  const p = db.p;
  redraw(root.firstElementChild, html`<section class="premise"><input class="title" data-bind="project:x:title" value="${p.title}" aria-label="Titel des Projekts" autocomplete="off">${area('project:x:logline', p.logline, { placeholder: tr('Worum geht es in einem Satz?'), cls: 'lead', label: tr('Worum geht es in einem Satz?') })}
      <div class="two">${field(tr('Genre'), text('project:x:genre', p.genre))}${field(tr('Themen'), text('project:x:themes', (p.themes || []).join(', '), { as: 'list', placeholder: tr('durch Komma getrennt') }))}</div>
      <div class="three">${field(tr('Geschrieben von'), text('project:x:author', p.author, { placeholder: tr('Name auf dem Titelblatt') }))}${field(tr('Sprache des Textes'), pick('project:x:lang', { de: tr('Deutsch'), en: tr('Englisch') }, p.lang || LANG))}${field(tr('Anführungszeichen'), pick('project:x:quotes', Object.fromEntries(Object.entries(QUOTES).map(([k, q]) => [k, tr`${q[0]}so${q[1]}`])), p.quotes || (p.lang === 'en' || (!p.lang && LANG === 'en') ? 'english' : 'low')))}</div>
      <p class="soft">${plural(ofType('character').length, tr('Figur'), tr('Figuren'))}, ${plural(ofType('place').length, tr('Ort'), tr('Orte'))}, ${plural(p.relations.length, tr('Faden'), tr('Fäden'))}, ${plural(p.scenes.length, tr('Szene'), tr('Szenen'))}</p></section>
    ${linksSection()}${googleSection()}${peopleSection()}
    ${expert() || p.books.length > 1 ? html`<section class="vols"><h2>Bände</h2><p class="soft">Alle Bände teilen sich Figuren, Orte und Weltwissen.</p><ul class="books">${p.books.map((b, i) => html`<li><span class="nr">${i + 1}</span>${text(`book:${b.id}:title`, b.title, { cls: 'strong', label: tr`Titel von Band ${i + 1}` })}<span class="soft">${plural(S().all.filter((s) => S().chapterOf.get(s.chapter).book === b.id).length, tr('Szene'), tr('Szenen'))}</span>${p.books.length > 1 ? html`<button type="button" class="ib sm" data-act="book-delete" data-id="${b.id}" aria-label="Band löschen">${icon('trash-2')}</button>` : ''}</li>`)}</ul><button type="button" class="btn quiet" data-act="book-new">${icon('plus')}Band hinzufügen</button></section>` : ''}
    ${expert() || p.calendar ? html`<section class="cal"><h2>Kalender</h2><p class="soft">${calendarLine()}</p><button type="button" class="btn quiet" data-act="calendar">${icon('calendar-days')}Kalender ändern</button></section>` : ''}
    ${historySection()}
    <section class="files"><h2>Exportieren und sichern</h2><p class="soft">Manuskript und Story-Bibel als PDF oder Markdown, das ganze Projekt als Datei.</p><div class="btnrow"><button type="button" class="btn main" data-act="export">${icon('download')}Exportieren</button><label class="btn quiet file">${icon('upload')}Projekt einlesen<input type="file" data-change="import-json" accept="application/json,.json"></label></div>
      ${online ? '' : html`<p class="soft">${status.state === 'full' ? tr('Der Speicher dieses Browsers ist voll. Sichere dein Projekt als Datei und entferne große Bilder.') : tr('In der Demo liegen deine Daten nur in diesem Browser. Eine gesicherte Datei lässt sich in das Programm oder die Server-Version einlesen.')}</p>`}</section>`);
}

act('import-json', async (d, el) => { try { await importProject(JSON.parse(await el.files[0].text())); toast(tr`„${db.p.title}“ eingelesen.`); location.hash = 'netz'; } catch (err) { toast(err instanceof SyntaxError ? tr('Die Datei ist kein gültiges Projekt.') : err.message); } });
act('book-new', () => { const id = uid('b'); commit('Band hinzufügen', (p) => p.books.push({ id, title: tr`Band ${p.books.length + 1}` })); });
act('book-delete', async ({ id }) => {
  const b = db.p.books.find((x) => x.id === id), chapters = db.p.chapters.filter((c) => c.book === id);
  if (chapters.length) { toast(tr`Verschiebe oder lösche zuerst die ${plural(chapters.length, tr('Kapitel'), tr('Kapitel'))} von „${b.title}“.`); return; }
  commit('Band löschen', (p) => { p.books = p.books.filter((x) => x.id !== id); });
  if (ui.book === id) { ui.book = db.p.books[0].id; emit({}); }
});
export default { title: tr('Projekt'), tools: () => '', render(el) { root = el; el.innerHTML = '<div class="project"></div>'; draw(); }, update: draw };
