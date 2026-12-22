// Opens the program that "npm run app" has just built for this computer.

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const dist = path.join(import.meta.dirname, 'dist');
const found = fs.readdirSync(dist).flatMap((dir) => ['Federwerk.app', 'Federwerk.exe', 'federwerk'].map((f) => path.join(dist, dir, f))).filter((f) => fs.existsSync(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
if (!found) { console.error(`There is no program in ${dist}.`); process.exit(1); }
console.log(`Your program: ${found}`);
if (process.platform === 'darwin') { console.log('Drag it into the Applications folder to keep it.'); execFileSync('open', [found]); execFileSync('open', ['-R', found]); } else spawn(found, { detached: true, stdio: 'ignore' }).unref();
