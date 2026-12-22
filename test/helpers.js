// Starts the real app on a free port and gives tests a small browser-like client.

import http from 'node:http';
import { createApp } from '../src/create-app.js';

export async function start(options = {}) {
  const clock = { t: Date.parse('2026-12-22T10:00:00Z') };
  const errors = [];
  const { app, close, parts } = createApp({ now: () => clock.t, log: (e) => errors.push(e), ...options });
  const server = http.createServer(app);
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, clock, parts, errors, client: () => new Client(base), stop: () => new Promise((r) => { close(); server.closeAllConnections(); server.close(r); }) };
}

export class Client {
  constructor(base) { this.base = base; this.cookie = ''; this.id = 'c' + Math.random().toString(36).slice(2, 12); }

  async call(method, path, body, headers = {}) {
    const res = await fetch(this.base + '/api' + path, {
      method, headers: { 'x-federwerk': '1', ...(body !== undefined && !(body instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...headers },
      body: body === undefined ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = /Max-Age=0/.test(set) ? '' : set.split(';')[0];
    const type = res.headers.get('content-type') || '';
    return { status: res.status, headers: res.headers, data: type.includes('json') ? await res.json() : new Uint8Array(await res.arrayBuffer()) };
  }
  get(path) { return this.call('GET', path); }
  post(path, body = {}) { return this.call('POST', path, body); }
  put(path, body) { return this.call('PUT', path, body); }
  del(path) { return this.call('DELETE', path); }

  setup(name = 'Tobi') { return this.post('/setup', { name, login: name.toLowerCase(), password: 'geheim-123' }); }
  login(login, password = 'geheim-123') { return this.post('/login', { login, password }); }
  ops(project, ops, { rev = 0, label = 'Test' } = {}) { return this.post(`/projects/${project}/ops`, { client: this.id, rev, label, ops }); }

  /** Opens the live connection and collects events. */
  async live(project, since = 0) {
    const stop = new AbortController();
    const res = await fetch(`${this.base}/api/projects/${project}/live?client=${this.id}&since=${since}`, { headers: { cookie: this.cookie }, signal: stop.signal });
    const events = [], waiting = [];
    (async () => {
      let rest = '';
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          rest += value;
          const parts = rest.split('\n\n');
          rest = parts.pop();
          for (const p of parts) { const event = /^event: (.+)$/m.exec(p)?.[1], data = /^data: (.+)$/m.exec(p)?.[1]; if (event) { events.push({ event, data: JSON.parse(data) }); waiting.splice(0).forEach((f) => f()); } }
        }
      } catch { /* closed by the test */ }
      events.push({ event: 'end' });
      waiting.splice(0).forEach((f) => f());
    })();
    return {
      events, close: () => stop.abort(),
      async wait(test, ms = 3000) {
        const until = Date.now() + ms;
        for (;;) {
          const hit = events.find(test);
          if (hit) return hit;
          if (Date.now() > until) throw new Error('No such event. Got: ' + JSON.stringify(events).slice(0, 600));
          await Promise.race([new Promise((r) => { waiting.push(r); }), new Promise((r) => { setTimeout(r, 50); })]);
        }
      },
    };
  }
}

/** Invites a new person into a project and returns their client. */
export async function join(owner, project, role, name) {
  const { data } = await owner.post(`/projects/${project}/invites`, { role });
  const c = new Client(owner.base);
  const res = await c.post(`/invites/${data.token}`, { name, login: name.toLowerCase(), password: 'geheim-123' });
  if (res.status !== 201) throw new Error(JSON.stringify(res.data));
  c.user = res.data.user;
  return c;
}
