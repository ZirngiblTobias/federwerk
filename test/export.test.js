// What leaves the app to be read elsewhere: manuscript and story bible.

import test from 'node:test';
import assert from 'node:assert/strict';
import { bible, bibleHtml, bibleMd, manuscript, manuscriptHtml, manuscriptMd } from '../public/js/manuscript.js';
import { shortSample } from '../public/js/sample-short.js';
import { sampleProject } from '../public/js/sample.js';

const scene = (id, chapter, text = '', more = {}) => ({ id, chapter, title: `Szene ${id}`, summary: '', ...more, text });
/** A small project: two chapters, one of them without a title of its own. */
function project(list, more = {}) {
  return { title: 'Probe', author: 'Ada <b>', genre: '', logline: '', books: [{ id: 'b1', title: 'Probe' }], chapters: [{ id: 'c1', book: 'b1', title: 'Anfang' }, { id: 'c2', book: 'b1', title: 'Kapitel 2' }], entities: [], relations: [], seeds: [], scenes: list.map(({ text: _t, ...s }) => s), texts: Object.fromEntries(list.filter((s) => s.text).map((s) => [s.id, s.text])), ...more };
}

test('a manuscript as Markdown keeps emphasis, breaks and odd beginnings', () => {
  const p = project([scene('a', 'c1', 'Eins *kursiv* und **fett**.\n\n***\n\n# keine Überschrift\n\n1. kein Punkt\nzweite Zeile'), scene('b', 'c1', 'Nächste Szene.'), scene('c', 'c2', 'Ende.')], { lang: 'de' });
  assert.equal(manuscriptMd(manuscript(p)), '# Probe\n\n*Ada <b>*\n\n## Kapitel 1: Anfang\n\nEins *kursiv* und **fett**.\n\n***\n\n\\# keine Überschrift\n\n\\1. kein Punkt  \nzweite Zeile\n\n***\n\nNächste Szene.\n\n## Kapitel 2\n\nEnde.\n');
});

test('chapters are counted in the language of the book', () => {
  const p = project([scene('a', 'c1', 'One.')], { lang: 'en' });
  assert.match(manuscriptMd(manuscript(p)), /## Chapter 1: Anfang/);
  assert.match(manuscriptHtml(manuscript(p), { layout: 'norm' }), /<small>Chapter 1<\/small> Anfang/);
  assert.match(manuscriptHtml(manuscript(p), { layout: 'norm' }), />1 word</);
});

test('one chapter, scene titles and what is still missing', () => {
  const p = project([scene('a', 'c1', 'Da.'), scene('b', 'c1', '', { summary: 'Hier <fehlt> etwas.' }), scene('c', 'c2', 'Ende.')]);
  const all = manuscriptMd(manuscript(p, { titles: true, gaps: true }));
  assert.match(all, /### Szene a\n\nDa\.\n\n### Szene b\n\n\*\[.*Hier <fehlt> etwas\.\]\*/);
  const one = manuscript(p, { chapter: 'c2' });
  assert.equal(one.words, 1);
  assert.ok(!manuscriptMd(one).includes('Da.'));
});

test('nothing in a text becomes markup', () => {
  const html = manuscriptHtml(manuscript(project([scene('a', 'c1', '<script>alert(1)</script> & *<i>schräg</i>*')])));
  assert.ok(!/<script|<i>schräg/.test(html), html);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /Ada &lt;b&gt;/);
});

test('the story bible can keep secrets to itself', () => {
  for (const p of [shortSample(), sampleProject()]) {
    const secrets = p.entities.map((e) => e.secret).filter(Boolean);
    assert.ok(secrets.length > 2);
    const open = bibleMd(p, { secrets: true }), closed = bibleMd(p, { secrets: false });
    for (const s of secrets) { assert.ok(open.includes(s), s); assert.ok(!closed.includes(s), s); }
    for (const r of p.relations.filter((x) => x.type === 'secret' && x.label)) assert.ok(!closed.includes(`:** ${r.label}\n`), r.label);
  }
});

test('the story bible holds only the parts somebody asked for', () => {
  const p = shortSample();
  assert.deepEqual(bible(p, { parts: ['places'] }).filter((b) => b.h === 1).map((b) => b.t), ['Orte']);
  assert.ok(bibleHtml(p, { parts: ['people'] }).includes('Ines Falk'));
  assert.ok(!bibleHtml(p, { parts: ['people'] }).includes('Fundbüro</h3>'));
});
