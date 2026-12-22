// Backup, restore and the nightly copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { nightly } from '../src/backup.js';
import { sampleProject } from '../public/js/sample.js';
import { join, start } from './helpers.js';

const temp = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'federwerk-test-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };

test('a backup holds everything except logins and access keys', async (t) => {
  const dir = temp(t), s = await start({ dataDir: path.join(dir, 'data') }); t.after(s.stop);
  const c = s.client();
  await c.setup();
  const id = (await c.post('/projects', { project: sampleProject() })).data.id;
  await join(c, id, 'editor', 'Mara');
  s.parts.db.prepare("INSERT INTO google_accounts (user_id, email, refresh) SELECT id, 'a@b.c', 'v1.geheim' FROM users LIMIT 1").run();
  const res = await c.get('/admin/backup');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-disposition'), /federwerk-backup-2026-12-22\.db/);
  const file = path.join(dir, 'b.db');
  fs.writeFileSync(file, res.data);
  const db = new Database(file, { readonly: true });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get().n, 2);
  for (const table of ['sessions', 'invites', 'google_accounts']) assert.equal(db.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n, 0, table);
  db.close();
  assert.ok(!Buffer.from(res.data).includes('v1.geheim'));
  assert.equal(fs.statSync(path.join(dir, 'data', 'secret.key')).mode & 0o777, 0o600);

  // Change things, then go back
  await c.ops(id, [{ o: 'set', p: ['title'], v: 'Verändert' }]);
  const extra = (await c.post('/projects', { project: sampleProject() })).data.id;
  const back = await c.call('POST', '/admin/restore', res.data);
  assert.deepEqual([back.status, back.data.stillThere], [200, true]);
  assert.equal((await c.get('/projects/' + id)).data.project.title, 'Das Licht von Rabenoog');
  assert.equal((await c.get('/projects/' + extra)).status, 404);
  assert.equal(s.parts.db.prepare('SELECT COUNT(*) n FROM google_accounts').get().n, 1, 'Google stays connected on the same server');
  assert.equal(s.parts.db.pragma('foreign_key_check').length, 0);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'data', 'tmp')), [], 'no temporary copies stay behind');
});

test('a backup moves to a fresh server', async (t) => {
  const a = await start({ dataDir: temp(t) }), b = await start({ dataDir: temp(t) }); t.after(a.stop); t.after(b.stop);
  const old = a.client(), fresh = b.client();
  await old.setup('Tobi');
  const id = (await old.post('/projects', { project: sampleProject() })).data.id;
  const file = (await old.get('/admin/backup')).data;
  await fresh.setup('Neu');
  assert.equal((await fresh.call('POST', '/admin/restore', file)).data.stillThere, false);
  assert.equal((await fresh.get('/projects')).status, 401);
  assert.equal((await fresh.login('tobi')).status, 200);
  assert.equal((await fresh.get('/projects')).data.projects[0].id, id);
});

test('other files are refused, and only admins may restore', async (t) => {
  const s = await start({ dataDir: temp(t) }); t.after(s.stop);
  const c = s.client();
  await c.setup();
  const id = (await c.post('/projects', { project: sampleProject() })).data.id;
  const mara = await join(c, id, 'editor', 'Mara');
  assert.equal((await mara.get('/admin/backup')).status, 403);
  assert.equal((await mara.call('POST', '/admin/restore', new Uint8Array(1e6))).status, 403);
  const foreign = path.join(temp(t), 'x.db'), db = new Database(foreign);
  db.exec('CREATE TABLE users (a)');
  db.close();
  for (const bytes of [new Uint8Array(1000), new TextEncoder().encode('{"a":1}'), new Uint8Array(fs.readFileSync(foreign))]) assert.equal((await c.call('POST', '/admin/restore', bytes)).status, 400);
  const newer = path.join(temp(t), 'n.db');
  fs.writeFileSync(newer, (await c.get('/admin/backup')).data);
  const n = new Database(newer); n.pragma('user_version = 99'); n.close();
  assert.match((await c.call('POST', '/admin/restore', new Uint8Array(fs.readFileSync(newer)))).data.error, /neueren Version/);
  assert.equal((await c.get('/projects')).data.projects.length, 1, 'nothing was lost on the way');
  assert.deepEqual(s.errors, []);
});

test('one copy per night, old ones are cleared away', async (t) => {
  const dir = temp(t), s = await start({ dataDir: dir }); t.after(s.stop);
  await s.client().setup();
  const { db } = s.parts, to = path.join(dir, 'backups');
  assert.equal(await nightly(db, to, { keep: 3, day: '2026-01-01', hour: 1 }), false, 'too early');
  for (let d = 1; d <= 5; d++) assert.equal(await nightly(db, to, { keep: 3, day: `2026-01-0${d}`, hour: 4 }), true);
  assert.equal(await nightly(db, to, { keep: 3, day: '2026-01-05', hour: 5 }), false, 'already done');
  assert.deepEqual(fs.readdirSync(to).sort(), ['federwerk-2026-01-03.db', 'federwerk-2026-01-04.db', 'federwerk-2026-01-05.db']);
  // Copies from the time before the new name count as well
  for (const d of ['2025-12-30', '2025-12-31']) fs.writeFileSync(path.join(to, `geflecht-${d}.db`), '');
  await nightly(db, to, { keep: 4, day: '2026-01-06', hour: 4 });
  assert.deepEqual(fs.readdirSync(to).sort(), ['federwerk-2026-01-03.db', 'federwerk-2026-01-04.db', 'federwerk-2026-01-05.db', 'federwerk-2026-01-06.db']);
});

test('data survives a restart', async (t) => {
  const dir = temp(t);
  let s = await start({ dataDir: dir });
  const c = s.client();
  await c.setup();
  const id = (await c.post('/projects', { project: sampleProject() })).data.id;
  await c.ops(id, [{ o: 'set', p: ['title'], v: 'Bleibt' }]);
  await s.stop();
  s = await start({ dataDir: dir }); t.after(s.stop);
  const again = s.client();
  await again.login('tobi');
  const { project, rev } = (await again.get('/projects/' + id)).data;
  assert.deepEqual([project.title, rev], ['Bleibt', 1]);
});

test('data from the time when the app was called Geflecht is taken over', async (t) => {
  const dir = temp(t);
  let s = await start({ dataDir: dir });
  const c = s.client();
  await c.setup();
  const id = (await c.post('/projects', { project: sampleProject() })).data.id;
  await s.stop();
  fs.renameSync(path.join(dir, 'federwerk.db'), path.join(dir, 'geflecht.db'));
  s = await start({ dataDir: dir }); t.after(() => s.stop());
  const again = s.client();
  again.cookie = c.cookie.replace('federwerk_session', 'geflecht_session');
  assert.equal((await again.get('/projects/' + id)).data.project.title, 'Das Licht von Rabenoog', 'also stays logged in');
  assert.ok(!fs.existsSync(path.join(dir, 'geflecht.db')));
  // Pages that were open during the update must not write with the old code
  assert.equal((await again.call('POST', `/projects/${id}/ops`, { client: 'abcdefgh', rev: 0, ops: [{ o: 'set', p: ['title'], v: 'x' }] }, { 'x-federwerk': '', 'x-geflecht': '1' })).status, 403);
});
