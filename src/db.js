// SQLite database: opening, schema and migrations. Everything Federwerk knows is
// in this one file.

import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

// Each entry upgrades the database by one version. Never edit an old entry.
export const MIGRATIONS = [
  `CREATE TABLE users (
     id TEXT PRIMARY KEY, login TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, password TEXT NOT NULL,
     admin INTEGER NOT NULL DEFAULT 0, color TEXT NOT NULL, prefs TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL, seen_at TEXT);
   CREATE TABLE sessions (
     token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL) WITHOUT ROWID;
   CREATE TABLE projects (
     id TEXT PRIMARY KEY, title TEXT NOT NULL, doc TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE members (
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     role TEXT NOT NULL, PRIMARY KEY (project_id, user_id)) WITHOUT ROWID;
   CREATE INDEX members_user ON members(user_id);
   CREATE TABLE invites (
     token TEXT PRIMARY KEY, kind TEXT NOT NULL, project_id TEXT REFERENCES projects(id) ON DELETE CASCADE, role TEXT,
     user_id TEXT REFERENCES users(id) ON DELETE CASCADE, made_by TEXT, expires_at INTEGER NOT NULL) WITHOUT ROWID;
   CREATE TABLE changes (
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, rev INTEGER NOT NULL, user_id TEXT, who TEXT NOT NULL,
     client TEXT, label TEXT NOT NULL, at TEXT NOT NULL, ops TEXT NOT NULL, PRIMARY KEY (project_id, rev)) WITHOUT ROWID;
   CREATE TABLE versions (
     id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, at TEXT NOT NULL, name TEXT NOT NULL,
     auto INTEGER NOT NULL, who TEXT NOT NULL, doc BLOB NOT NULL);
   CREATE INDEX versions_project ON versions(project_id, at);
   CREATE TABLE images (
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, id TEXT NOT NULL, type TEXT NOT NULL, bytes BLOB NOT NULL, PRIMARY KEY (project_id, id));
   CREATE TABLE texts (
     id INTEGER PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, scene TEXT NOT NULL, at TEXT NOT NULL,
     words INTEGER NOT NULL, text TEXT NOT NULL);
   CREATE INDEX texts_scene ON texts(project_id, scene, at);
   CREATE TABLE google_accounts (
     user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, email TEXT NOT NULL, refresh TEXT NOT NULL, error TEXT NOT NULL DEFAULT '');
   CREATE TABLE google_docs (
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, book TEXT NOT NULL, doc_id TEXT NOT NULL, user_id TEXT NOT NULL,
     state TEXT NOT NULL DEFAULT '{}', stamp TEXT NOT NULL DEFAULT '', synced_at TEXT, error TEXT NOT NULL DEFAULT '', PRIMARY KEY (project_id, book)) WITHOUT ROWID;`,
  // 1.2: texts live in their own table, so that typing does not rewrite the whole
  // project. base is the text a Google document and Federwerk last agreed on.
  `CREATE TABLE prose (
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, scene TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL, base TEXT,
     PRIMARY KEY (project_id, scene));
   INSERT INTO prose (project_id, scene, text, at, base)
     SELECT p.id, t.key, t.value, p.updated_at, CASE WHEN EXISTS (SELECT 1 FROM google_docs g WHERE g.project_id = p.id) THEN t.value END
     FROM projects p, json_each(p.doc, '$.texts') t WHERE t.type = 'text' AND t.value <> '';
   UPDATE projects SET doc = json_remove(doc, '$.texts');`,
];

export const SCHEMA = MIGRATIONS.length;
/** All tables in an order that satisfies the foreign keys. */
export const TABLES = ['users', 'projects', 'members', 'changes', 'versions', 'images', 'texts', 'google_docs', 'prose'];

const APP_ID = 0x6e6c6574; // marks the file as a Federwerk database

const NAME = 'federwerk.db', OLD_NAME = 'geflecht.db'; // the name until version 1.1
/** Path of the database in the data folder. Takes over a file that still has the old name. */
export function databaseIn(dir) {
  const file = path.join(dir, NAME), old = path.join(dir, OLD_NAME);
  // The database itself comes last: if this is cut short, the next start finishes it
  if (!fs.existsSync(file) && fs.existsSync(old)) for (const end of ['-wal', '-shm', '']) if (fs.existsSync(old + end)) fs.renameSync(old + end, file + end);
  return file;
}

/** Opens the database and brings it up to date. file may be ':memory:'. */
export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('secure_delete = ON'); // deleted logins and keys leave no trace in the file
  const from = db.pragma('user_version', { simple: true });
  if (from > SCHEMA) { db.close(); throw Object.assign(new Error(`The database is from a newer version of Federwerk (${from} > ${SCHEMA}). Please update the app.`), { code: 'NEWER_DATA' }); }
  for (let v = from; v < SCHEMA; v++) db.transaction(() => { db.exec(MIGRATIONS[v]); db.pragma(`user_version = ${v + 1}`); })();
  db.pragma(`application_id = ${APP_ID}`);
  return db;
}

/** Is this file a Federwerk database that this version can read? */
export function inspect(file) {
  let db;
  try {
    db = new Database(file, { readonly: true, fileMustExist: true });
    if (db.pragma('application_id', { simple: true }) !== APP_ID) return 'foreign';
    if (db.pragma('user_version', { simple: true }) > SCHEMA) return 'newer';
    return db.pragma('quick_check', { simple: true }) === 'ok' ? 'ok' : 'broken';
  } catch { return 'foreign'; } finally { db?.close(); }
}
