// Both languages are complete: the interface, the messages of the server and
// the two examples.

import test from 'node:test';
import assert from 'node:assert/strict';
import en from '../public/js/lang/en.js';
import samples from '../public/js/lang/en-samples.js';
import { eachRun, fill, IDS, low, noun, sourceOf, translate } from '../public/js/i18n.js';
import { GUIDE } from '../public/js/guide.js';
import { LINKS, PACKS } from '../public/js/library.js';
import * as schema from '../public/js/schema.js';
import { sampleProject } from '../public/js/sample.js';
import { shortSample } from '../public/js/sample-short.js';
import { collect } from '../scripts/texts.js';

const marks = (s) => [...new Set(s.match(/\{\d+\}/g) || [])].sort().join(' ');
const tags = (s) => (s.match(/<\/?\w+[^>]*>/g) || []).sort().join(' ');

test('every text of the app has its English, and no more than that', () => {
  const found = collect();
  assert.deepEqual([...found.keys()].filter((k) => en[k] === undefined), []);
  assert.deepEqual(Object.keys(en).filter((k) => !found.has(k)), []);
});

test('translations keep values, markup and the space around them', () => {
  for (const [de, text] of Object.entries(en)) {
    assert.equal(marks(text), marks(de), de);
    assert.equal(tags(text), tags(de), de);
    assert.equal(/^\s/.test(text) + /\s$/.test(text), /^\s/.test(de) + /\s$/.test(de), de);
    assert.ok(!/[„äöüß]/.test(text.replace(/Kishōtenketsu|Süderwatt/g, '')), text);
  }
});

test('both examples are complete in English', () => {
  const left = new Set(), names = new Set();
  const walk = (v, key) => {
    if (typeof v === 'string') { if (samples[v] === undefined && /[äöüß„»]|\p{L}+ \p{L}+/u.test(v) && !['id', 'ref', 'image'].includes(key)) left.add(v); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) ? key : k);
  };
  for (const p of [shortSample(), sampleProject()]) { for (const e of p.entities) if (e.type === 'character') names.add(e.name); walk(p, ''); }
  assert.deepEqual([...left].filter((s) => !names.has(s) && !['Jette Harms', 'Pastor Claasen'].includes(s)), []);
  for (const [de, text] of Object.entries(samples)) assert.ok(!/[„“»«]/.test(de) || !/[„»«]/.test(text), text);
});

test('the English examples are as long as they say', () => {
  const deep = (v) => (typeof v === 'string' ? samples[v] ?? v : Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : v);
  const p = shortSample(deep), sum = (list) => list.reduce((n, x) => n + x.words, 0);
  assert.equal(p.title, 'Shelf 14');
  assert.ok(sum(p.scenes) > 600);
  assert.equal(sum(p.log), sum(p.scenes));
});

test('values and icons in a template keep their places', () => {
  const swap = (strings) => eachRun(sourceOf(strings), (key) => ({ '{1} von {2}': '{2}: {1}', Weiter: 'Next' })[key] ?? key);
  const run = (strings, ...v) => swap(strings).replace(/\ue000(\d+)\ue001/g, (m, i) => v[i]);
  assert.equal(run`<p title="${1} von ${2}">${'*'}Weiter</p>`, '<p title="2: 1">*Next</p>');
  assert.equal(run`<b>${3} von ${4}</b>`, '<b>4: 3</b>');
  assert.equal(fill('{2} {1} {3}', ['a', 'b']), 'b a {3}');
});

test('what names a view, a control or a color is never taken for a text', () => {
  const ids = [];
  const walk = (v, key) => { if (typeof v === 'string') { if (/^[a-z0-9-]+$|^[.#[]/.test(v) && en[v] !== undefined && !IDS.has(key)) ids.push(`${key}: ${v}`); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) ? key : k); };
  for (const table of [GUIDE, schema.TYPES, schema.ROLES, schema.FIELDS, schema.RELATIONS, schema.STATUS, schema.TEMPLATES, LINKS, PACKS]) walk(table, '');
  assert.deepEqual(ids, []);
});

test('messages with values in them are translated as well', () => {
  assert.equal(translate(en, 'Zu viele Versuche. Bitte warte 15 Minuten.'), 'Too many attempts. Please wait 15 minutes.');
  assert.equal(translate(en, 'Bitte melde dich an.'), 'Please log in.');
  assert.equal(translate(en, 'Davon weiß das Wörterbuch nichts.'), 'Davon weiß das Wörterbuch nichts.');
});

test('German keeps its capital letters and forms', () => {
  assert.equal(noun(1, 'Kapitel', 'Kapitel'), 'Kapitel');
  assert.equal(noun(2, 'Szene', 'Szenen'), 'Szenen');
  assert.equal(low('Figur'), 'Figur');
});
