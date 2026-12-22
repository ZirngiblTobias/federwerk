// Collects what belongs into the program in desktop/app: the app itself, the
// window around it and the libraries it needs. No tests, no tools, and never
// anybody's data.

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), target = path.join(here, 'app');
const read = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
const shell = read(here), { name, version, license, type, engines, dependencies } = read(root);
if (shell.version !== version) throw new Error(`desktop/package.json says ${shell.version}, package.json says ${version}`);

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(path.join(target, 'desktop'), { recursive: true });
for (const f of ['src', 'public', 'package-lock.json', '.npmrc', 'LICENSE', 'THIRD-PARTY-NOTICES.md']) fs.cpSync(path.join(root, f), path.join(target, f), { recursive: true });
for (const f of ['main.js', 'menu.js']) fs.copyFileSync(path.join(here, f), path.join(target, 'desktop', f));
fs.writeFileSync(path.join(target, 'package.json'), `${JSON.stringify({ name, productName: shell.productName, version, description: shell.description, author: shell.author, license, private: true, type, main: 'desktop/main.js', engines, dependencies }, null, 2)}\n`);
execSync('npm ci --omit=dev --no-audit --no-fund', { cwd: target, stdio: 'inherit' });
console.log(`Federwerk ${version} is ready to be packed in ${target}`);
