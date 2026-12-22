// Federwerk as a program: one window, and behind it the same app that also runs
// on a server. Nobody logs in, because only this window knows the secret the
// app asks for. Everything is stored in one folder on this computer.

import { app, BrowserWindow, dialog, nativeTheme, screen, session, shell } from 'electron';
import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp, VERSION } from '../src/create-app.js';
import { COOKIE } from '../src/solo.js';
import { contextMenu, mainMenu } from './menu.js';

const MAC = process.platform === 'darwin';
const CHECK = process.argv.includes('--smoke-test'); // starts once with empty data, says whether it works, and ends
const HOME = process.env.FEDERWERK_HOME || (CHECK ? fs.mkdtempSync(path.join(os.tmpdir(), 'federwerk-')) : '');
if (HOME) app.setPath('userData', path.resolve(HOME));
app.commandLine.appendSwitch('no-proxy-server'); // the window only talks to this computer
app.commandLine.appendSwitch('use-mock-keychain'); // nothing goes into the Mac's keychain, so nobody is asked for a password
if (process.platform === 'win32') app.setAppUserModelId('app.federwerk.desktop');
process.umask(0o077); // files written here are private to this account
if (!HOME) moveIn(path.join(app.getPath('appData'), 'Geflecht'), app.getPath('userData'));

/** The program was called Geflecht until version 1.1. Its data moves into the new folder. */
function moveIn(from, to) {
  if (!fs.existsSync(path.join(from, 'data')) || fs.existsSync(path.join(to, 'data'))) return;
  try {
    // Somebody may still have the old program open. Its lock names the process.
    const pid = Number(/-(\d+)$/.exec(fs.readlinkSync(path.join(from, 'SingletonLock')))?.[1]);
    process.kill(pid, 0);
    throw Object.assign(new Error('Geflecht is still running.'), { code: 'OLD_RUNS' });
  } catch (err) { if (err.code === 'OLD_RUNS') { stillOpen(); return; } }
  try {
    fs.mkdirSync(to, { recursive: true });
    fs.renameSync(path.join(from, 'data'), path.join(to, 'data'));
    if (fs.existsSync(path.join(from, 'window.json'))) fs.renameSync(path.join(from, 'window.json'), path.join(to, 'window.json'));
  } catch { stillOpen(); }
}
function stillOpen() {
  const de = /^de/i.test(process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale);
  dialog.showErrorBox('Federwerk', de ? 'Diese Version heißt jetzt Federwerk und übernimmt deine Daten aus Geflecht. Beende dafür zuerst Geflecht und starte Federwerk dann noch einmal.' : 'This version is called Federwerk now and takes over your data from Geflecht. Quit Geflecht first, then start Federwerk again.');
  process.exit(0);
}

const dataDir = path.join(app.getPath('userData'), 'data');
const stateFile = path.join(app.getPath('userData'), 'window.json');
const logFile = path.join(dataDir, 'protokoll.txt');
const log = (err) => { try { fs.appendFileSync(logFile, `${new Date().toISOString()} ${err?.stack || err}\n`); } catch { /* nothing more to do */ } };

let win = null, core = null, server = null, base = '';
let state = {};
try { state = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch { /* first start */ }
// The page decides about the language and the program follows. Before the first start it is the computer's.
if (state.lang) app.commandLine.appendSwitch('lang', app.getPreferredSystemLanguages().find((x) => x.split('-')[0] === state.lang) || { de: 'de', en: 'en-GB' }[state.lang]);
const language = () => state.lang || (/^de\b/i.test(app.getPreferredSystemLanguages()[0] || app.getLocale()) ? 'de' : 'en');
const remember = (change) => { state = { ...state, ...change }; try { fs.writeFileSync(stateFile, JSON.stringify(state)); } catch (err) { log(err); } };

/* ------------------------------------------------------- the app behind it */

/** The pages the export dialog has laid out, as a PDF. */
const print = () => win.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true, generateTaggedPDF: true, generateDocumentOutline: true });

const listen = (port) => new Promise((resolve, reject) => {
  const s = http.createServer(core.app);
  s.once('error', reject);
  s.listen(port, '127.0.0.1', () => resolve(s)); // this computer only
});

async function serve(secret) {
  fs.mkdirSync(dataDir, { recursive: true });
  try { if (fs.statSync(logFile).size > 1e6) fs.rmSync(logFile); } catch { /* no log yet */ }
  core = createApp({ dataDir, solo: secret, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, log, print });
  // Always the same address, because the page keeps unsent work under it
  server = await listen(state.port || 0).catch(() => listen(0));
  const { port } = server.address();
  if (port !== state.port) remember({ port });
  base = `http://127.0.0.1:${port}/`;
}

function stop() {
  if (!core) return;
  server?.closeAllConnections();
  server?.close();
  core.close();
  core = null;
}

/* -------------------------------------------------------------- the window */

const ours = (url) => url.startsWith(base) || /^(blob|data|devtools):/.test(url);

async function lockDown(secret) {
  const s = session.defaultSession;
  // A Mac checks spelling by itself. Elsewhere Chromium would fetch dictionaries from Google.
  if (!MAC) { s.setSpellCheckerLanguages([]); s.setSpellCheckerEnabled(false); }
  await s.cookies.set({ url: base, name: COOKIE, value: secret, httpOnly: true, sameSite: 'strict' });
  // The window talks to the app behind it and to nobody else
  s.webRequest.onBeforeRequest((request, done) => done({ cancel: !ours(request.url) }));
  const allowed = (permission) => permission === 'clipboard-sanitized-write';
  s.setPermissionRequestHandler((contents, permission, done) => done(allowed(permission)));
  s.setPermissionCheckHandler((contents, permission) => allowed(permission));
  s.on('will-download', (ev, item) => item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), item.getFilename()) }));
}

/** The place from last time, unless that screen is gone. */
function bounds() {
  const b = state.bounds;
  const seen = b && screen.getAllDisplays().some(({ workArea: a }) => b.x < a.x + a.width - 100 && b.x + b.width > a.x + 100 && b.y >= a.y - 20 && b.y < a.y + a.height - 100);
  if (seen) return b;
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  return { width: Math.min(1480, width), height: Math.min(940, height) };
}

function open() {
  win = new BrowserWindow({
    ...bounds(), minWidth: 420, minHeight: 520, title: 'Federwerk', show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#190d14' : '#ffffff',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: MAC },
  });
  const page = win.webContents, outside = (url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url).catch(log); };
  page.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
  page.on('will-navigate', (ev) => { if (!ev.url.startsWith(base)) { ev.preventDefault(); outside(ev.url); } });
  page.on('context-menu', (ev, params) => contextMenu(win, params));
  page.on('did-finish-load', async () => { const lang = await page.executeJavaScript('document.documentElement.lang').catch(() => ''); if (['de', 'en'].includes(lang) && lang !== state.lang) { remember({ lang }); menus(); } });
  page.on('render-process-gone', (ev, details) => { log(`Window process ended: ${details.reason}`); if (details.reason !== 'clean-exit') page.reload(); });
  win.once('ready-to-show', () => { if (CHECK) return; if (state.maximized) win.maximize(); win.show(); });
  win.on('close', () => { if (!CHECK) remember({ bounds: win.getNormalBounds(), maximized: win.isMaximized() }); });
  win.on('closed', () => { win = null; });
  // The country this computer is set to decides how dates and numbers look
  return win.loadURL(`${base}?home=${encodeURIComponent(app.getSystemLocale())}`);
}

function menus() {
  mainMenu({ lang: language(), tell, openData: () => shell.openPath(dataDir) });
  app.setAboutPanelOptions({ applicationName: 'Federwerk', applicationVersion: VERSION, version: '', copyright: language() === 'de' ? 'Freie Software (MIT-Lizenz). Alle Daten bleiben auf diesem Rechner.' : 'Free software (MIT License). All data stays on this computer.' });
}
/** Menu entries are carried out by the page, which knows what is selected. */
const tell = (what) => win?.webContents.executeJavaScript(`dispatchEvent(new CustomEvent('menu', { detail: ${JSON.stringify(what)} }))`).catch(log);

/* ------------------------------------------- the check after a new version */

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
// Notes every address the app behind the window looks up. What the window itself does is in Chromium's log (check.js).
const asked = new Set();
if (CHECK) { const { lookup } = dns; dns.lookup = (host, ...rest) => { if (host !== '127.0.0.1') asked.add(host); return lookup(host, ...rest); }; }

async function check() {
  let up = false;
  for (const until = Date.now() + 60000; !up && Date.now() < until; await wait(250)) {
    const seen = await win.webContents.executeJavaScript("[document.querySelectorAll('#nav a').length, document.querySelectorAll('.node').length, !!document.querySelector('dialog[open]')]").catch(() => []);
    up = seen[0] > 5 && seen[1] > 5 && seen[2];
  }
  if (!up) { console.error('The window stayed empty.', fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : ''); return 1; }
  await wait(5000); // time for anything that wants to call home
  if (asked.size) { console.error(`The app looked up ${[...asked].join(', ')}.`); return 1; }
  console.log(`Federwerk ${VERSION} works on ${process.platform} ${process.arch} (Electron ${process.versions.electron})`);
  return 0;
}

/* ------------------------------------------------------------------- start */

async function start() {
  const secret = crypto.randomBytes(32).toString('base64url');
  await serve(secret);
  await lockDown(secret);
  menus();
  // Started from the source code, the dock would show Electron's own icon
  if (MAC && !app.isPackaged) app.dock.setIcon(path.join(import.meta.dirname, 'build', 'icon-dock.png'));
  await open();
  if (CHECK) { const code = await check(); win.destroy(); stop(); app.exit(code); }
}

if (!CHECK && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
  app.on('window-all-closed', () => { if (!CHECK) app.quit(); });
  app.on('will-quit', () => { session.defaultSession.flushStorageData(); stop(); });
  app.whenReady().then(start).catch((err) => {
    log(err);
    if (CHECK) console.error(err);
    else {
      const de = language() === 'de', newer = err.code === 'NEWER_DATA';
      if (de) dialog.showErrorBox('Federwerk startet nicht', `${newer ? 'Deine Daten stammen aus einer neueren Version von Federwerk. Lade die aktuelle Version herunter.' : err.message}\n\nDeine Daten sind unverändert. Sie liegen hier:\n${dataDir}`);
      else dialog.showErrorBox('Federwerk cannot start', `${newer ? 'Your data comes from a newer version of Federwerk. Download the current version.' : err.message}\n\nYour data is unchanged. You find it here:\n${dataDir}`);
    }
    app.exit(1);
  });
}
