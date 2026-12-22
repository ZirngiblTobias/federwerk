// What can be said about the program without opening its window. The window
// itself is opened by desktop/check.js, here and before every release.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), run = promisify(execFile);
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8'), json = (file) => JSON.parse(read(file));

test('every file is valid on its own', async () => {
  const files = ['public/js', 'src', 'scripts', 'desktop'].flatMap((dir) => fs.readdirSync(path.join(root, dir), { recursive: true }).map((f) => path.join(dir, f))).filter((f) => f.endsWith('.js') && !/desktop.(node_modules|app|dist)/.test(f));
  assert.ok(files.length > 60);
  await Promise.all(files.map((f) => run(process.execPath, ['--check', path.join(root, f)])));
});

test('all versions agree and the changelog knows the current one', async () => {
  const { version } = json('package.json');
  for (const f of ['package-lock.json', 'desktop/package.json', 'desktop/package-lock.json']) assert.equal(json(f).version, version, f);
  assert.equal(json('desktop/package-lock.json').packages[''].version, version);
  const { stdout } = await run(process.execPath, [path.join(root, 'desktop/release-notes.js'), 'v' + version], { env: { ...process.env, GITHUB_REPOSITORY: 'somebody/federwerk' } });
  assert.match(stdout, new RegExp(`Federwerk-${version.replaceAll('.', '\\.')}-mac-arm64\\.dmg`));
  for (const [, link] of stdout.matchAll(/\]\(([^)]+)\)/g)) assert.match(link, /^(#|https:)/, 'a relative link leads nowhere on the page of a release');
  await assert.rejects(run(process.execPath, [path.join(root, 'desktop/release-notes.js'), 'v0.0.1']));
});

test('the page knows every command of the menu bar', () => {
  const source = read('desktop/menu.js'), commands = [...source.matchAll(/say\('([a-z]+)'/g)].map((m) => m[1]), menu = /const MENU = \{(.+?)\n\};/s.exec(read('public/js/main.js'))[1];
  assert.ok(commands.length >= 12, commands.join());
  // Every entry has its words in both languages
  const texts = /const TEXT = (\{.+?\n\});/s.exec(source)[1], both = new Function('mac', `return ${texts}`);
  for (const mac of [true, false]) { const { de, en } = both(mac); assert.deepEqual(Object.keys(de), Object.keys(en)); for (const c of commands) assert.ok(de[c] && en[c], c); }
  for (const c of commands) assert.match(menu, new RegExp(`\\b${c}:`), c);
});

test('the program contains no access keys and nobody\'s data', () => {
  const stage = read('desktop/stage.js');
  assert.ok(!/\.env|'data'/.test(stage));
  for (const f of ['.gitignore', '.dockerignore']) assert.ok(fs.existsSync(path.join(root, f)));
  for (const line of ['.env', 'data/', '*.db', 'secret.key', 'keys.enc', 'desktop/app/', 'desktop/dist/']) assert.ok(read('.gitignore').split('\n').includes(line), line);
});
