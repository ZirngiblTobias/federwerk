// Backups: a copy of the database without logins and access keys.

import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { inspect, openDb, TABLES } from './db.js';
import { bad } from './errors.js';

/** Writes a backup to file. Safe while the app is running. */
export async function writeBackup(db, file) {
  await db.backup(file);
  const copy = new Database(file);
  try {
    copy.pragma('journal_mode = DELETE');
    copy.pragma('secure_delete = ON'); // overwrites what is deleted next
    copy.exec('DELETE FROM sessions; DELETE FROM invites; DELETE FROM google_accounts;');
  } finally { copy.close(); }
}

/** Replaces everything with the contents of a backup file. */
export function restoreBackup(db, file) {
  const state = inspect(file);
  if (state === 'newer') throw bad('Das Backup stammt aus einer neueren Version von Federwerk. Aktualisiere zuerst die App.', 'newer');
  if (state !== 'ok') throw bad('Diese Datei ist kein lesbares Federwerk-Backup.', 'format');
  openDb(file).close(); // brings an older backup up to date
  const keep = { sessions: db.prepare('SELECT * FROM sessions').all(), google: db.prepare('SELECT * FROM google_accounts').all() };
  db.pragma('foreign_keys = OFF');
  db.prepare('ATTACH DATABASE ? AS old').run(file);
  try {
    if (!db.prepare('SELECT COUNT(*) FROM old.users WHERE admin = 1').pluck().get()) throw bad('In diesem Backup gibt es kein Verwaltungskonto.', 'format');
    db.transaction(() => {
      for (const t of ['sessions', 'invites', 'google_accounts', ...[...TABLES].reverse()]) db.exec(`DELETE FROM main.${t}`);
      for (const t of TABLES) db.exec(`INSERT INTO main.${t} SELECT * FROM old.${t}`);
      // People who exist in the backup stay logged in and connected
      const known = new Set(db.prepare('SELECT id FROM users').pluck().all());
      for (const s of keep.sessions) if (known.has(s.user_id)) db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (@token, @user_id, @expires_at)').run(s);
      for (const g of keep.google) if (known.has(g.user_id)) db.prepare('INSERT INTO google_accounts (user_id, email, refresh, error) VALUES (@user_id, @email, @refresh, @error)').run(g);
    })();
  } finally { db.exec('DETACH DATABASE old'); db.pragma('foreign_keys = ON'); }
}

/** Keeps one backup per night in dir and removes old ones. */
export async function nightly(db, dir, { keep, day, hour }) {
  if (!keep || hour < 3) return false;
  const file = path.join(dir, `federwerk-${day}.db`);
  if (fs.existsSync(file)) return false;
  fs.mkdirSync(dir, { recursive: true });
  const part = file + '.part';
  fs.rmSync(part, { force: true });
  await writeBackup(db, part);
  fs.renameSync(part, file);
  // Until version 1.1 the files had another name
  const dated = fs.readdirSync(dir).map((f) => ({ f, day: /^(?:federwerk|geflecht)-(\d{4}-\d{2}-\d{2})\.db$/.exec(f)?.[1] })).filter((x) => x.day).sort((a, b) => (a.day < b.day ? -1 : 1));
  for (const { f } of dated.slice(0, -keep)) fs.unlinkSync(path.join(dir, f));
  return true;
}
