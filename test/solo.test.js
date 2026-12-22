// The program for one person: no login, but nobody else gets in either.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sampleProject } from '../public/js/sample.js';
import { fakeGoogle } from './fake-google.js';
import { start } from './helpers.js';

const SECRET = 'nur-dieses-fenster-kennt-es';
const temp = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'federwerk-test-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
async function program(t, options = {}) {
  const s = await start({ solo: SECRET, ...options }); t.after(s.stop);
  const c = s.client();
  c.cookie = 'federwerk_solo=' + SECRET;
  return { s, c };
}

test('the window is inside at once, everybody else stays outside', async (t) => {
  const { s, c } = await program(t);
  const { data } = await c.get('/session');
  assert.deepEqual([data.setup, data.user.name, data.user.admin, data.server.solo], [false, 'Du', true, true]);
  const id = (await c.post('/projects', { project: sampleProject() })).data.id;
  for (const cookie of ['', 'federwerk_solo=falsch', 'federwerk_solo=' + SECRET + 'x', 'federwerk_session=' + SECRET]) {
    const other = s.client();
    other.cookie = cookie;
    const seen = (await other.get('/session')).data;
    assert.deepEqual([seen.setup, seen.user, seen.server], [false, null, { version: seen.server.version, solo: true }]);
    assert.equal((await other.get('/projects')).status, 401);
    assert.equal((await other.get('/projects/' + id)).status, 401);
    assert.equal((await other.get('/keys')).status, 401);
    assert.equal((await other.get('/admin/backup')).status, 401);
    assert.equal((await other.setup()).status, 404, 'nobody can set up an account from outside');
    assert.equal((await other.login('ich', 'none')).status, 404);
  }
  assert.equal(s.parts.db.prepare('SELECT COUNT(*) FROM users').pluck().get(), 1);
});

test('nothing about several people exists', async (t) => {
  const { c } = await program(t);
  const id = (await c.post('/projects', { project: sampleProject() })).data.id;
  for (const [method, url] of [['POST', '/logout'], ['POST', '/admin/invites'], ['GET', '/admin/users'], ['POST', `/projects/${id}/invites`], ['DELETE', `/projects/${id}/members/x`], ['PUT', '/me/password']]) assert.equal((await c.call(method, url, method === 'GET' ? undefined : {})).status, 404, url);
  assert.equal((await c.get(`/projects/${id}/members`)).status, 200);
  assert.equal((await c.put('/me/prefs', { mode: 'expert' })).data.prefs.mode, 'expert');
});

test('access keys are entered in the settings, stay encrypted and work at once', async (t) => {
  const g = Object.assign(await fakeGoogle(), { client: 'a1-b.apps.googleusercontent.com', secret: 'google-streng-geheim' });
  t.after(g.stop);
  const dir = temp(t), options = { dataDir: dir, google: { urls: g.options.urls } };
  let { s, c } = await program(t, options);
  assert.deepEqual((await c.get('/keys')).data, { google: { id: '', secret: false }, ai: { provider: '', key: false, model: '', base: '' } });
  assert.match((await c.put('/keys/google', { id: 'quatsch', secret: 'x' })).data.error, /Client-ID/);
  assert.match((await c.put('/keys/google', { id: 'a1-b.apps.googleusercontent.com' })).data.error, /Clientschlüssel/);
  const saved = await c.put('/keys/google', { id: ' a1-b.apps.googleusercontent.com ', secret: 'google-streng-geheim' });
  assert.equal(saved.data.server.google, true);
  assert.deepEqual(saved.data.keys.google, { id: 'a1-b.apps.googleusercontent.com', secret: true });
  assert.ok((await c.post('/google')).data.pending.code, 'signing in works without a restart');
  assert.match((await c.put('/keys/ai', { provider: 'openai' })).data.error, /Modell/);
  assert.match((await c.put('/keys/ai', { provider: 'openai', model: 'm', base: 'file:///etc' })).data.error, /http/);
  assert.match((await c.put('/keys/ai', { provider: 'anthropic' })).data.error, /Schlüssel/);
  assert.equal((await c.put('/keys/ai', { provider: 'anthropic', key: 'ki-streng-geheim' })).data.server.aiHost, 'api.anthropic.com');
  assert.equal((await c.put('/keys/ai', { provider: 'anthropic', model: 'anderes' })).data.keys.ai.key, true, 'an empty field keeps the key');
  for (const f of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) if (f.isFile()) assert.ok(!fs.readFileSync(path.join(f.parentPath, f.name)).includes('streng-geheim'), f.name);
  assert.equal(fs.statSync(path.join(dir, 'keys.enc')).mode & 0o777, 0o600);

  // Still there after a restart, gone after removing them
  await s.stop();
  ({ s, c } = await program(t, options));
  assert.deepEqual((await c.get('/session')).data.server, { version: s.parts.version, solo: true, pdf: false, google: true, ai: true, aiHost: 'api.anthropic.com', aiModel: 'anderes' });
  s.parts.db.prepare("INSERT INTO google_accounts (user_id, email, refresh) SELECT id, 'a@b.c', 'x' FROM users").run();
  await c.put('/keys/google', { id: 'a1-b.apps.googleusercontent.com', secret: 'neu' });
  assert.equal(s.parts.db.prepare('SELECT COUNT(*) FROM google_accounts').pluck().get(), 1, 'a new secret keeps the sign-in');
  await c.put('/keys/google', { id: '' });
  await c.put('/keys/ai', { provider: '' });
  const now = (await c.get('/session')).data.server;
  assert.deepEqual([now.google, now.ai], [false, false]);
  assert.equal(s.parts.db.prepare('SELECT COUNT(*) FROM google_accounts').pluck().get(), 0);
});

test('on a server the settings page cannot change access keys', async (t) => {
  const s = await start(); t.after(s.stop);
  const c = s.client();
  await c.setup();
  assert.equal((await c.get('/keys')).status, 404);
  assert.equal((await c.put('/keys/ai', { provider: 'openai', model: 'm' })).status, 404);
  assert.equal((await c.get('/session')).data.server.solo, false);
});

test('a backup moves from the program to a server and back', async (t) => {
  const { c } = await program(t, { dataDir: temp(t) });
  const id = (await c.post('/projects', { project: sampleProject() })).data.id;
  const file = (await c.get('/admin/backup')).data;
  const server = await start({ dataDir: temp(t) }); t.after(server.stop);
  const admin = server.client();
  await admin.setup();
  assert.equal((await admin.call('POST', '/admin/restore', file)).status, 200);
  assert.equal((await server.client().login('ich', 'none')).status, 401, 'needs a new password from the command line first');
  const { token } = server.parts.auth.invite({ kind: 'reset', user: server.parts.auth.users()[0].id, by: 'Server' });
  const me = server.client();
  assert.equal((await me.post('/invites/' + token, { password: 'jetzt-mit-1' })).status, 200);
  assert.equal((await me.get('/projects')).data.projects[0].id, id);

  const { c: other } = await program(t, { dataDir: temp(t) });
  await other.get('/projects');
  assert.equal((await other.call('POST', '/admin/restore', (await me.get('/admin/backup')).data)).status, 200);
  assert.equal((await other.get('/projects')).data.projects[0].id, id, 'the program shows what belongs to the first admin');
});

test('live connection works with the secret and only with it', async (t) => {
  const { s, c } = await program(t);
  const id = (await c.post('/projects', { project: sampleProject() })).data.id;
  const live = await c.live(id);
  await c.ops(id, [{ o: 'set', p: ['title'], v: 'Neu' }]);
  await live.wait((e) => e.event === 'change');
  live.close();
  const other = s.client();
  assert.equal((await other.get(`/projects/${id}/live?client=abcdefgh&since=0`)).status, 401);
});

test('the program makes PDFs, a server does not', async (t) => {
  const s = await start({ solo: SECRET, print: async () => Buffer.from('%PDF-1.7 probe') }); t.after(s.stop);
  const c = s.client();
  c.cookie = 'federwerk_solo=' + SECRET;
  assert.equal((await c.get('/session')).data.server.pdf, true);
  const r = await c.post('/pdf');
  assert.deepEqual([r.status, r.headers.get('content-type'), Buffer.from(r.data).toString()], [200, 'application/pdf', '%PDF-1.7 probe']);
  assert.equal((await s.client().post('/pdf')).status, 401);
  const plain = await start(); t.after(plain.stop);
  const p = plain.client();
  await p.setup();
  assert.equal((await p.post('/pdf')).status, 404);
});
