// Turns a project into something to read: the manuscript and the story bible,
// each as Markdown or as pages to print. Pure functions on project data.

import { countWords, esc, fmtDate, LANG, tr } from './lib.js';
import { FIELDS, RELATIONS, ROLES, TYPES } from './schema.js';
import { BREAK, isBreak, split, toHtml } from './prose.js';

/** Chapters with their scenes in reading order. book: id of a volume, or '' for all. */
const outline = (p, book) => p.books.filter((b) => !book || b.id === book).map((b) => ({ ...b, chapters: p.chapters.filter((c) => c.book === b.id).map((c, i) => ({ ...c, no: i + 1, scenes: p.scenes.filter((s) => s.chapter === c.id) })) }));

/** The few words the app adds to a manuscript are in the language of the book, whatever the interface speaks. */
const BOOK = { de: { chapter: (n) => `Kapitel ${n}`, words: (n) => `${n.toLocaleString('de-DE')} ${n === 1 ? 'Wort' : 'Wörter'}` }, en: { chapter: (n) => `Chapter ${n}`, words: (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'word' : 'words'}` } };

/* ------------------------------------------------------------ manuscript */

/**
 * options: book, chapter (ids, '' for all), titles (scene titles), gaps (show
 * scenes that have no text yet with what is planned for them).
 */
export function manuscript(p, { book = '', chapter = '', titles = false, gaps = false } = {}) {
  const volumes = outline(p, book).map((b) => ({ title: b.title, chapters: b.chapters.filter((c) => !chapter || c.id === chapter).map((c) => ({ no: c.no, title: c.title, scenes: c.scenes.map((s) => ({ title: titles ? s.title : '', text: p.texts[s.id] || '', plan: gaps && !p.texts[s.id] ? [s.title, s.summary].filter(Boolean).join(': ') : '' })).filter((s) => s.text || s.plan) })).filter((c) => c.scenes.length) })).filter((b) => b.chapters.length);
  const one = volumes.length === 1;
  return { lang: p.lang || LANG, title: one && book ? volumes[0].title : p.title, author: p.author || '', genre: p.genre || '', volumes, one, single: !!chapter, words: volumes.flatMap((b) => b.chapters).flatMap((c) => c.scenes).reduce((n, s) => n + countWords(s.text), 0) };
}

/** "Kapitel 3" and its title, or only the title if that says the same. */
const heading = (c, lang) => { const t = c.title.trim(), no = BOOK[lang].chapter(c.no); return /^(kapitel|chapter)\s*\d+/i.test(t) || !t ? ['', t || no] : [no, t]; };

export function manuscriptMd(m) {
  const o = [`# ${m.title}`, ''];
  if (m.author) o.push(`*${m.author}*`, '');
  for (const b of m.volumes) {
    if (!m.one) o.push(`# ${b.title}`, '');
    for (const c of b.chapters) {
      o.push(`## ${heading(c, m.lang).filter(Boolean).join(': ')}`, '');
      c.scenes.forEach((s, i) => {
        if (s.title) o.push(`### ${s.title}`, ''); else if (i) o.push(BREAK, '');
        // A single line break only survives in Markdown with two spaces before it
        o.push(s.plan ? `*[${s.plan}]*` : split(s.text).map((x) => (isBreak(x) ? BREAK : x.replace(/^(#{1,6}\s|[-+]\s|>|\d+[.)]\s)/, '\\$1').replace(/\n/g, '  \n'))).join('\n\n'), '');
      });
    }
  }
  return o.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** Pages for the printer. layout: book or norm (the standard page publishers ask for). */
export function manuscriptHtml(m, { layout = 'book' } = {}) {
  const pages = m.volumes.map((b) => `${m.one ? '' : `<section class="p-title p-vol"><h1>${esc(b.title)}</h1></section>`}${b.chapters.map((c) => {
    const [no, title] = heading(c, m.lang);
    return `<section class="p-ch"><h2>${no ? `<small>${esc(no)}</small> ` : ''}${esc(title)}</h2>${c.scenes.map((s, i) => `${i && !s.title ? `<p class="sb">${BREAK}</p>` : ''}${s.title ? `<h3>${esc(s.title)}</h3>` : ''}${s.plan ? `<p class="p-plan">[${esc(s.plan)}]</p>` : toHtml(s.text)}`).join('')}</section>`;
  }).join('')}`).join('');
  const size = layout === 'norm' ? BOOK[m.lang].words(m.words) : m.genre;
  return `<div class="p-doc p-${layout}">${m.single ? '' : `<section class="p-title">${m.author ? `<p class="p-by">${esc(m.author)}</p>` : ''}<h1>${esc(m.title)}</h1>${size ? `<p class="p-meta">${esc(size)}</p>` : ''}</section>`}${pages}</div>`;
}

/* ------------------------------------------------------------ story bible */

const PARTS = { people: ['character'], places: ['place'], world: ['group', 'item', 'lore', 'note'] };

/**
 * The bible as a list of blocks: { h, t, e } headings, { p } paragraphs and
 * { list: [[label, value]] } facts. parts: people, places, world, plot.
 * secrets: false leaves out what characters hide.
 */
export function bible(p, { parts = ['people', 'places', 'world', 'plot'], secrets = true } = {}) {
  const out = [], name = (id) => p.entities.find((e) => e.id === id)?.name || '';
  for (const part of ['people', 'places', 'world']) if (parts.includes(part)) for (const type of PARTS[part]) {
    const list = p.entities.filter((e) => e.type === type);
    if (type === 'character') list.sort((a, b) => ROLES[a.role || 'support'].rank - ROLES[b.role || 'support'].rank);
    if (!list.length) continue;
    out.push({ h: 1, t: TYPES[type].many });
    for (const e of list) {
      out.push({ h: 2, t: e.name, sub: type === 'character' ? ROLES[e.role || 'support'].name : '', e });
      if (e.summary) out.push({ p: e.summary });
      const facts = [];
      if (e.aliases?.length) facts.push([tr('Auch bekannt als'), e.aliases.join(', ')]);
      for (const f of FIELDS[type].flatMap((g) => g.fields)) {
        const v = e[f.key];
        if (!v || f.key === 'role' || (!secrets && f.key === 'secret')) continue;
        facts.push([f.label, f.kind === 'date' ? fmtDate(v) : f.kind === 'place' ? name(v) : f.kind === 'select' ? f.options[v] || v : String(v)]);
      }
      if (e.members?.length) facts.push([tr('Mitglieder'), e.members.map(name).filter(Boolean).join(', ')]);
      for (const c of e.custom || []) if (c.label && c.value) facts.push([c.label, c.value]);
      if (facts.length) out.push({ list: facts });
      const ties = p.relations.filter((r) => (r.from === e.id || r.to === e.id) && (secrets || r.type !== 'secret')).map((r) => [name(r.from === e.id ? r.to : r.from), r.label || RELATIONS[r.type].name]).filter(([n]) => n);
      if (ties.length && type === 'character') out.push({ h: 3, t: tr('Fäden') }, { list: ties });
    }
  }
  if (parts.includes('plot')) {
    if (p.scenes.length) out.push({ h: 1, t: tr('Handlung') });
    const books = outline(p, '');
    for (const b of books) for (const c of b.chapters) {
      if (!c.scenes.length) continue;
      out.push({ h: 2, t: `${books.length > 1 ? `${b.title}, ` : ''}${heading(c, LANG).filter(Boolean).join(': ')}` });
      for (const s of c.scenes) {
        const where = [s.pov && name(s.pov), s.place && name(s.place), fmtDate(s.when)].filter(Boolean).join(', ');
        out.push({ h: 3, t: s.title, sub: where });
        if (s.summary) out.push({ p: s.summary });
        const facts = [[tr('Ziel'), s.goal], [tr('Hindernis'), s.conflict], [tr('Ausgang'), s.outcome]].filter(([, v]) => v);
        if (facts.length) out.push({ list: facts });
      }
    }
    if (p.seeds.length) out.push({ h: 1, t: tr('Andeutungen') }, { list: p.seeds.map((s) => { const title = (id) => p.scenes.find((x) => x.id === id)?.title; return [s.title, [title(s.setup), title(s.payoff)].map((x) => x || tr('offen')).join(' → ') + (s.note ? `. ${s.note}` : '')]; }) });
  }
  return out;
}

const mdText = (s) => String(s).trim().replace(/\s*\n\s*/g, ' ');
export function bibleMd(p, options) {
  const o = [`# ${p.title}`, '', p.genre && `*${p.genre}*`, '', p.logline, ''];
  for (const b of bible(p, options)) {
    if (b.h) o.push(`${'#'.repeat(b.h + 1)} ${b.t}${b.sub ? ` (${b.sub})` : ''}`, '');
    if (b.p) o.push(b.p.trim(), '');
    if (b.list) o.push(...b.list.map(([k, v]) => `- **${k}:** ${mdText(v)}`), '');
  }
  return o.filter((x) => x !== undefined && x !== false).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
/** face(entity) returns the markup of a picture. */
export function bibleHtml(p, options, face = () => '') {
  const para = (s) => String(s).trim().split(/\n+/).map((x) => `<p>${esc(x)}</p>`).join('');
  let o = '', open = false;
  const end = () => { if (open) o += '</div></article>'; open = false; };
  for (const b of bible(p, options)) {
    if (b.h === 1) { end(); o += `<h2>${esc(b.t)}</h2>`; }
    if (b.h === 2) { end(); o += `<article>${b.e ? `<div class="p-pic">${face(b.e)}</div>` : ''}<div class="p-text"><h3>${esc(b.t)}${b.sub ? ` <small>${esc(b.sub)}</small>` : ''}</h3>`; open = true; }
    if (b.h === 3) o += `<h4>${esc(b.t)}${b.sub ? ` <small>${esc(b.sub)}</small>` : ''}</h4>`;
    if (b.p) o += para(b.p);
    if (b.list) o += `<dl>${b.list.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v).replace(/\n/g, '<br>')}</dd>`).join('')}</dl>`;
  }
  end();
  return `<div class="p-doc p-bible"><section class="p-head"><h1>${esc(p.title)}</h1>${p.genre || p.author ? `<p class="p-meta">${esc([p.author, p.genre].filter(Boolean).join(', '))}</p>` : ''}${p.logline ? `<p class="p-lead">${esc(p.logline)}</p>` : ''}</section>${o}</div>`;
}
