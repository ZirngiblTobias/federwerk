// Where the scripts in this folder find the database.

import fs from 'node:fs';
import path from 'node:path';
import { databaseIn } from '../src/db.js';

process.umask(0o077); // backups are private to this account
try { process.loadEnvFile(); } catch { /* no .env file: use the environment as it is */ }

export const dataDir = path.resolve(process.env.DATA_DIR || './data');
export const database = databaseIn(dataDir);

/** Ends the script with a message if Federwerk has not been started here yet. */
export function needDatabase() {
  if (fs.existsSync(database)) return;
  console.error(`No database found at ${database}. Set DATA_DIR if your data is somewhere else.`);
  process.exit(1);
}
