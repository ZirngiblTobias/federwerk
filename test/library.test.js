// Several projects side by side: the shelf, connections, and taking entries along.
import test from 'node:test';
import assert from 'node:assert/strict';
import { atEnd, carry, compare, connections, idsFor, shelve, summary, targetOf, tie } from '../public/js/library.js';
import { clean } from '../public/js/model.js';
import { sampleProject } from '../public/js/sample.js';

const book = (id, title, links = [], more = {}) => ({ id, title, links: links.map(([type, to, name = ''], i) => ({ id: 'l' + i, type, to, title: name })), ...more });
/** Worlds, series and steps as text: "a > b | c" is a series of two and a story of its own in the same world. */
const read = (list) => shelve(list).map((world) => world.map((series) => series.map((step) => step.map((p) => p.id || `(${p.title})`).join('+')).join(' > ')).join(' | '));
const empty = (more = {}) => clean({ id: 'neu', title: 'Neu', entities: [], relations: [], scenes: [], ...more });
let n = 0;
const newId = () => 'e' + (n += 1);

test('the shelf puts a series in the order of its story, whoever was made first', () => {
  assert.deepEqual(read([book('c', 'C', [['sequel', 'b']]), book('b', 'B', [['sequel', 'a']]), book('a', 'A')]), ['a > b > c']);
  assert.deepEqual(read([book('v', 'V', [['prequel', 'a']]), book('a', 'A'), book('b', 'B', [['sequel', 'a']])]), ['v > a > b']);
  assert.deepEqual(read([book('b', 'B', [['sequel', 'a']]), book('c', 'C', [['sequel', 'a']]), book('a', 'A')]), ['a > b+c']);
});

test('stories from the same universe stand in one world, the longest series first', () => {
  assert.deepEqual(read([book('u', 'U', [['universe', 'a']]), book('b', 'B', [['sequel', 'a']]), book('a', 'A'), book('x', 'X')]), ['a > b | u', 'x']);
});

test('missing books and circles do not upset the shelf', () => {
  assert.deepEqual(read([book('b', 'B', [['sequel', 'weg', 'Verloren']])]), ['(Verloren) > b']);
  assert.deepEqual(read([book('a', 'A', [['sequel', 'a']])]), ['a']);
  assert.equal(shelve([book('a', 'A', [['sequel', 'b']]), book('b', 'B', [['sequel', 'a']])]).flat(3).length, 2);
  assert.deepEqual(shelve([]), []);
});

test('connections are visible from both sides', () => {
  const list = [book('a', 'Erster'), book('b', 'Zweiter', [['sequel', 'a']]), book('v', 'Davor', [['prequel', 'a']])];
  assert.deepEqual(connections(list[1], list).map((c) => [c.text, c.title, c.own]), [['Fortsetzung von', 'Erster', true]]);
  assert.deepEqual(connections(list[0], list).map((c) => [c.text, c.title, c.own]), [['Geht weiter in', 'Zweiter', false], ['Vorgeschichte ist', 'Davor', false]]);
  assert.equal(tie([list[0]], [list[1]]), 'sequel');
  assert.equal(tie([list[2]], [list[0]]), 'prequel');
});

test('a connection survives moving to another computer', () => {
  // Read from files, both have new ids. The older one was renamed as well
  const list = [book('p1', 'Neuer Name', [], { was: ['alt-a'] }), book('p2', 'Teil 2', [['sequel', 'alt-a', 'Alter Name']], { was: ['alt-b'] })];
  assert.equal(targetOf(list[1].links[0], list).id, 'p1');
  assert.deepEqual(read(list), ['p1 > p2']);
  assert.equal(targetOf({ to: 'fremd', title: 'Teil 2' }, list).id, 'p2', 'the title still helps');
  assert.equal(targetOf({ to: 'alt-a', title: 'Teil 2' }, [{ id: 'alt-a', title: 'X' }, ...list]).id, 'alt-a', 'a real id counts first');
});

test('a sequel gets people as they are at the end, a prequel as they were at the beginning', () => {
  const src = clean(sampleProject()), jette = src.entities.find((e) => e.id === 'jette');
  assert.ok(atEnd('sequel') && !atEnd('prequel') && !atEnd('universe'));
  assert.ok(!atEnd('sequel', false) && atEnd('prequel', false), 'seen from the other project it is the other way round');
  const later = empty(), before = empty();
  carry(src, later, idsFor(src, ['people']), { end: true, newId });
  carry(src, before, idsFor(src, ['people']), { end: false, newId });
  for (const p of [later, before]) {
    assert.deepEqual(clean(structuredClone(p)), p, 'the result is a valid project');
    assert.equal(p.entities.length, src.entities.filter((e) => e.type === 'character').length);
    assert.deepEqual(p.entities.find((e) => e.id === 'jette').from, { project: src.id, id: 'jette' });
    assert.ok(p.relations.every((r) => !r.phases.length && !r.since));
  }
  assert.ok(before.relations.length < later.relations.length, 'what begins during the story is not there before it');
  const changed = src.relations.find((r) => r.phases?.length && !r.since), last = changed.phases.at(-1);
  const find = (p) => p.relations.find((r) => r.id === changed.id);
  assert.equal(find(later).label, last.label);
  assert.equal(find(before).label, changed.label);
  assert.equal(src.entities.find((e) => e.id === 'jette'), jette, 'the original stays as it is');
});

test('taking entries again brings copies up to date and makes no doubles', () => {
  const src = clean(sampleProject()), dst = empty();
  carry(src, dst, ['jette', 'thies'], { newId });
  const relations = dst.relations.length;
  assert.deepEqual(compare(src, dst).filter((x) => x.state !== 'new').map((x) => [x.e.id, x.state]), [['jette', 'same'], ['thies', 'same']]);
  src.entities.find((e) => e.id === 'jette').job = 'Leuchtturmwärterin';
  assert.deepEqual(compare(src, dst).filter((x) => x.state === 'changed').map((x) => [x.e.id, x.fields]), [['jette', ['job']]]);
  dst.entities.find((e) => e.id === 'jette').arc = [{ id: 'x', scene: '', text: 'hier' }];
  carry(src, dst, ['jette'], { newId });
  const copy = dst.entities.find((e) => e.id === 'jette');
  assert.deepEqual([dst.entities.length, dst.relations.length, copy.job, copy.arc.length], [2, relations, 'Leuchtturmwärterin', 1]);
  // The same after both projects went through files and have new ids
  assert.ok(compare({ ...src, id: 'p9', was: [src.id] }, dst).filter((x) => ['jette', 'thies'].includes(x.e.id)).every((x) => x.state === 'same'));
  carry({ ...src, id: 'p9', was: [src.id] }, dst, ['jette'], { newId });
  assert.equal(dst.entities.length, 2);
});

test('what was settled here stays: members of a group and where a place belongs', () => {
  const src = clean({ id: 'src', title: 'Q', scenes: [], relations: [], entities: [{ id: 'g', type: 'group', name: 'Familie', members: ['a', 'b'] }, { id: 'a', type: 'character', name: 'A' }, { id: 'b', type: 'character', name: 'B' }, { id: 'p', type: 'place', name: 'Haus' }] });
  const dst = empty();
  carry(src, dst, ['g', 'a', 'p'], { newId });
  assert.deepEqual(dst.entities.find((e) => e.id === 'g').members, ['a'], 'only who came along');
  dst.entities.push({ id: 'neu1', type: 'character', name: 'Kind' }, { id: 'dorf', type: 'place', name: 'Dorf' });
  dst.entities.find((e) => e.id === 'g').members.push('neu1');
  dst.entities.find((e) => e.id === 'p').parent = 'dorf';
  carry(src, dst, ['g', 'b', 'p'], { newId });
  assert.deepEqual(dst.entities.find((e) => e.id === 'g').members, ['a', 'neu1', 'b']);
  assert.equal(dst.entities.find((e) => e.id === 'p').parent, 'dorf');
});

test('an id that is taken here gets a new one, and pictures count by their content', () => {
  const hash = 'a'.repeat(64), of = (p) => `api/projects/${p}/images/${hash}`;
  const src = clean({ id: 'src', title: 'Q', scenes: [], entities: [{ id: 'a', type: 'character', name: 'A', image: of('src') }, { id: 'b', type: 'character', name: 'B' }], relations: [{ id: 'r', from: 'a', to: 'b', type: 'friend' }] });
  const dst = empty({ entities: [{ id: 'a', type: 'character', name: 'Jemand anderes' }] });
  carry(src, dst, ['a', 'b'], { newId });
  const copy = dst.entities.find((e) => e.name === 'A');
  assert.ok(copy.id !== 'a' && dst.entities.length === 3);
  assert.deepEqual([dst.relations[0].from, dst.relations[0].to], [copy.id, 'b']);
  copy.image = of('neu'); // what the server makes of it
  assert.equal(compare(src, dst)[0].state, 'same');
});

test('the shelf needs only a summary', () => {
  const s = summary(clean(sampleProject()));
  assert.deepEqual([s.title, s.books, s.scenes, s.links, s.was], ['Das Licht von Rabenoog', 2, 26, [], []]);
});
