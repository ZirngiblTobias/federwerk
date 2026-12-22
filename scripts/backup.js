// Writes a backup, also while the app is running.
// Usage: npm run backup [-- target.db]

import fs from 'node:fs';
import path from 'node:path';
import { writeBackup } from '../src/backup.js';
import { openDb } from '../src/db.js';
import { database, dataDir, needDatabase } from './data.js';

needDatabase();
const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
const target = path.resolve(process.argv[2] || path.join(dataDir, 'backups', `manual-${stamp}.db`));
if (fs.existsSync(target)) { console.error(`${target} already exists.`); process.exit(1); }

fs.mkdirSync(path.dirname(target), { recursive: true });
const db = openDb(database);
try { await writeBackup(db, target); } finally { db.close(); }
console.log(`Backup written to ${target} (${(fs.statSync(target).size / 1024 / 1024).toFixed(1)} MB)`);
