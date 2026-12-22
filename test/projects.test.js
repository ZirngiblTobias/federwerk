// Projects: loading, changing together, comments, pictures, history.
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, diff, same } from '../public/js/diff.js';
import { emptyProject, sampleProject } from '../public/js/sample.js';
import { MIGRATIONS } from '../src/db.js';
import { clean } from '../public/js/model.js';
import { join, start } from './helpers.js';

const set = (p, v) => ({ o: 'set', p, v });
const load = async (c, id) => (await c.get('/projects/' + id)).data;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function world(t, options) {
  const s = await start(options); t.after(s.stop);
  const owner = s.client();
  owner.user = (await owner.setup()).data.user;
  const id = (await owner.post('/projects', { project: sampleProject() })).data.id;
  return { s, owner, id };
}

test('the sample novel survives the trip to the server unchanged', async (t) => {
  const { owner, id } = await world(t);
  const { project, rev, role } = await load(owner, id);
  assert.equal(role, 'owner');
  assert.equal(rev, 0);
  assert.deepEqual(diff({ ...sampleProject(), id, was: ['sample'] }, project).filter((o) => !(Array.isArray(o.v) && !o.v.length)), []);
});

test('strangers do not see a project, not even that it exists', async (t) => {
  const { s, owner, id } = await world(t);
  const other = (await owner.post('/projects', { project: emptyProject('Anderes') })).data.id;
  const mara = await join(owner, other, 'editor', 'Mara');
  for (const [method, path, body] of [['GET', ''], ['GET', '/export'], ['GET', '/history'], ['GET', '/members'], ['GET', '/live?client=abcdefgh'], ['POST', '/ops', { client: 'abcdefgh', rev: 0, ops: [set(['title'], 'x')] }], ['DELETE', ''], ['POST', '/ai', {}], ['POST', '/google/b1', {}]]) assert.equal((await mara.call(method, `/projects/${id}${path}`, body)).status, 404, method + path);
  assert.equal((await s.client().get('/projects/' + id)).status, 401);
});

test('two people work at the same time and see each other\'s changes', async (t) => {
  const { owner, id } = await world(t);
  const mara = await join(owner, id, 'editor', 'Mara');
  const live = await mara.live(id); t.after(live.close);
  assert.equal((await owner.ops(id, [set(['scenes', '#s03', 'title'], 'Neue Überfahrt')], { label: 'Titel' })).status, 200);
  const e = await live.wait((x) => x.event === 'change');
  assert.equal(e.data.who, 'Tobi');
  assert.equal(e.data.label, 'Titel');
  assert.deepEqual(e.data.ops, [set(['scenes', '#s03', 'title'], 'Neue Überfahrt')]);
  // Mara has not seen revision 1 yet: the answer brings both changes in order
  const answer = (await mara.ops(id, [set(['scenes', '#s03', 'summary'], 'Von Mara')], { rev: 0 })).data;
  assert.deepEqual(answer.changes.map((c) => [c.rev, c.who]), [[1, 'Tobi'], [2, 'Mara']]);
  const scene = (await load(owner, id)).project.scenes.find((x) => x.id === 's03');
  assert.equal(scene.title, 'Neue Überfahrt');
  assert.equal(scene.summary, 'Von Mara');
});

test('hundreds of mixed changes leave browser and server with the same project', async (t) => {
  const { owner, id } = await world(t);
  const mara = await join(owner, id, 'editor', 'Mara');
  const people = [owner, mara].map((c) => ({ c, rev: 0, state: null }));
  for (const p of people) p.state = (await load(p.c, id)).project;
  for (let i = 0; i < 120; i++) {
    const p = people[i % 2], next = structuredClone(p.state), s = next.scenes[i % next.scenes.length];
    [() => { s.title = 'T' + i; }, () => { next.scenes.push(next.scenes.shift()); }, () => { s.cast.reverse(); }, () => { next.entities.push({ id: 'neu' + i, type: 'character', name: 'N' + i, role: 'extra' }); }, () => { next.scenes.splice(3, 1); }][i % 5]();
    const ops = diff(p.state, next);
    if (!ops.length) { ops.push(set(['author'], 'A' + i)); }
    const { changes } = (await p.c.ops(id, ops, { rev: p.rev })).data;
    for (const c of changes) { assert.equal(c.rev, p.rev + 1); apply(p.state, c.ops); p.rev = c.rev; }
  }
  // Edits to scenes the other person has just deleted come to nothing
  const { rev } = await load(owner, id);
  assert.ok(rev > 100 && rev <= 120, String(rev));
  for (const p of people) for (const c of (await p.c.ops(id, [set(['genre'], 'G' + p.rev)], { rev: p.rev })).data.changes) apply(p.state, c.ops);
  assert.ok(same(people[1].state, (await load(owner, id)).project));
});

test('the server repairs what is not valid and tells the browser', async (t) => {
  const { owner, id } = await world(t);
  const res = await owner.ops(id, [set(['scenes', '#s01', 'tension'], 'sehr'), set(['entities', '#jette', 'color'], 'red;background:url(//evil)'), set(['net', 'pos', 'jette', 'x'], '1"><script>'), set(['erfunden'], 1), set(['id'], 'anders')]);
  assert.equal(res.status, 200);
  const { project } = await load(owner, id);
  assert.equal(project.scenes[0].tension, 5);
  assert.match(project.entities.find((e) => e.id === 'jette').color, /^#[0-9A-F]{6}$/, 'one from the palette instead');
  assert.equal(project.net.pos.jette.x, 0);
  assert.equal(project.erfunden, undefined);
  assert.equal(project.id, id);
  for (const bad of [[], 'x', [{ o: 'set', p: ['__proto__', 'x'], v: 1 }], [{ o: 'weg', p: ['title'] }]]) assert.equal((await owner.ops(id, bad)).status, 400);
});

test('readers may comment but change nothing', async (t) => {
  const { owner, id } = await world(t);
  const leser = await join(owner, id, 'reader', 'Lena');
  assert.equal((await leser.ops(id, [set(['title'], 'Gekapert')])).status, 403);
  assert.equal((await leser.ops(id, [set(['comments'], [])])).status, 403);
  assert.equal((await leser.ops(id, [set(['comments', '#k1'], { id: 'k1', on: 'scene:s01', by: owner.user.id, name: 'Tobi', at: '2000-01-01T00:00:00Z', text: 'Stark!' })])).status, 200);
  let c = (await load(owner, id)).project.comments[0];
  assert.deepEqual([c.by, c.name, c.at, c.text], [leser.user.id, 'Lena', '2026-12-22T10:00:00.000Z', 'Stark!'], 'nobody can speak in the name of others');
  // Others may tick it off, but not rewrite it
  await owner.ops(id, [set(['comments', '#k1', 'text'], 'Schwach!'), set(['comments', '#k1', 'done'], true)]);
  c = (await load(owner, id)).project.comments[0];
  assert.deepEqual([c.text, c.done], ['Stark!', true]);
  // Readers cannot remove other people's comments
  await owner.ops(id, [set(['comments', '#k2'], { id: 'k2', on: 'scene:s02', text: 'Von Tobi' })]);
  await leser.ops(id, [{ o: 'del', p: ['comments', '#k2'] }]);
  assert.equal((await load(owner, id)).project.comments.length, 2);
  await leser.ops(id, [{ o: 'del', p: ['comments', '#k1'] }]);
  assert.equal((await load(owner, id)).project.comments.length, 1);
  assert.equal((await leser.post(`/projects/${id}/versions`, { name: 'x' })).status, 403);
  assert.equal((await leser.post(`/projects/${id}/invites`, { role: 'editor' })).status, 403);
});

test('pictures move into their own table and come back in the export', async (t) => {
  const { s, owner, id } = await world(t);
  await owner.ops(id, [set(['entities', '#jette', 'image'], PNG), set(['entities', '#thies', 'image'], 'data:image/png;base64,PHN2Zz4=')]);
  const { project } = await load(owner, id);
  const url = project.entities.find((e) => e.id === 'jette').image;
  assert.match(url, new RegExp(`^api/projects/${id}/images/[0-9a-f]{64}$`));
  assert.equal(project.entities.find((e) => e.id === 'thies').image, '', 'not really a picture');
  const res = await owner.get(url.slice(3));
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.equal(res.headers.get('content-security-policy'), "default-src 'none'");
  assert.equal((await s.client().get(url.slice(3))).status, 401);
  const file = (await owner.get(`/projects/${id}/export`)).data;
  assert.equal(file.entities.find((e) => e.id === 'jette').image, PNG);
  const copy = (await owner.post('/projects', { project: file })).data.id;
  assert.match((await load(owner, copy)).project.entities.find((e) => e.id === 'jette').image, new RegExp(`^api/projects/${copy}/images/`));
});

test('pictures follow into another project, but only for people who may see them', async (t) => {
  const { owner, id } = await world(t);
  await owner.ops(id, [set(['entities', '#jette', 'image'], PNG)]);
  const url = (await load(owner, id)).project.entities.find((e) => e.id === 'jette').image, sequel = { ...emptyProject('Teil 2'), entities: [{ id: 'jette', type: 'character', name: 'Jette', image: url }] };
  const mine = (await owner.post('/projects', { project: sequel })).data.id, copy = (await load(owner, mine)).project.entities[0].image;
  assert.match(copy, new RegExp(`^api/projects/${mine}/images/`));
  assert.equal((await owner.get(copy.slice(3))).status, 200);
  // A picture brought up to date later goes the same way
  await owner.ops(mine, [set(['entities', '#jette', 'image'], '')]);
  await owner.ops(mine, [set(['entities', '#jette', 'image'], url)], { rev: 1 });
  assert.equal((await load(owner, mine)).project.entities[0].image, copy);
  const guest = await join(owner, mine, 'reader', 'Mia');
  const theirs = (await guest.post('/projects', { project: sequel })).data.id;
  assert.equal((await load(guest, theirs)).project.entities[0].image, '');
  const shared = (await guest.post('/projects', { project: { ...sequel, entities: [{ ...sequel.entities[0], image: copy }] } })).data.id;
  assert.match((await load(guest, shared)).project.entities[0].image, /^api/, 'this one they may see');
});

test('snapshots: one per day by itself, named ones by hand, and back again', async (t) => {
  const { s, owner, id } = await world(t);
  await owner.ops(id, [set(['title'], 'Tag 1')]);
  await owner.ops(id, [set(['genre'], 'Krimi')]);
  s.clock.t += 86400000;
  await owner.ops(id, [set(['title'], 'Tag 2')]);
  let v = (await owner.get(`/projects/${id}/history`)).data.versions;
  assert.equal(v.filter((x) => x.auto).length, 2);
  v = (await owner.post(`/projects/${id}/versions`, { name: 'Vor dem Umbau' })).data.versions;
  await owner.ops(id, [{ o: 'del', p: ['scenes', '#s05'] }, set(['title'], 'Kaputt'), set(['comments', '#k'], { id: 'k', on: 'scene:s01', text: 'bleibt' })]);
  const mine = v.find((x) => x.name === 'Vor dem Umbau');
  assert.equal((await owner.post(`/projects/${id}/versions/${mine.id}/restore`)).status, 200);
  const { project } = await load(owner, id);
  assert.equal(project.title, 'Tag 2');
  assert.ok(project.scenes.some((x) => x.id === 's05'));
  assert.equal(project.scenes.findIndex((x) => x.id === 's05'), 4, 'back in its old place');
  assert.equal(project.comments.length, 1);
  const history = (await owner.get(`/projects/${id}/history`)).data.changes;
  assert.match(history[0].label, /Vor dem Umbau/);
});

test('owners decide who takes part, and somebody always owns the project', async (t) => {
  const { owner, id } = await world(t);
  const mara = await join(owner, id, 'editor', 'Mara');
  const live = await mara.live(id); t.after(live.close);
  assert.equal((await mara.put(`/projects/${id}/members/${owner.user.id}`, { role: 'reader' })).status, 403);
  assert.equal((await owner.put(`/projects/${id}/members/${owner.user.id}`, { role: 'reader' })).status, 400);
  assert.equal((await owner.del(`/projects/${id}/members/${owner.user.id}`)).status, 400);
  assert.equal((await owner.del(`/projects/${id}/members/${mara.user.id}`)).status, 200);
  await live.wait((e) => e.event === 'gone');
  assert.equal((await mara.get('/projects/' + id)).status, 404);
  assert.equal((await mara.del('/projects/' + id)).status, 404);
  assert.equal((await owner.del('/projects/' + id)).status, 200);
  assert.equal((await owner.get('/projects/' + id)).status, 404);
});

test('live: presence, catching up and asking for a reload', async (t) => {
  const { owner, id } = await world(t);
  const mara = await join(owner, id, 'editor', 'Mara');
  for (let i = 0; i < 3; i++) await owner.ops(id, [set(['genre'], 'G' + i)]);
  const a = await owner.live(id, 1), b = await mara.live(id, 99); t.after(() => { a.close(); b.close(); });
  await a.wait((e) => e.event === 'change' && e.data.rev === 3);
  assert.deepEqual(a.events.filter((e) => e.event === 'change').map((e) => e.data.rev), [2, 3]);
  await b.wait((e) => e.event === 'reload');
  await mara.post(`/projects/${id}/look`, { client: mara.id, view: 'netz', sel: 'entity:jette' });
  const p = await a.wait((e) => e.event === 'presence' && e.data.some((x) => x.view === 'netz'));
  assert.deepEqual(p.data.map((x) => x.name).sort(), ['Mara', 'Tobi']);
  b.close();
  await a.wait((e) => e.event === 'presence' && e.data.length === 1 && a.events.indexOf(e) > a.events.indexOf(p));
});

test('files that are not projects are refused, large ones need a login first', async (t) => {
  const { s, owner } = await world(t);
  for (const project of [null, {}, { entities: [] }, 'x']) assert.equal((await owner.post('/projects', { project })).status, 400);
  assert.equal((await s.client().call('POST', '/projects', { project: { text: 'x'.repeat(5e6) } })).status, 401);
  assert.deepEqual(s.errors, []);
});

test('live connections end together with the login they belong to', async (t) => {
  const s = await start(); t.after(s.stop);
  const laptop = s.client(), phone = s.client(), tablet = s.client();
  await laptop.setup();
  const id = (await laptop.post('/projects', { project: sampleProject() })).data.id;
  await phone.login('tobi');
  await tablet.login('tobi');
  const [a, b, c] = [await laptop.live(id), await phone.live(id), await tablet.live(id)];
  assert.equal((await tablet.post('/logout')).status, 200);
  await c.wait((e) => e.event === 'end');
  assert.ok(c.events.some((e) => e.event === 'expired'));
  assert.ok(!b.events.some((e) => e.event === 'end'), 'other devices stay connected');
  assert.equal((await laptop.put('/me/password', { old: 'geheim-123', password: 'ganz-neu-1' })).status, 200);
  await b.wait((e) => e.event === 'end');
  assert.ok(b.events.some((e) => e.event === 'expired'));
  await laptop.ops(id, [{ o: 'set', p: ['title'], v: 'Weiter geht es' }]);
  await a.wait((e) => e.event === 'change');
  assert.ok(!b.events.some((e) => e.event === 'change'), 'nothing leaks to the old login');
  a.close();
});

/* ------------------------------------------------------- writing in Federwerk */

/** Types a text the way the editor does: one small change after the other. */
async function type(c, id, scene, text) {
  const { project, rev } = await load(c, id), next = structuredClone(project);
  next.texts[scene] = text;
  const r = await c.ops(id, diff(project, next), { rev, label: 'Text geschrieben' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
}

test('typing is one line in the history and never rewrites the project', async (t) => {
  const { s, owner, id } = await world(t);
  for (let i = 1; i <= 12; i++) { await type(owner, id, 's01', 'Wort '.repeat(i).trim()); s.clock.t += 3000; }
  const { changes } = (await owner.get(`/projects/${id}/history`)).data;
  assert.equal(changes.filter((c) => c.label === 'Text geschrieben').length, 1);
  assert.equal((await load(owner, id)).project.texts.s01, 'Wort '.repeat(12).trim());
  const doc = s.parts.db.prepare('SELECT doc FROM projects WHERE id = ?').pluck().get(id);
  assert.ok(!doc.includes('Wort Wort'));
  // Somebody else's change in between starts a new line
  const mara = await join(owner, id, 'editor', 'Mara');
  await mara.ops(id, [set(['scenes', '#s02', 'title'], 'Anders')]);
  await type(owner, id, 's01', 'Noch ein Satz.');
  assert.deepEqual((await owner.get(`/projects/${id}/history`)).data.changes.slice(0, 3).map((c) => c.label), ['Text geschrieben', 'Test', 'Text geschrieben']);
});

test('old steps of typing are cleared away, and late browsers load the project again', async (t) => {
  const { s, owner, id } = await world(t);
  const start = (await load(owner, id)).project;
  for (let i = 0; i < 400; i++) s.parts.projects.change(id, { user: owner.user, role: 'owner', client: 'tippen', label: 'Text geschrieben', ops: [set(['texts', 's01'], 'Text ' + i)] });
  const rows = s.parts.db.prepare('SELECT COUNT(*) FROM changes WHERE project_id = ?').pluck().get(id);
  assert.ok(rows <= 310, String(rows));
  assert.equal((await owner.ops(id, [set(['title'], 'Neu')], { rev: 5 })).data.reload, true);
  assert.equal((await owner.ops(id, [set(['title'], 'Neuer')], { rev: 399 })).data.changes.length, 3);
  assert.ok(start);
});

test('two people write in the same scene without losing a paragraph', async (t) => {
  const { owner, id } = await world(t);
  const mara = await join(owner, id, 'editor', 'Mara');
  await type(owner, id, 's01', 'Eins.\n\nZwei.\n\nDrei.');
  const { project: base, rev } = await load(owner, id);
  const edit = (text) => { const next = structuredClone(base); next.texts.s01 = text; return diff(base, next); };
  await owner.ops(id, edit('Eins.\n\nZwei.\n\nDrei.\n\nVier von Tobi.'), { rev });
  await mara.ops(id, edit('Eins von Mara.\n\nZwei.\n\nDrei.'), { rev });
  assert.equal((await load(owner, id)).project.texts.s01, 'Eins von Mara.\n\nZwei.\n\nDrei.\n\nVier von Tobi.');
});

test('earlier states of a text: every twenty minutes, and before a big cut', async (t) => {
  const { s, owner, id } = await world(t);
  const texts = async () => (await owner.get(`/projects/${id}/texts/s01`)).data.texts;
  await type(owner, id, 's01', 'Der erste Satz.');
  assert.deepEqual((await texts()).map((x) => x.words), [3]);
  s.clock.t += 2 * 60000; await type(owner, id, 's01', 'Der erste Satz. Und noch einer.');
  s.clock.t += 2 * 60000; await type(owner, id, 's01', 'Der erste Satz. Und noch einer. Und mehr.');
  assert.deepEqual((await texts()).map((x) => x.words), [8, 3], 'only one is kept within twenty minutes');
  s.clock.t += 25 * 60000; await type(owner, id, 's01', 'Der erste Satz. ' + 'Viel Text. '.repeat(100).trim());
  assert.deepEqual((await texts()).map((x) => x.words), [203, 8, 3]);
  s.clock.t += 60000; await type(owner, id, 's01', 'Fast alles weg.');
  const list = await texts();
  assert.deepEqual(list.map((x) => x.words), [3, 203, 8, 3]);
  assert.equal(list[0].id, 0);
  assert.match((await owner.get(`/projects/${id}/texts/s01/${list[1].id}`)).data.text, /Viel Text/);
  assert.equal((await owner.get(`/projects/${id}/texts/s01/0`)).data.text, 'Fast alles weg.');
  assert.equal((await owner.get(`/projects/${id}/texts/s01/99999`)).status, 404);
  // An emptied scene keeps what was there
  await owner.ops(id, [{ o: 'del', p: ['texts', 's01'] }], { rev: 0 });
  assert.equal((await load(owner, id)).project.texts.s01, undefined);
  assert.ok((await texts()).every((x) => x.id));
});

test('a database from version 1.1 keeps every text', async (t) => {
  const { openDb } = await import('../src/db.js');
  const { default: Database } = await import('better-sqlite3');
  const { default: fs } = await import('node:fs');
  const { default: os } = await import('node:os');
  const { default: path } = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'federwerk-')); t.after(() => fs.rmSync(dir, { recursive: true }));
  const file = path.join(dir, 'old.db'), old = new Database(file), doc = clean({ ...sampleProject(), texts: { s01: 'Alt.\n\n„Zitat“ & *Stern*', s02: '' } });
  old.exec(MIGRATIONS[0]);
  old.pragma('user_version = 1');
  for (const [id, linked] of [['pa', true], ['pb', false]]) {
    old.prepare("INSERT INTO projects (id, title, doc, rev, created_at, updated_at) VALUES (?, 'T', ?, 7, '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z')").run(id, JSON.stringify(doc));
    if (linked) old.prepare("INSERT INTO google_docs (project_id, book, doc_id, user_id) VALUES (?, 'b1', 'd', 'u')").run(id);
  }
  old.close();
  const db = openDb(file); t.after(() => db.close());
  assert.equal(db.pragma('user_version', { simple: true }), 2);
  assert.deepEqual(db.prepare('SELECT project_id, scene, text, base FROM prose ORDER BY project_id').all(), [{ project_id: 'pa', scene: 's01', text: doc.texts.s01, base: doc.texts.s01 }, { project_id: 'pb', scene: 's01', text: doc.texts.s01, base: null }]);
  assert.equal(JSON.parse(db.prepare("SELECT doc FROM projects WHERE id = 'pa'").pluck().get()).texts, undefined);
  const { createProjects } = await import('../src/projects.js');
  const projects = createProjects({ db, hub: { send() {}, kick() {} }, now: () => Date.now(), dayOf: () => '2026-12-22' });
  assert.equal(projects.load('pa').doc.texts.s01, doc.texts.s01);
  assert.equal(projects.load('pa').rev, 7);
});

test('the bookshelf knows size and connections of every project', async (t) => {
  const { owner, id } = await world(t);
  await owner.ops(id, [set(['links', '#l1'], { id: 'l1', type: 'sequel', to: 'p123', title: 'Teil eins' })]);
  const [p] = (await owner.get('/projects')).data.projects;
  assert.deepEqual(p.links, [{ id: 'l1', type: 'sequel', to: 'p123', title: 'Teil eins' }]);
  assert.ok(p.words > 1000 && p.scenes > 10 && p.books >= 1 && p.goal > 0);
});

test('a project from a file remembers its former id and counts its words', async (t) => {
  const { owner, id } = await world(t);
  const file = { ...(await owner.get(`/projects/${id}/export`)).data, sample: '' };
  assert.deepEqual([file.id, file.was], [id, ['sample']]);
  file.scenes[0].words = 7;
  file.texts = { [file.scenes[0].id]: 'Drei kurze Wörter. *Und* noch zwei.' };
  delete file.excerpt;
  const copy = (await owner.post('/projects', { project: file })).data.id;
  const now = (await owner.get('/projects')).data.projects.find((p) => p.id === copy);
  assert.deepEqual(now.was, ['sample', id]);
  assert.equal((await load(owner, copy)).project.scenes[0].words, 6);
});
