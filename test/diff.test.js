// The shared change engine: diff, apply, order and concurrent edits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, checkOps, diff, join, same } from '../public/js/diff.js';
import { clean, cleanTouched, THREAD_COLORS } from '../public/js/model.js';
import { emptyProject, sampleProject } from '../public/js/sample.js';

const copy = (x) => structuredClone(x);
const pick = (n) => Math.floor(Math.random() * n);

/** Makes random edits of every kind to a project. */
function scramble(p, rounds) {
  for (let i = 0; i < rounds; i++) {
    const s = p.scenes[pick(p.scenes.length)], e = p.entities[pick(p.entities.length)];
    [
      () => { s.title = 'T' + pick(999); },
      () => { s.cast = s.cast.slice(1); },
      () => { (s.mood ||= {})[e.id] = pick(3); },
      () => { p.scenes.splice(pick(p.scenes.length), 1); },
      () => { p.scenes.splice(pick(p.scenes.length), 0, { id: 'n' + i + pick(1e6), chapter: p.chapters[0].id, title: 'neu', when: '', place: '', pov: '', cast: [], threads: [], tension: 5, status: 'idea', words: 0, target: 0, summary: '' }); },
      () => { p.scenes.push(p.scenes.shift()); },
      () => { p.entities.reverse(); },
      () => { delete e.look; e.want = 'x' + i; },
      () => { p.log.push({ date: `2030-01-${String(10 + (i % 18)).padStart(2, '0')}`, words: i }); },
      () => { p.board.items.push(p.board.items.shift()); },
      () => { p.texts[s.id] = 'Text ' + i; },
      () => { const rows = (p.texts[s.id] || 'Anfang').split('\n\n'); rows.splice(pick(rows.length + 1), pick(2), 'Absatz ' + i, 'Noch einer'); p.texts[s.id] = rows.join('\n\n'); },
      () => { p.texts[s.id] = (p.texts[s.id] || '') + ' und weiter'; },
    ][pick(13)]();
  }
  p.log = [...new Map(p.log.map((l) => [l.date, l])).values()];
  return p;
}

test('replaying a diff gives exactly the new state, and the reverse diff the old one', () => {
  for (let i = 0; i < 300; i++) {
    const a = sampleProject(), b = scramble(copy(a), 1 + pick(12));
    assert.ok(same(apply(copy(a), diff(a, b)), b));
    assert.ok(same(apply(copy(b), diff(b, a)), a));
  }
});

test('ops survive JSON and pass the server check', () => {
  const a = sampleProject(), b = scramble(copy(a), 20);
  const ops = JSON.parse(JSON.stringify(diff(a, b)));
  checkOps(ops);
  assert.ok(same(apply(copy(a), ops), b));
});

test('two people editing at once end up with the same project', () => {
  for (let i = 0; i < 200; i++) {
    const base = sampleProject(), mine = scramble(copy(base), 6), theirs = scramble(copy(base), 6);
    const a = diff(base, mine), b = diff(base, theirs);
    const server = apply(apply(copy(base), a), b);
    // Client A receives B's change after its own; client B rebases its change onto A's
    const clientA = apply(copy(mine), b);
    const clientB = apply(apply(copy(base), a), b);
    assert.ok(same(clientA, server));
    assert.ok(same(clientB, server));
  }
});

test('edits to different fields of one scene are both kept', () => {
  const base = sampleProject(), a = copy(base), b = copy(base);
  a.scenes[3].title = 'Von A'; b.scenes[3].summary = 'Von B';
  const out = apply(apply(copy(base), diff(base, a)), diff(base, b));
  assert.equal(out.scenes[3].title, 'Von A');
  assert.equal(out.scenes[3].summary, 'Von B');
});

test('moving a scene does not undo a scene somebody else added', () => {
  const base = sampleProject(), a = copy(base), b = copy(base);
  a.scenes.unshift(a.scenes.pop());
  b.scenes.splice(5, 0, { ...copy(b.scenes[0]), id: 'extra' });
  const out = apply(apply(copy(base), diff(base, b)), diff(base, a));
  assert.equal(out.scenes[0].id, base.scenes.at(-1).id);
  const at = out.scenes.findIndex((s) => s.id === 'extra');
  assert.equal(out.scenes[at - 1].id, base.scenes[4].id);
});

test('typing joins into one operation', () => {
  const ops = ['A', 'Ab', 'Abc'].map((v) => ({ o: 'set', p: ['title'], v })).reduce((all, op) => join(all, [op]), []);
  assert.deepEqual(ops, [{ o: 'set', p: ['title'], v: 'Abc' }]);
});

test('dangerous paths are refused and never applied', () => {
  const evil = [{ o: 'set', p: ['__proto__', 'polluted'], v: 1 }];
  assert.throws(() => checkOps(evil));
  apply({}, evil);
  apply({ a: {} }, [{ o: 'set', p: ['a', 'constructor', 'prototype', 'polluted'], v: 1 }]);
  assert.equal({}.polluted, undefined);
  for (const bad of [null, [], [{ o: 'x', p: ['a'] }], [{ o: 'set', p: [] }], [{ o: 'set', p: [1], v: 1 }], [{ o: 'order', p: ['scenes'], v: [1] }]]) assert.throws(() => checkOps(bad));
});

test('clean() leaves the sample and an empty project untouched', () => {
  for (const p of [sampleProject(), emptyProject('Test')]) {
    const c = clean(copy(p));
    assert.deepEqual(diff(p, c).filter((x) => !(x.o === 'set' && x.p.length === 1 && Array.isArray(x.v) && !x.v.length)), []);
  }
});

test('clean() repairs hostile and broken input', () => {
  const p = clean({
    title: 42, entities: [{ id: 'a', type: 'character', name: '<img src=x onerror=alert(1)>', color: 'red;background:url(//evil)', image: 'javascript:alert(1)', portrait: { skin: '3', hair: 'x' } }, { id: 'a', name: 'doppelt' }, { id: '../../x' }, 'quatsch', null],
    scenes: [{ id: 's', chapter: 'k', cast: ['a', 'weg', 5], tension: '99', words: 'viel', pov: 'weg' }, { id: 's2', chapter: 'fehlt' }],
    chapters: [{ id: 'k', book: 'fehlt', title: 'K' }], relations: [{ id: 'r', from: 'a', to: 'weg' }],
    net: { pos: { a: { x: '1"/><script>', y: 7 }, __proto__: { x: 1 } } }, texts: { s: 'ja', weg: 'nein' }, board: { items: [{ id: 'i', x: 'a', kind: 'boese' }], links: [['i', 'weg'], 'x'] }, fremd: 1,
  });
  assert.equal(p.title, '42');
  assert.equal(p.entities.length, 1);
  assert.ok(THREAD_COLORS.includes(p.entities[0].color), 'a color from the palette instead');
  assert.equal(p.entities[0].image, '');
  assert.equal(p.entities[0].portrait.skin, 3);
  assert.deepEqual(p.scenes.map((s) => s.id), ['s']);
  assert.deepEqual(p.scenes[0].cast, ['a']);
  assert.equal(p.scenes[0].tension, 10);
  assert.equal(p.scenes[0].words, 1, 'counted from the text');
  assert.equal(p.scenes[0].pov, '');
  assert.equal(p.chapters[0].book, p.books[0].id);
  assert.equal(p.relations.length, 0);
  assert.deepEqual(p.net.pos.a, { x: 0, y: 7 });
  assert.deepEqual(p.texts, { s: 'ja' });
  assert.deepEqual(p.board.links, []);
  assert.equal(p.fremd, undefined);
});

test('cleanTouched() only repairs what was changed', () => {
  const p = clean(sampleProject());
  const ops = [{ o: 'set', p: ['scenes', '#s03', 'tension'], v: 50 }, { o: 'set', p: ['entities', '#jette', 'color'], v: 'blau' }, { o: 'set', p: ['unfug'], v: 1 }, { o: 'del', p: ['entities', '#okka'] }];
  apply(p, ops);
  cleanTouched(p, ops);
  assert.equal(p.scenes.find((s) => s.id === 's03').tension, 10);
  assert.ok(THREAD_COLORS.includes(p.entities.find((e) => e.id === 'jette').color));
  assert.equal(p.unfug, undefined);
  assert.ok(!p.scenes.some((s) => s.cast.includes('okka')) && !p.relations.some((r) => r.from === 'okka' || r.to === 'okka'));
});

test('typing in a scene stays one small operation, also between other fields', () => {
  let p = sampleProject(), forth = [], back = [];
  const start = copy(p), id = p.scenes[0].id;
  p.texts[id] = 'Erster Absatz.\n\nZweiter Absatz.\n\nDritter Absatz.';
  const before = copy(p);
  for (const more of ['M', 'Mi', 'Mit', 'Mitte']) {
    const next = copy(p);
    next.texts[id] = `Erster Absatz.\n\nZweiter Absatz. ${more}\n\nDritter Absatz.`;
    next.scenes[0].words = more.length;
    forth = join(forth, diff(p, next));
    back = join(diff(next, p), back);
    p = next;
  }
  assert.equal(forth.length, 2);
  assert.equal(back.length, 2);
  assert.deepEqual(forth.find((o) => o.o === 'edit').v.ins, ['Zweiter Absatz. Mitte']);
  assert.ok(same(apply(copy(before), forth), p));
  assert.ok(same(apply(copy(p), back), before));
  assert.ok(!same(start, p));
});

test('two people can write in the same scene', () => {
  const base = { texts: { s: 'Eins.\n\nZwei.\n\nDrei.' } };
  const edit = (text) => diff(base, { texts: { s: text } });
  const both = (a, b) => apply(apply(copy(base), edit(a)), edit(b)).texts.s;
  assert.equal(both('Null.\n\nEins.\n\nZwei.\n\nDrei.', 'Eins.\n\nZwei.\n\nDrei und mehr.'), 'Null.\n\nEins.\n\nZwei.\n\nDrei und mehr.');
  assert.equal(both('Eins.\n\nZwei.\n\nDrei.\n\nVier.', 'Eins, aber anders.\n\nZwei.\n\nDrei.'), 'Eins, aber anders.\n\nZwei.\n\nDrei.\n\nVier.');
  assert.equal(both('Eins.\n\nZwei Leute.\n\nDrei.', 'Eins.\n\nDann zwei.\n\nDrei.').split('\n\n').length, 3);
  assert.equal(both('Eins.\n\nDrei.', 'Eins.\n\nZwei.\n\nNeu.\n\nDrei.'), 'Eins.\n\nNeu.\n\nDrei.');
});

test('the server refuses text changes that are not well formed', () => {
  for (const v of [null, {}, { at: -1, pre: null, del: [], ins: [] }, { at: 0, pre: 3, del: [], ins: [] }, { at: 0, pre: null, del: [1], ins: [] }]) assert.throws(() => checkOps([{ o: 'edit', p: ['texts', 's1'], v }]));
  assert.throws(() => checkOps([{ o: 'edit', p: ['scenes', '#s1'], v: { at: 0, pre: null, del: [], ins: [] } }]));
  checkOps([{ o: 'edit', p: ['texts', 's1'], v: { at: 0, pre: null, del: [], ins: ['x'] } }]);
});
