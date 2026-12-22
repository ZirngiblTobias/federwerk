// Writing help: both API formats, permissions and errors.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { emptyProject } from '../public/js/sample.js';
import { join, start } from './helpers.js';

async function fakeModel(t) {
  const f = { seen: [], status: 200, answer: null };
  const server = http.createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    f.seen.push({ url: req.url, headers: req.headers, body: JSON.parse(raw) });
    res.writeHead(f.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(f.answer ?? (req.url.endsWith('/messages') ? { content: [{ type: 'thinking', thinking: 'hm' }, { type: 'text', text: 'Hallo' }], stop_reason: 'end_turn' } : { choices: [{ message: { content: 'Hallo' }, finish_reason: 'stop' }] })));
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  t.after(() => new Promise((r) => { server.closeAllConnections(); server.close(r); }));
  f.base = `http://127.0.0.1:${server.address().port}`;
  return f;
}
async function world(t, ai) {
  const s = await start({ ai }); t.after(s.stop);
  const c = s.client();
  await c.setup();
  const id = (await c.post('/projects', { project: emptyProject('Buch') })).data.id;
  return { s, c, id, ask: (who = c, body = { system: 'Du bist Jette.', messages: [{ role: 'user', content: 'Wie geht es dir?' }] }) => who.post(`/projects/${id}/ai`, body), allow: () => c.ops(id, [{ o: 'set', p: ['ai'], v: true }]) };
}

test('Anthropic format', async (t) => {
  const f = await fakeModel(t);
  const { c, ask, allow } = await world(t, { provider: 'anthropic', key: 'sk-test', base: f.base });
  assert.equal((await ask()).status, 403, 'off until the owner allows it');
  await allow();
  const r = await ask();
  assert.deepEqual(r.data, { text: 'Hallo', truncated: false });
  const [{ url, headers, body }] = f.seen;
  assert.equal(url, '/v1/messages');
  assert.equal(headers['x-api-key'], 'sk-test');
  assert.equal(headers['anthropic-version'], '2026-10-21');
  assert.deepEqual(Object.keys(body).sort(), ['max_tokens', 'messages', 'model', 'system']);
  assert.equal((await c.get('/session')).data.server.ai, true);
});

test('OpenAI format for local servers, without a key', async (t) => {
  const f = await fakeModel(t);
  const { ask, allow } = await world(t, { provider: 'openai', base: f.base + '/v1/', model: 'llama' });
  await allow();
  assert.equal((await ask()).data.text, 'Hallo');
  const [{ url, headers, body }] = f.seen;
  assert.equal(url, '/v1/chat/completions');
  assert.equal(headers.authorization, undefined);
  assert.equal(body.messages[0].role, 'system');
  assert.equal(body.max_tokens, 8000);
});

test('only owners switch it on, readers cannot ask, the hour has a limit', async (t) => {
  const f = await fakeModel(t);
  const { s, c, id, ask, allow } = await world(t, { provider: 'anthropic', key: 'k', base: f.base, perHour: 3 });
  const mara = await join(c, id, 'editor', 'Mara'), lena = await join(c, id, 'reader', 'Lena');
  assert.equal((await mara.ops(id, [{ o: 'set', p: ['ai'], v: true }])).status, 403);
  await allow();
  assert.equal((await ask(lena)).status, 403);
  for (let i = 0; i < 3; i++) assert.equal((await ask(mara)).status, 200);
  assert.equal((await ask(mara)).status, 429);
  assert.equal((await ask(c)).status, 200, 'everybody has their own limit');
  s.clock.t += 3600001;
  assert.equal((await ask(mara)).status, 200);
});

test('errors are explained, and nothing leaks', async (t) => {
  const f = await fakeModel(t);
  const { s, ask, allow } = await world(t, { provider: 'anthropic', key: 'sk-geheim', base: f.base });
  await allow();
  for (const [status, text] of [[401, /Schlüssel/], [404, /Modell/], [429, /ausgelastet/], [500, /Fehler/]]) { f.status = status; const r = await ask(); assert.equal(r.status, 502); assert.match(r.data.error, text); assert.ok(!JSON.stringify(r.data).includes('sk-geheim')); }
  f.status = 200;
  f.answer = { content: [], stop_reason: 'refusal' };
  assert.match((await ask()).data.error, /anders/);
  for (const body of [{ messages: [{ role: 'user', content: 'x'.repeat(200001) }] }, {}, { messages: [] }, { messages: [{ role: 'system', content: 'x' }] }, { messages: [{ role: 'user', content: 'x' }, { role: 'assistant', content: 'y' }] }]) assert.equal((await ask(undefined, body)).status, 400);
  assert.deepEqual(s.errors, []);
});

test('without a provider the feature is simply off', async (t) => {
  const { c, ask, allow } = await world(t, {});
  await allow();
  assert.equal((await ask()).status, 409);
  assert.equal((await c.get('/session')).data.server.ai, false);
});
