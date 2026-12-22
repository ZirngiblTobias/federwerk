// Looking after the server: people, backup and restore.

import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { bad, HttpError, missing } from '../errors.js';
import { restoreBackup, writeBackup } from '../backup.js';

const MAX_BACKUP = 4 * 1024 ** 3;

export function adminRoutes({ auth, db, projects, hub, today, tempDir }) {
  const r = express.Router();
  const json = express.json({ limit: '10kb' });
  r.use(auth.required, auth.adminOnly);

  const temp = () => path.join(tempDir, `federwerk-${crypto.randomUUID()}.db`);
  const drop = (file) => { for (const end of ['', '-wal', '-shm', '-journal']) fs.rmSync(file + end, { force: true }); };
  const person = (id) => { const u = auth.users().find((x) => x.id === id); if (!u) throw missing('Diese Person gibt es nicht.'); return u; };
  const lastAdmin = (u) => { if (u.admin && auth.users().filter((x) => x.admin).length < 2) throw bad('Mindestens eine Person muss den Server verwalten.'); };

  r.get('/users', (req, res) => res.json({ users: auth.users() }));
  r.post('/invites', (req, res) => res.status(201).json(auth.invite({ by: req.user.name })));
  r.post('/users/:id/reset', (req, res) => { const u = person(req.params.id); res.status(201).json(auth.invite({ kind: 'reset', user: u.id, by: req.user.name })); });
  r.put('/users/:id', json, (req, res) => {
    const u = person(req.params.id), admin = req.body?.admin === true;
    if (!admin) lastAdmin(u);
    db.prepare('UPDATE users SET admin = ? WHERE id = ?').run(admin ? 1 : 0, u.id);
    res.json({ users: auth.users() });
  });
  r.delete('/users/:id', (req, res) => {
    const u = person(req.params.id);
    lastAdmin(u);
    const own = projects.list(u.id).filter((p) => p.role === 'owner' && projects.members(p.id).filter((m) => m.role === 'owner').length < 2);
    const shared = own.filter((p) => p.people > 1);
    if (shared.length) throw bad(`${u.name} gehört noch „${shared[0].title}“, an dem auch andere arbeiten. Dort muss zuerst jemand anderem das Projekt gehören.`, 'owner');
    for (const p of own) projects.remove(p.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(u.id);
    hub.kick((p, x) => x.id === u.id);
    res.json({ users: auth.users() });
  });

  r.get('/backup', async (req, res) => {
    const file = temp();
    try {
      await writeBackup(db, file);
      await new Promise((resolve, reject) => res.download(file, `federwerk-backup-${today()}.db`, (err) => (err && !res.headersSent ? reject(err) : resolve())));
    } finally { drop(file); }
  });

  r.post('/restore', async (req, res) => {
    const file = temp();
    let size = 0;
    const limit = new Transform({ transform(chunk, enc, done) { size += chunk.length; done(size > MAX_BACKUP ? new HttpError(413, 'Die Datei ist zu groß.') : null, chunk); } });
    try {
      await pipeline(req, limit, fs.createWriteStream(file, { mode: 0o600 }));
      restoreBackup(db, file);
    } finally { drop(file); }
    projects.forget();
    hub.kick(() => true);
    res.json({ stillThere: !!auth.user(req.user.id) });
  });

  return r;
}
