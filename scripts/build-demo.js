// Builds a version without a server that keeps everything in the browser. It
// can be put on any web space, GitHub Pages for example.
// Usage: npm run build:demo [-- target folder]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.resolve(process.argv[2] || path.join(root, 'demo'));
const SERVER_ONLY = ['manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];

fs.rmSync(target, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), target, { recursive: true, filter: (file) => !SERVER_ONLY.includes(path.basename(file)) });

const file = path.join(target, 'index.html');
const change = (html, from, to) => { if (!html.includes(from)) throw new Error(`index.html no longer contains ${from}`); return html.replace(from, to); };
let page = fs.readFileSync(file, 'utf8');
page = change(page, 'data-backend="server"', 'data-backend="local"');
page = change(page, '<title>Federwerk</title>', '<title>Federwerk Demo</title>');
page = change(page, '<link rel="apple-touch-icon" href="icon-180.png">\n', '');
page = change(page, '<link rel="manifest" href="manifest.webmanifest">\n', '');
fs.writeFileSync(file, page);
console.log(`Demo written to ${target}`);
