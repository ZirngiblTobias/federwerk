// The two examples have to be valid, consistent and rich enough for the tour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diff } from '../public/js/diff.js';
import { clean } from '../public/js/model.js';
import { SAMPLES } from '../public/js/samples.js';
import { TEMPLATES } from '../public/js/schema.js';
import { start } from './helpers.js';

for (const [kind, sample] of Object.entries(SAMPLES)) {
  test(`${kind}: every reference points at something`, () => {
    const p = sample.make(), ids = (list) => new Set(list.map((x) => x.id)), who = ids(p.entities), scenes = ids(p.scenes), threads = ids(p.threads);
    assert.deepEqual(diff(p, clean(p)).filter((o) => !(Array.isArray(o.v) && !o.v.length)), [], 'nothing is dropped or repaired');
    assert.equal(new Set([...p.entities, ...p.scenes, ...p.chapters, ...p.threads].map((x) => x.id)).size, p.entities.length + p.scenes.length + p.chapters.length + p.threads.length);
    const has = (set, id, what) => { if (id) assert.ok(set.has(id), `${what}: ${id}`); };
    for (const s of p.scenes) { has(ids(p.chapters), s.chapter, s.id); has(who, s.place, s.id); has(who, s.pov, s.id); for (const x of [...s.cast, ...s.items, ...Object.keys(s.mood)]) has(who, x, s.id); for (const x of s.threads) has(threads, x, s.id); if (s.pov) assert.ok(s.cast.includes(s.pov), s.id); }
    for (const r of p.relations) { has(who, r.from, r.id); has(who, r.to, r.id); has(scenes, r.since, r.id); for (const f of r.phases) has(scenes, f.scene, r.id); }
    for (const a of p.seeds) { has(scenes, a.setup, a.id); has(scenes, a.payoff, a.id); }
    for (const v of p.events) { has(who, v.place, v.id); for (const x of v.cast) has(who, x, v.id); }
    for (const e of p.entities) for (const x of e.members || []) has(who, x, e.id);
    for (const x of [...Object.keys(p.map.pins), ...Object.keys(p.net.pos), ...p.board.items.map((i) => i.ref)]) has(who, x, 'position');
    for (const x of [...p.beats.scenes, ...Object.keys(p.texts), sample.clock]) has(scenes, x, 'scene');
    assert.equal(p.beats.scenes.length, TEMPLATES[p.beats.template].beats.length);
    assert.equal(p.log.reduce((n, l) => n + l.words, 0), p.scenes.reduce((n, s) => n + s.words, 0), 'word log and scenes agree');
  });
  test(`${kind}: the tour finds something for every step`, () => {
    const p = sample.make();
    assert.ok(p.relations.some((r) => r.phases.length) && p.relations.some((r) => r.type === 'family'));
    assert.ok(p.scenes.some((s) => s.cast.length > 1 && s.goal) && p.scenes.some((s) => s.flashback));
    const text = Object.keys(p.texts)[0];
    assert.ok(p.seeds.some((a) => a.setup === text || a.payoff === text), 'a reminder next to the text');
    assert.ok(p.seeds.some((a) => a.setup && !a.payoff), 'something for the checks to find');
    for (const type of ['character', 'place', 'group', 'item', 'lore', 'note']) assert.ok(p.entities.some((e) => e.type === type), type);
    assert.ok(p.board.items.length && p.events.length && p.map.image);
  });
}

test('the short story is small, the novel is not', () => {
  assert.ok(SAMPLES.short.size.characters <= 5 && SAMPLES.short.size.places <= 3 && SAMPLES.short.size.scenes <= 8);
  assert.ok(SAMPLES.novel.size.characters > 10 && SAMPLES.novel.size.scenes > 20);
});

test('servers remember which example a project is, also older ones', async (t) => {
  const s = await start(); t.after(s.stop);
  const c = s.client();
  await c.setup();
  for (const kind of ['short', 'novel']) await c.post('/projects', { project: SAMPLES[kind].make() });
  await c.post('/projects', { project: { ...SAMPLES.novel.make(), sample: true, title: 'Von früher' } });
  await c.post('/projects', { project: { ...SAMPLES.novel.make(), sample: '', title: 'Eigenes' } });
  assert.deepEqual(Object.fromEntries((await c.get('/projects')).data.projects.map((p) => [p.title, p.sample])), { 'Regal 14': 'short', 'Das Licht von Rabenoog': 'novel', 'Von früher': 'novel', Eigenes: '' });
});
