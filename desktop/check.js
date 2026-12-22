// Starts the packed program once with empty data. Two things have to be true:
// its window comes up, and it has not tried to reach anybody on the internet.
// Looks for the program in desktop/dist, or takes its path.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist'), arm = process.arch === 'arm64' ? '-arm64' : '';
const usual = { darwin: `mac${arm}/Federwerk.app/Contents/MacOS/Federwerk`, win32: `win${arm}-unpacked/Federwerk.exe`, linux: `linux${arm}-unpacked/federwerk` }[process.platform];
const program = process.argv[2] || path.join(dist, usual);
if (!fs.existsSync(program)) { console.error(`There is no program at ${program}`); process.exit(1); }

/** The computers the window asked for something, according to Chromium's own network log. */
function contacted(file) {
  if (!fs.existsSync(file)) return new Set();
  const [head, ...lines] = fs.readFileSync(file, 'utf8').split('\n'); // one event per line
  const request = Number(/"URL_REQUEST_START_JOB":(\d+)/.exec(head)?.[1]);
  const read = (line) => { try { return JSON.parse(line.replace(/,$/, '')); } catch { return null; } };
  const urls = lines.map(read).filter((e) => e?.type === request && e.params?.url).map((e) => new URL(e.params.url));
  return new Set(urls.map((url) => url.hostname).filter(Boolean));
}

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'federwerk-')), log = path.join(home, 'network.json');
const run = spawnSync(program, ['--smoke-test', `--log-net-log=${log}`, ...process.argv.slice(3)], { stdio: 'inherit', timeout: 120000, env: { ...process.env, FEDERWERK_HOME: home } });
const hosts = contacted(log), own = hosts.delete('127.0.0.1');
try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* the system clears its temp folder itself */ }

const problems = [];
if (run.status !== 0) problems.push(`It ended with ${run.error?.message || run.signal || run.status}.`);
if (!own) problems.push('The network log is empty, so nothing is proven.');
if (hosts.size) problems.push(`It wanted to reach ${[...hosts].join(', ')}.`);
console.log(problems.length ? `Not good: ${problems.join(' ')}` : 'The program starts and talks to nobody.');
process.exit(problems.length ? 1 : 0);
