// Puts the parts together. Returns the Express app and a function that shuts
// everything down. Tests and other shells (a desktop window, say) start here.

import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAi } from './ai.js';
import { createAuth } from './auth.js';
import { nightly } from './backup.js';
import { loadKey } from './crypto-utils.js';
import en from '../public/js/lang/en.js';
import { translate } from '../public/js/i18n.js';
import { databaseIn, openDb } from './db.js';
import { HttpError } from './errors.js';
import { createGoogle } from './google/client.js';
import { createSync } from './google/sync.js';
import { createHub } from './live.js';
import { createProjects } from './projects.js';
import { aloneHere, createKeys } from './solo.js';
import { accountRoutes } from './routes/account.js';
import { adminRoutes } from './routes/admin.js';
import { projectRoutes } from './routes/projects.js';
import { headers, sameSiteOnly } from './security.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

/** TRUST_PROXY: true (one proxy in front), a number of proxies or a list of addresses. */
const proxies = (v) => (/^(|0|no|false|nein)$/i.test(v) ? false : /^(true|yes|ja)$/i.test(v) ? 1 : /^\d+$/.test(v) ? Number(v) : v);

export function createApp({
  dataDir = '', timezone = 'Europe/Berlin', cookieSecure = false, trustProxy = '', secretKey = '', google: g = {}, ai: a = {}, backupKeep = 7, syncMinutes = 5, syncSoon, solo = '', print = null,
  now = Date.now, log = () => {},
} = {}) {
  const db = openDb(dataDir ? databaseIn(dataDir) : ':memory:');
  // Backups pass through a file next to the data, because /tmp may be small
  const tempDir = dataDir ? path.join(dataDir, 'tmp') : os.tmpdir();
  if (dataDir) { fs.rmSync(tempDir, { recursive: true, force: true }); fs.mkdirSync(tempDir); }
  const clock = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false });
  const dayOf = (ms) => clock.format(ms).slice(0, 10);

  const hub = createHub();
  const auth = createAuth({ db, now, secureCookies: cookieSecure, solo });
  /** After logins have ended: closes the live connections that belonged to them. */
  const dropExpired = () => hub.kick((project, user, session) => !auth.alive(session), 'expired');
  const projects = createProjects({ db, hub, now, dayOf, onText: (project, scenes) => sync.nudge(project, scenes) });
  const key = loadKey(dataDir, secretKey), keys = solo ? createKeys({ dataDir, key }) : null;
  const google = createGoogle({ db, key, now, ...g, ...keys?.google() });
  const sync = createSync({ db, google, projects, hub, now, dayOf, log, ...(syncSoon === undefined ? {} : { soon: syncSoon }) });
  const ai = createAi({ now, ...a, ...keys?.ai() });
  /** Puts access keys from the settings page to use without a restart. */
  const useKeys = () => { google.close(); Object.assign(google, createGoogle({ db, key, now, ...g, ...keys.google() })); Object.assign(ai, createAi({ now, ...a, ...keys.ai() })); };
  const parts = { db, hub, auth, dropExpired, projects, google, sync, ai, keys, useKeys, print, tempDir, version: VERSION, today: () => dayOf(now()) };

  const app = express();
  app.disable('x-powered-by');
  app.set('query parser', 'simple');
  app.set('trust proxy', proxies(trustProxy));
  app.use(headers);
  app.get('/healthz', (req, res) => { db.prepare('SELECT 1').get(); res.json({ ok: true, version: VERSION }); });

  const api = express.Router();
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, sameSiteOnly, auth.attach);
  if (solo) api.use(aloneHere);
  api.use('/projects', projectRoutes(parts));
  api.use('/admin', adminRoutes(parts));
  api.use(accountRoutes(parts));
  api.use((req, res, next) => next(new HttpError(404, 'Diese Adresse gibt es nicht.')));
  app.use('/api', api);

  app.use(express.static(path.join(ROOT, 'public'), {
    setHeaders: (res, file) => res.set('Cache-Control', file.endsWith('.woff2') ? 'public, max-age=31536000, immutable' : 'no-cache'),
  }));
  app.use((req, res) => { res.status(404).type('text').send('Nicht gefunden'); });

  app.use((err, req, res, next) => {
    if (res.headersSent) { next(err); return; }
    const known = err instanceof HttpError;
    const status = known ? err.status : err.type === 'entity.too.large' ? 413 : err.type === 'entity.parse.failed' ? 400 : err.status === 400 ? 400 : 500;
    if (status >= 500 && !known) log(err);
    const message = known ? err.message : status === 413 ? 'Das ist zu viel auf einmal.' : status === 400 ? 'Die Anfrage ist nicht lesbar.' : 'Dabei ist etwas schiefgegangen. Die Einzelheiten stehen im Protokoll.';
    // Messages are written in German; the page says which language it speaks
    res.status(status).json({ error: req.acceptsLanguages('de', 'en') === 'en' ? translate(en, message) : message, code: known ? err.code : '' });
  });

  /* ---- background work ---- */

  const timers = [];
  const every = (ms, fn) => { const t = setInterval(() => { Promise.resolve().then(fn).catch(log); }, ms); t.unref(); timers.push(t); };
  if (syncMinutes > 0) every(syncMinutes * 60000, () => (google.configured ? sync.round() : null));
  if (dataDir) {
    const backup = async () => { const [day, hour] = clock.format(now()).split(' '); if (await nightly(db, path.join(dataDir, 'backups'), { keep: backupKeep, day, hour: Number(hour) })) projects.sweepImages(); };
    every(15 * 60000, backup);
    // And once soon after the start, for programs that never run through the night
    const first = setTimeout(() => { backup().catch(log); }, 60000);
    first.unref();
    timers.push(first);
  }

  function close() { for (const t of timers) clearInterval(t); sync.close(); google.close(); hub.close(); db.close(); }
  return { app, close, parts };
}
