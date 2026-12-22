// Makes a link for a new password, for people who can no longer log in.
// Usage: npm run reset-password -- <login name> [address of the app]

import { createAuth } from '../src/auth.js';
import { openDb } from '../src/db.js';
import { database, needDatabase } from './data.js';

const [login, address = 'http://localhost:3000'] = process.argv.slice(2);
needDatabase();
const db = openDb(database);
try {
  const auth = createAuth({ db, now: Date.now });
  const user = auth.users().find((u) => u.login.toLowerCase() === login?.toLowerCase());
  if (!user) {
    console.error(login ? `Nobody here logs in as "${login}".` : 'Usage: npm run reset-password -- <login name> [address of the app]');
    console.error(`Login names: ${auth.users().map((u) => u.login).join(', ') || 'none yet'}`);
    process.exitCode = 1;
  } else {
    const { token } = auth.invite({ kind: 'reset', user: user.id, by: 'Server' });
    console.log(`Link for ${user.name}, valid for 7 days, works once:\n${address.replace(/\/+$/, '')}/#einladung-${token}`);
  }
} finally { db.close(); }
