// The scripts for looking after a server, and what they generate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { handbook } from '../scripts/build-handbook.js';
import { applies, GUIDE } from '../public/js/guide.js';
import { start } from './helpers.js';

const root = path.join(import.meta.dirname, '..');
const temp = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'federwerk-test-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const run = (script, args, dir) => spawnSync(process.execPath, [path.join(root, 'scripts', script), ...args], { env: { ...process.env, DATA_DIR: dir }, encoding: 'utf8', cwd: dir });

test('a link from the command line sets a new password while the app runs', async (t) => {
  const dir = temp(t), s = await start({ dataDir: dir }); t.after(s.stop);
  await s.client().setup();
  const out = run('reset-password.js', ['TOBI', 'https://buch.example/'], dir);
  assert.equal(out.status, 0, out.stderr);
  const link = /https:\/\/buch\.example\/#einladung-([\w-]+)/.exec(out.stdout);
  assert.ok(link, out.stdout);
  const c = s.client();
  assert.equal((await c.post('/invites/' + link[1], { password: 'wieder-da-1' })).status, 200);
  assert.equal((await c.get('/projects')).status, 200);
  const wrong = run('reset-password.js', ['niemand'], dir);
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /tobi/);
});

test('a backup from the command line', async (t) => {
  const dir = temp(t), s = await start({ dataDir: dir }); t.after(s.stop);
  await s.client().setup();
  const file = path.join(dir, 'sub', 'mine.db');
  assert.equal(run('backup.js', [file], dir).status, 0);
  const db = new Database(file, { readonly: true });
  assert.deepEqual([db.prepare('SELECT COUNT(*) FROM users').pluck().get(), db.prepare('SELECT COUNT(*) FROM sessions').pluck().get()], [1, 0]);
  db.close();
  assert.equal(run('backup.js', [file], dir).status, 1, 'does not overwrite');
  assert.equal(run('backup.js', [], temp(t)).status, 1, 'no database here');
});

test('both handbooks match the texts in the app', () => {
  for (const lang of ['de', 'en']) assert.equal(fs.readFileSync(path.join(root, 'docs', lang, 'handbook.md'), 'utf8'), handbook(lang), 'run: npm run handbook');
});

/** The anchor GitHub gives a heading. */
const anchor = (text) => text.replace(/[*`]|\[([^\]]*)\]\([^)]*\)/g, '$1').trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-');
test('every document exists in both languages, and every link leads somewhere', () => {
  const docs = (lang) => fs.readdirSync(path.join(root, 'docs', lang)).filter((f) => f.endsWith('.md')).sort();
  assert.deepEqual(docs('de'), docs('en'));
  const files = [...['README.md', 'README.de.md', 'CHANGELOG.md'], ...['de', 'en'].flatMap((l) => docs(l).map((f) => `docs/${l}/${f}`))];
  const text = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/```[\s\S]*?```/g, '');
  const wrong = [];
  for (const file of files) for (const [, link] of [...text(file).matchAll(/\]\(([^)\s]+)\)/g), ...text(file).matchAll(/(?:src|srcset|href)="([^"]+)"/g)]) {
    if (/^(https?:|mailto:)/.test(link)) continue;
    const [to, hash] = link.split('#'), target = to ? path.posix.join(path.posix.dirname(file), to) : file;
    if (!fs.existsSync(path.join(root, target))) { wrong.push(`${file}: ${link}`); continue; }
    if (hash && ![...text(target).matchAll(/^#{1,6} (.*)$/gm)].some(([, h]) => anchor(h.replace(/\\(.)/g, '$1')) === decodeURIComponent(hash))) wrong.push(`${file}: ${link}`);
  }
  assert.deepEqual(wrong, []);
});

test('every view of each mode has a chapter, and every document the guide names exists', () => {
  const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
  for (const [, route, only] of html.matchAll(/<a href="#(\w+)"(?: data-only="(\w+)")?><svg/g)) for (const expert of [true, false]) {
    if (only && (only === 'expert') !== expert) continue;
    assert.ok(GUIDE.some((c) => c.route === route && applies(c, { expert, edition: 'server', admin: true }) && c.steps.length), `${route} (${expert ? 'expert' : 'simple'})`);
  }
  for (const [, file] of JSON.stringify(GUIDE).matchAll(/(docs\/[\w./]+\.md)/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
});

test('the demo builds and holds nothing that needs a server', (t) => {
  const dir = path.join(temp(t), 'demo');
  execFileSync(process.execPath, [path.join(root, 'scripts', 'build-demo.js'), dir]);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.match(html, /data-backend="local"/);
  for (const [, ref] of html.matchAll(/(?:href|src)="([^"#]+)"/g)) assert.ok(fs.existsSync(path.join(dir, ref)), ref);
});

test('nothing private is part of the repository', () => {
  const ignored = fs.readFileSync(path.join(root, '.gitignore'), 'utf8').split('\n');
  for (const line of ['.env', 'data/', '*.db', 'secret.key']) assert.ok(ignored.includes(line), line);
  const example = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  for (const key of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'AI_API_KEY', 'SECRET_KEY']) assert.match(example, new RegExp(`^${key}=$`, 'm'), `${key} stays empty`);
});
