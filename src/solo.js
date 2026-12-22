// The program for one person: nobody logs in, because the only window that may
// talk to the server knows a secret that changes with every start. Access keys
// for Google and AI are entered in the settings instead of a .env file and are
// stored encrypted next to the database.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { decrypt, encrypt } from './crypto-utils.js';
import { bad, HttpError } from './errors.js';

export const COOKIE = 'federwerk_solo';

/** Does the request carry the secret of the program's own window? */
export function knows(secret, req) {
  const got = Buffer.from(new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`).exec(req.headers.cookie || '')?.[1] || ''), want = Buffer.from(secret);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

/** Everything that needs more than one person or a password does not exist here. */
const TEAM = /^\/(setup|login|logout|invites|me\/(password|logout-others)|admin\/(users|invites)|projects\/[^/]+\/(invites|members\/.))/;
export const aloneHere = (req, res, next) => next(TEAM.test(req.path) ? new HttpError(404, 'Das gibt es nur in der Server-Version.') : undefined);

const text = (v, max = 400) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function createKeys({ dataDir, key }) {
  const file = dataDir && path.join(dataDir, 'keys.enc');
  let now = { google: {}, ai: {} };
  try { now = { ...now, ...JSON.parse(decrypt(key, fs.readFileSync(file, 'utf8').trim())) }; } catch { /* nothing entered yet */ }
  const save = () => { if (file) fs.writeFileSync(file, encrypt(key, JSON.stringify(now)) + '\n', { mode: 0o600 }); };

  return {
    google: () => ({ clientId: now.google.id || '', clientSecret: now.google.secret || '' }),
    ai: () => ({ provider: now.ai.provider || '', key: now.ai.key || '', model: now.ai.model || '', base: now.ai.base || '' }),
    /** What the settings page may see: never a secret, only whether there is one. */
    view: () => ({ google: { id: now.google.id || '', secret: !!now.google.secret }, ai: { provider: now.ai.provider || '', key: !!now.ai.key, model: now.ai.model || '', base: now.ai.base || '' } }),

    /** Returns true if this is another Google client than before. */
    setGoogle(body) {
      const id = text(body?.id), secret = text(body?.secret);
      if (id && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) throw bad('Eine Client-ID endet auf „.apps.googleusercontent.com“. Kopiere sie noch einmal aus der Google-Konsole.');
      const other = id !== (now.google.id || '');
      if (id && !secret && (other || !now.google.secret)) throw bad('Es fehlt noch der Clientschlüssel.');
      now = { ...now, google: id ? { id, secret: secret || now.google.secret } : {} };
      save();
      return other;
    },
    setAi(body) {
      const provider = text(body?.provider), base = text(body?.base), model = text(body?.model), secret = text(body?.key);
      if (!['', 'anthropic', 'openai'].includes(provider)) throw bad('Diesen Anbieter kennt Federwerk nicht.');
      if (base) { let url = null; try { url = new URL(base); } catch { /* handled below */ } if (!/^https?:$/.test(url?.protocol)) throw bad('Die Adresse muss mit http:// oder https:// beginnen.'); }
      if (provider === 'openai' && !model) throw bad('Trage noch ein, welches Modell du benutzen willst.');
      const kept = secret || (provider === now.ai.provider ? now.ai.key : '') || '';
      if (provider === 'anthropic' && !kept) throw bad('Es fehlt noch der Schlüssel von Anthropic.');
      now = { ...now, ai: provider ? { provider, key: kept, model, base } : {} };
      save();
    },
  };
}
