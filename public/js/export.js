// The export dialog: manuscript and story bible as PDF or Markdown, and the
// whole project as a file. PDFs come from the browser's own print function; the
// program makes them without a detour.

import { $, esc, html, LANG, num, plural, tr } from './lib.js';
import { act, openDialog, toast } from './shell.js';
import { icon } from './icons.js';
import { db, exportProject, flush, server } from './store.js';
import { bibleHtml, bibleMd, manuscript, manuscriptHtml, manuscriptMd } from './manuscript.js';
import { S } from './story.js';
import { face, options } from './parts.js';
import { hosted, saveFile, slug } from './files.js';
import { api } from './api.js';

const WHAT = {
  text: { icon: 'pen-line', name: tr('Manuskript'), text: tr('Dein Text, Kapitel für Kapitel. Zum Lesen, Drucken und Einreichen.') },
  bible: { icon: 'users-round', name: tr('Story-Bibel'), text: tr('Figuren, Orte, Welt und Handlung zum Nachschlagen.') },
  project: { icon: 'hard-drive', name: tr('Ganzes Projekt'), text: tr('Eine Sicherung mit allem, auch Bildern. Federwerk kann sie wieder einlesen.') },
};
const PARTS = { people: tr('Figuren'), places: tr('Orte'), world: tr('Welt und Notizen'), plot: tr('Handlung') };
// What somebody chose last time, for the rest of the visit
const now = { what: 'text', as: 'pdf', layout: 'book', scope: '', titles: false, gaps: false, parts: Object.keys(PARTS), secrets: true };

const scopeOf = () => { const [kind, id] = now.scope.split(':'); return { book: kind === 'book' ? id : '', chapter: kind === 'chapter' ? id : '' }; };
const pages = () => manuscript(db.p, { ...scopeOf(), titles: now.titles, gaps: now.gaps });

function form() {
  const p = db.p, { chapterNo } = S();
  const scopes = { '': p.books.length > 1 ? tr('Alle Bände') : tr('Das ganze Buch'), ...(p.books.length > 1 ? Object.fromEntries(p.books.map((b, i) => ['book:' + b.id, tr`Band ${i + 1}: ${b.title}`])) : {}), ...Object.fromEntries(p.books.flatMap((b) => p.chapters.filter((c) => c.book === b.id)).map((c) => ['chapter:' + c.id, tr`Kapitel ${chapterNo.get(c.id) ?? ''}: ${c.title}`])) };
  if (!(now.scope in scopes)) now.scope = '';
  const radio = (name, value, label) => html`<label><input type="radio" name="${name}" value="${value}" ${now[name] === value ? 'checked' : ''}>${label}</label>`;
  const box = (name, label) => html`<label class="check"><input type="checkbox" name="${name}" ${now[name] ? 'checked' : ''}> ${label}</label>`;
  return html`<div class="exwhat" role="radiogroup" aria-label="Was möchtest du exportieren?">${Object.entries(WHAT).map(([k, w]) => html`<button type="button" role="radio" data-what="${k}" aria-checked="${String(k === now.what)}">${icon(w.icon)}<b>${w.name}</b><span>${w.text}</span></button>`)}</div>
    ${now.what === 'project' ? '' : html`<fieldset class="radios"><legend>Format</legend>${radio('as', 'pdf', hosted() ? tr('Druckfassung (HTML)') : tr('PDF'))}${radio('as', 'md', tr('Markdown'))}</fieldset>`}
    ${now.what === 'text' ? html`<label class="field"><span>Umfang</span><select name="scope">${options(scopes, now.scope)}</select></label>
      ${now.as === 'pdf' ? html`<fieldset class="radios"><legend>Seite</legend>${radio('layout', 'book', tr('Wie im Buch'))}${radio('layout', 'norm', tr('Normseite, 30 Zeilen zu 60 Zeichen'))}</fieldset>` : ''}
      <div class="checks2">${box('titles', tr('Szenentitel zeigen'))}${box('gaps', tr('Szenen ohne Text als Platzhalter zeigen'))}</div>` : ''}
    ${now.what === 'bible' ? html`<fieldset class="checks2"><legend>Inhalt</legend>${Object.entries(PARTS).map(([k, v]) => html`<label class="check"><input type="checkbox" name="part" value="${k}" ${now.parts.includes(k) ? 'checked' : ''}> ${v}</label>`)}${box('secrets', tr('Auch Geheimnisse'))}</fieldset>` : ''}
    <p class="soft" id="ex-note" role="status">${note()}</p>`;
}

function note() {
  if (now.what === 'project') return tr('Als JSON-Datei. Damit ziehst du auch auf einen anderen Rechner oder Server um.');
  if (now.what === 'bible') return now.as === 'md' ? tr('Markdown öffnen fast alle Schreib- und Notizprogramme.') : how();
  const m = pages(), have = m.volumes.flatMap((b) => b.chapters).reduce((n, c) => n + c.scenes.filter((s) => s.text).length, 0), { book, chapter } = scopeOf();
  const all = db.p.scenes.filter((s) => (chapter ? s.chapter === chapter : !book || db.p.chapters.find((c) => c.id === s.chapter)?.book === book)).length;
  if (!have) return tr('Hier gibt es noch keinen Text. Schreibe zuerst etwas im Schreibmodus.');
  return html`${plural(m.words, tr('Wort'), tr('Wörter'))} aus ${plural(have, tr('Szene'), tr('Szenen'))}.${all > have ? html` ${all - have === 1 ? tr('Eine Szene hat noch keinen Text.') : tr`${num(all - have)} Szenen haben noch keinen Text.`}` : ''} ${now.as === 'md' ? tr('Markdown behält Kursives und Fettes und lässt sich überall weiterbearbeiten, auch in Word.') : how()}`;
}
const how = () => (hosted() ? tr('Die Datei öffnest du im Browser und sicherst sie über „Drucken“ als PDF.') : server.pdf ? '' : tr('Es öffnet sich das Druckfenster. Wähle dort „Als PDF sichern“.'));

export function openExport(start = {}) {
  Object.assign(now, start);
  const { el, close } = openDialog(tr('Exportieren'), html`<form id="ex-form"></form>`, { cls: 'wide export', foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="button" class="btn quiet" id="ex-copy">${icon('copy')}Kopieren</button><button type="submit" form="ex-form" class="btn main" id="ex-go"></button>` });
  const f = $('#ex-form', el);
  const draw = () => {
    f.innerHTML = String(form());
    const none = now.what === 'text' && !pages().words && !now.gaps, pdf = now.what !== 'project' && now.as === 'pdf';
    $('#ex-go', el).innerHTML = String(html`${icon(pdf && !hosted() ? 'printer' : 'download')}${pdf && !hosted() ? tr('PDF erstellen') : tr('Speichern')}`);
    $('#ex-go', el).disabled = none || (now.what === 'bible' && !now.parts.length);
    $('#ex-copy', el).hidden = now.what === 'project' || now.as !== 'md' || none;
  };
  draw();
  f.addEventListener('click', (ev) => { const b = ev.target.closest('[data-what]'); if (b) { now.what = b.dataset.what; draw(); $(`[data-what="${now.what}"]`, f).focus(); } });
  f.addEventListener('change', (ev) => {
    const { name, value, checked, type } = ev.target;
    if (name === 'part') now.parts = checked ? [...now.parts, value] : now.parts.filter((x) => x !== value); else now[name] = type === 'checkbox' ? checked : value;
    draw();
    (type === 'radio' ? $(`[name="${name}"][value="${value}"]`, f) : name === 'part' ? $(`[name=part][value="${value}"]`, f) : $(`[name="${name}"]`, f))?.focus();
  });
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const go = $('#ex-go', el);
    if (go.disabled) return;
    go.disabled = true;
    // An open dialog hides the rest of the page from screen readers, and a PDF takes its headings from what they see
    if (now.what !== 'project' && now.as === 'pdf' && !hosted()) close();
    try { if (await make()) close(); } catch (err) { toast(err.message, { ms: 6000 }); } finally { go.disabled = false; }
  });
  $('#ex-copy', el).addEventListener('click', async () => { try { await navigator.clipboard.writeText(markdown()); toast(tr('Kopiert.')); } catch { toast(tr('Kopieren ist in dieser Ansicht nicht erlaubt.')); } });
}
act('export', () => openExport());
document.addEventListener('export', () => openExport());

const markdown = () => (now.what === 'bible' ? bibleMd(db.p, { parts: now.parts, secrets: now.secrets }) : manuscriptMd(pages()));

async function make() {
  await flush();
  const title = now.what === 'text' ? pages().title : db.p.title, name = slug(title), end = now.what === 'bible' ? tr('story-bibel') : tr('manuskript');
  if (now.what === 'project') return saveFile(`federwerk-${name}.json`, JSON.stringify(await exportProject(), null, 1), 'application/json');
  if (now.as === 'md') return saveFile(`${name}-${end}.md`, markdown(), 'text/markdown');
  return print(now.what === 'bible' ? bibleHtml(db.p, { parts: now.parts, secrets: now.secrets }, (e) => face(e, 'lg')) : manuscriptHtml(pages(), { layout: now.layout }), `${name}-${end}`, `${title}, ${now.what === 'bible' ? tr('Story-Bibel') : tr('Manuskript')}`);
}

/** Fills #print and hands it to the printer, the program or a file. Browsers suggest the title as the name of the PDF. */
async function print(markup, name, title) {
  $('#print')?.remove();
  const box = document.createElement('div');
  Object.assign(box, { id: 'print', innerHTML: markup, lang: db.p.lang || LANG });
  if (hosted()) return saveFile(`${name}.html`, page(box, title), 'text/html');
  document.body.append(box);
  // Fonts the page itself has not needed yet
  await Promise.all(['400 12px Vollkorn', 'italic 400 12px Vollkorn', '700 12px Vollkorn', '800 12px Vollkorn', '500 12px "Alegreya Sans"', '800 12px "Alegreya Sans"'].map((x) => document.fonts.load(x))).catch(() => { /* the fallbacks do as well */ });
  await Promise.all([...box.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  const before = document.title, done = () => { document.title = before; box.remove(); };
  document.title = title;
  if (server.pdf) {
    try { return await saveFile(`${name}.pdf`, await api('POST', 'pdf', {}, { raw: true }), 'application/pdf'); } finally { done(); }
  }
  addEventListener('afterprint', () => setTimeout(done, 300), { once: true });
  window.print();
  return true;
}
/** A file that stands on its own, for places where printing is not possible. */
function page(box, title) {
  const sheet = [...document.styleSheets].find((s) => s.href?.endsWith('print.css')), css = [...sheet.cssRules].map((r) => r.cssText).join('\n');
  return `<!DOCTYPE html>\n<html lang="${box.lang}">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title><style>\n${css}\n@media screen { #print { max-width: 720px; margin: 40px auto; padding: 0 20px; } }\n</style></head>\n<body>${box.outerHTML}</body>\n</html>\n`;
}

