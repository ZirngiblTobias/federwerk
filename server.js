// Starts Federwerk. Settings come from the environment or a .env file.

import { createApp, VERSION } from './src/create-app.js';

process.umask(0o077); // files written here are private to this account
try { process.loadEnvFile(); } catch { /* no .env file: use the environment as it is */ }
const env = (key, fallback = '') => (process.env[key] ?? '').trim() || fallback;
const yes = (key) => /^(1|true|yes|ja)$/i.test(env(key));

const { app, close } = createApp({
  dataDir: env('DATA_DIR', './data'),
  timezone: env('APP_TIMEZONE', 'Europe/Berlin'),
  cookieSecure: yes('COOKIE_SECURE'),
  trustProxy: env('TRUST_PROXY'),
  secretKey: env('SECRET_KEY'),
  backupKeep: Number(env('BACKUP_KEEP', '7')),
  syncMinutes: Number(env('GOOGLE_SYNC_MINUTES', '5')),
  google: { clientId: env('GOOGLE_CLIENT_ID'), clientSecret: env('GOOGLE_CLIENT_SECRET') },
  ai: { provider: env('AI_PROVIDER').toLowerCase(), key: env('AI_API_KEY'), model: env('AI_MODEL'), base: env('AI_BASE_URL'), perHour: Number(env('AI_PER_HOUR', '60')) },
  log: (err) => console.error(new Date().toISOString(), err),
});

const port = Number(env('PORT', '3000')), host = env('HOST', '0.0.0.0');
const server = app.listen(port, host, (err) => {
  if (err) { console.error(`Could not listen on ${host}:${port}: ${err.message}`); process.exit(1); }
  console.log(`Federwerk ${VERSION} is ready on port ${port}`);
});

let stopping = false;
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    console.log('Shutting down');
    server.close(() => process.exit(0));
    close();
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
