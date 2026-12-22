// Passwords, tokens and encryption. Only what Node ships with.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const COST = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password.normalize('NFC'), salt, 32, COST);
  return `scrypt$${COST.N}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [kind, n, salt, key] = String(stored || '').split('$');
  if (kind !== 'scrypt') return false;
  const want = Buffer.from(key, 'base64');
  const got = await scrypt(String(password).normalize('NFC'), Buffer.from(salt, 'base64'), want.length, { ...COST, N: Number(n) });
  return crypto.timingSafeEqual(got, want);
}

/** Verifies against nothing, so an unknown login takes as long as a wrong password. */
const DUMMY = await hashPassword('nobody');
export const wasteTime = (password) => verifyPassword(password, DUMMY).then(() => false);

export const token = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
export const id = (prefix = '') => prefix + crypto.randomBytes(9).toString('base64url').replace(/[-_]/g, 'x');
export const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/**
 * Loads the key that protects stored Google logins. It lives next to the
 * database and is created on first start, unless SECRET_KEY is set.
 */
export function loadKey(dataDir, fromEnv = '') {
  if (fromEnv) return crypto.createHash('sha256').update(fromEnv).digest();
  if (!dataDir) return crypto.randomBytes(32);
  const file = path.join(dataDir, 'secret.key');
  try {
    const key = Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'base64');
    if (key.length === 32) return key;
  } catch { /* first start */ }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(file, key.toString('base64') + '\n', { mode: 0o600 });
  return key;
}

export function encrypt(key, text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return ['v1', iv, c.getAuthTag(), body].map((x) => (Buffer.isBuffer(x) ? x.toString('base64') : x)).join('.');
}

/** Returns null if the key changed or the text was tampered with. */
export function decrypt(key, text) {
  try {
    const [, iv, tag, body] = String(text).split('.').map((x) => Buffer.from(x, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]).toString('utf8');
  } catch { return null; }
}
