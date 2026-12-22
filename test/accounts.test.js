// First start, logins, invitations, roles on the server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyProject } from '../public/js/sample.js';
import { join, start } from './helpers.js';

test('the first person sets up the server, nobody after that', async (t) => {
  const s = await start(); t.after(s.stop);
  const a = s.client(), b = s.client();
  assert.equal((await a.get('/session')).data.setup, true);
  assert.equal((await a.post('/setup', { name: 'A', login: 'a', password: 'kurz' })).status, 400);
  const both = await Promise.all([a.setup('Tobi'), b.setup('Eve')]);
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
  assert.equal((await b.setup('Eve')).status, 409);
  const session = (await (both[0].status === 201 ? a : b).get('/session')).data;
  assert.equal(session.setup, false);
  assert.equal(session.user.admin, true);
  assert.equal(session.user.password, undefined);
});

test('login, logout and the brake after eight wrong passwords', async (t) => {
  const s = await start(); t.after(s.stop);
  await s.client().setup();
  const c = s.client();
  assert.equal((await c.get('/projects')).status, 401);
  assert.equal((await c.login('TOBI')).status, 200, 'upper and lower case do not matter');
  assert.equal((await c.get('/projects')).status, 200);
  await c.post('/logout');
  assert.equal((await c.get('/projects')).status, 401);
  for (let i = 0; i < 8; i++) assert.equal((await c.login('tobi', 'falsch')).status, 401);
  assert.equal((await c.login('tobi')).status, 429);
  assert.equal((await c.login('niemand', 'falsch')).status, 401, 'others are not locked out');
  s.clock.t += 15 * 60000 + 1;
  assert.equal((await c.login('tobi')).status, 200);
});

test('sessions end after 30 days without a visit', async (t) => {
  const s = await start(); t.after(s.stop);
  const c = s.client();
  await c.setup();
  s.clock.t += 29 * 86400000;
  assert.equal((await c.get('/projects')).status, 200);
  s.clock.t += 29 * 86400000;
  assert.equal((await c.get('/projects')).status, 200, 'every visit extends the login');
  s.clock.t += 31 * 86400000;
  assert.equal((await c.get('/projects')).status, 401);
});

test('requests from other websites are refused', async (t) => {
  const s = await start(); t.after(s.stop);
  const c = s.client();
  await c.setup();
  const attempt = (headers) => fetch(s.base + '/api/logout', { method: 'POST', headers: { cookie: c.cookie, ...headers } }).then((r) => r.status);
  assert.equal(await attempt({}), 403);
  assert.equal(await attempt({ 'x-federwerk': '1', origin: 'https://evil.example' }), 403);
  assert.equal(await attempt({ 'x-federwerk': '1', 'sec-fetch-site': 'cross-site' }), 403);
  assert.equal(await attempt({ 'x-federwerk': '1', origin: s.base }), 200);
});

test('invitation links work once and lead into the project', async (t) => {
  const s = await start(); t.after(s.stop);
  const owner = s.client();
  await owner.setup();
  const project = (await owner.post('/projects', { project: emptyProject('Buch') })).data.id;
  const { token } = (await owner.post(`/projects/${project}/invites`, { role: 'reader' })).data;
  const guest = s.client();
  assert.deepEqual((({ kind, project: p, role, by }) => ({ kind, p, role, by }))((await guest.get('/invites/' + token)).data), { kind: 'join', p: 'Buch', role: 'reader', by: 'Tobi' });
  assert.equal((await guest.post('/invites/' + token, { name: 'Mara', login: 'tobi', password: 'geheim-123' })).status, 409, 'taken login');
  assert.equal((await guest.post('/invites/' + token, { name: 'Mara', login: 'mara', password: 'geheim-123' })).status, 201);
  assert.equal((await guest.get('/projects')).data.projects[0].role, 'reader');
  assert.equal((await s.client().get('/invites/' + token)).status, 404);
  // Somebody with an account just joins
  const second = (await owner.post('/projects', { project: emptyProject('Zweites') })).data.id;
  const again = (await owner.post(`/projects/${second}/invites`, { role: 'editor' })).data.token;
  assert.equal((await guest.post('/invites/' + again)).data.project, second);
  assert.equal((await guest.get('/projects')).data.projects.length, 2);
  // Links expire
  const old = (await owner.post(`/projects/${project}/invites`, { role: 'editor' })).data.token;
  s.clock.t += 7 * 86400000 + 1;
  assert.equal((await s.client().get('/invites/' + old)).status, 404);
});

test('a reset link sets a new password and ends old logins', async (t) => {
  const s = await start(); t.after(s.stop);
  const admin = s.client();
  await admin.setup();
  const project = (await admin.post('/projects', { project: emptyProject('Buch') })).data.id;
  const mara = await join(admin, project, 'editor', 'Mara');
  assert.equal((await mara.post(`/admin/users/${mara.user.id}/reset`)).status, 403);
  const { token } = (await admin.post(`/admin/users/${mara.user.id}/reset`)).data;
  const fresh = s.client();
  assert.equal((await fresh.get('/invites/' + token)).data.login, 'mara');
  assert.equal((await fresh.post('/invites/' + token, { password: 'neues-passwort' })).status, 200);
  assert.equal((await mara.get('/projects')).status, 401);
  assert.equal((await s.client().login('mara')).status, 401);
  assert.equal((await s.client().login('mara', 'neues-passwort')).status, 200);
});

test('own account: name, password, preferences', async (t) => {
  const s = await start(); t.after(s.stop);
  const c = s.client(), other = s.client();
  await c.setup();
  await other.login('tobi');
  assert.equal((await c.put('/me', { name: 'Tobias' })).data.user.name, 'Tobias');
  assert.equal((await c.put('/me/password', { old: 'falsch', password: 'neu-neu-neu' })).status, 403);
  assert.equal((await c.put('/me/password', { old: 'geheim-123', password: 'neu-neu-neu' })).status, 200);
  assert.equal((await c.get('/projects')).status, 200, 'this browser stays logged in');
  assert.equal((await other.get('/projects')).status, 401);
  const prefs = (await c.put('/me/prefs', { mode: 'expert', theme: 'pink', seen: { netz: 1 }, unfug: 1 })).data.prefs;
  assert.deepEqual(prefs, { mode: 'expert', seen: { netz: 1 } });
  assert.deepEqual((await c.get('/session')).data.user.prefs, prefs);
});

test('admins manage people, but one admin always remains', async (t) => {
  const s = await start(); t.after(s.stop);
  const admin = s.client();
  const me = (await admin.setup()).data.user;
  const project = (await admin.post('/projects', { project: emptyProject('Buch') })).data.id;
  const mara = await join(admin, project, 'editor', 'Mara');
  assert.equal((await mara.get('/admin/users')).status, 403);
  assert.equal((await admin.get('/admin/users')).data.users.length, 2);
  assert.equal((await admin.put('/admin/users/' + me.id, { admin: false })).status, 400);
  assert.equal((await admin.del('/admin/users/' + me.id)).status, 400);
  assert.equal((await admin.put('/admin/users/' + mara.user.id, { admin: true })).status, 200);
  // Tobi owns a project Mara works on, so he cannot simply vanish
  assert.equal((await mara.del('/admin/users/' + me.id)).status, 400);
  await admin.put(`/projects/${project}/members/${mara.user.id}`, { role: 'owner' });
  assert.equal((await mara.del('/admin/users/' + me.id)).status, 200);
  assert.equal((await admin.get('/projects')).status, 401);
});

test('behind a proxy the brake looks at the real address, otherwise it ignores the header', async (t) => {
  for (const [trustProxy, other] of [['true', 401], ['1', 401], ['loopback', 401], ['false', 429], ['', 429]]) {
    const s = await start({ trustProxy }); t.after(s.stop);
    await s.client().setup();
    const from = (ip) => s.client().call('POST', '/login', { login: 'tobi', password: 'falsch-1' }, { 'x-forwarded-for': ip });
    for (let i = 0; i < 8; i++) assert.equal((await from('203.0.113.7')).status, 401);
    assert.equal((await from('203.0.113.7')).status, 429);
    assert.equal((await from('198.51.100.4')).status, other, `TRUST_PROXY=${trustProxy}`);
  }
});
