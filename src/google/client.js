// Talks to Google: sign-in with a code (device flow) and the Docs API.
// The device flow needs no public address, so it works on a home server.
// Access is limited to documents Federwerk creates (scope drive.file).

import { decrypt, encrypt } from '../crypto-utils.js';
import { HttpError } from '../errors.js';

const SCOPE = 'openid email https://www.googleapis.com/auth/drive.file';
const URLS = { device: 'https://oauth2.googleapis.com/device/code', token: 'https://oauth2.googleapis.com/token', revoke: 'https://oauth2.googleapis.com/revoke', docs: 'https://docs.googleapis.com/v1/documents' };

export class GoogleError extends Error {
  constructor(status, reason, message) { super(message); this.status = status; this.reason = reason; }
}

const EXPIRED = 'Die Anmeldung bei Google ist abgelaufen. Verbinde dein Konto neu.';

export function createGoogle({ db, key, clientId, clientSecret, urls = {}, now, request = fetch }) {
  const at = { ...URLS, ...urls };
  const configured = !!(clientId && clientSecret);
  const pending = new Map(); // user id -> sign-in in progress
  const access = new Map(); // user id -> short-lived access token
  const row = (user) => db.prepare('SELECT * FROM google_accounts WHERE user_id = ?').get(user);

  async function post(url, form) {
    let res;
    try { res = await request(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form), signal: AbortSignal.timeout(20000) }); } catch { throw new GoogleError(0, 'offline', 'Google ist gerade nicht erreichbar.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new GoogleError(res.status, data.error || 'unknown', data.error_description || `HTTP ${res.status}`);
    return data;
  }

  /* -------------------------------------------------------------- sign-in */

  async function connect(user) {
    if (!configured) throw new HttpError(409, 'Google ist hier noch nicht eingerichtet.', 'config');
    stop(user);
    let d;
    try { d = await post(at.device, { client_id: clientId, scope: SCOPE }); } catch (err) {
      throw new HttpError(502, err.reason === 'invalid_client' || err.status === 401 ? 'Google kennt die hinterlegten Zugangsdaten nicht. Prüfe Client-ID und Client-Typ.' : 'Google ist gerade nicht erreichbar. Versuch es gleich noch einmal.', 'google');
    }
    const p = { code: d.user_code, url: d.verification_url || d.verification_uri, device: d.device_code, wait: (d.interval || 5) * 1000, until: now() + d.expires_in * 1000, error: '' };
    pending.set(user, p);
    schedule(user, p);
    return status(user);
  }
  function schedule(user, p) { p.timer = setTimeout(() => poll(user, p), p.wait); p.timer.unref?.(); }
  function stop(user) { clearTimeout(pending.get(user)?.timer); pending.delete(user); }

  async function poll(user, p) {
    if (pending.get(user) !== p) return;
    if (now() > p.until) { p.error = 'Der Code ist abgelaufen. Fordere einen neuen an.'; return; }
    try {
      const t = await post(at.token, { client_id: clientId, client_secret: clientSecret, device_code: p.device, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' });
      if (pending.get(user) !== p) return;
      if (!String(t.scope || SCOPE).includes('drive.file')) { p.error = 'Bitte erlaube Federwerk im Google-Fenster den Zugriff auf seine eigenen Dateien.'; return; }
      db.prepare(`INSERT INTO google_accounts (user_id, email, refresh, error) VALUES (@user, @email, @refresh, '') ON CONFLICT (user_id) DO UPDATE SET email = @email, refresh = @refresh, error = ''`).run({ user, email: emailOf(t.id_token), refresh: encrypt(key, t.refresh_token) });
      access.set(user, { token: t.access_token, until: now() + (t.expires_in - 60) * 1000 });
      pending.delete(user);
    } catch (err) {
      if (['authorization_pending', 'slow_down', 'offline'].includes(err.reason)) { if (err.reason === 'slow_down') p.wait += 5000; schedule(user, p); return; }
      p.error = { access_denied: 'Die Anmeldung wurde im Google-Fenster abgelehnt.', admin_policy_enforced: 'Die Verwaltung deines Google-Kontos erlaubt diesen Zugriff nicht.', org_internal: 'Dieses Google-Projekt ist nur für die eigene Organisation freigegeben.' }[err.reason] || 'Die Anmeldung hat nicht geklappt. Fordere einen neuen Code an.';
    }
  }
  /** The token comes straight from Google, so reading it is enough. */
  const emailOf = (jwt) => { try { return String(JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url')).email || ''); } catch { return ''; } };

  function status(user) {
    const r = row(user), p = pending.get(user);
    return { configured, connected: !!r && !r.error, email: r?.email || '', error: r?.error || '', pending: p ? { code: p.code, url: p.url, error: p.error, until: new Date(p.until).toISOString() } : null };
  }

  async function disconnect(user) {
    const r = row(user), refresh = r && decrypt(key, r.refresh);
    stop(user);
    access.delete(user);
    db.prepare('DELETE FROM google_accounts WHERE user_id = ?').run(user);
    if (refresh) await post(at.revoke, { token: refresh }).catch(() => { /* gone here either way */ });
  }

  /* ------------------------------------------------------------- requests */

  const fail = (user, error) => { access.delete(user); db.prepare('UPDATE google_accounts SET error = ? WHERE user_id = ?').run(error, user); };

  async function tokenFor(user) {
    const a = access.get(user);
    if (a && a.until > now()) return a.token;
    const r = row(user);
    if (!r) throw new GoogleError(401, 'account', 'Das Google-Konto ist nicht mehr verbunden.');
    if (r.error) throw new GoogleError(401, 'account', r.error);
    const refresh = decrypt(key, r.refresh);
    if (!refresh) { fail(user, EXPIRED); throw new GoogleError(401, 'account', EXPIRED); }
    try {
      const t = await post(at.token, { client_id: clientId, client_secret: clientSecret, refresh_token: refresh, grant_type: 'refresh_token' });
      access.set(user, { token: t.access_token, until: now() + (t.expires_in - 60) * 1000 });
      return t.access_token;
    } catch (err) {
      if (err.reason !== 'invalid_grant') throw err;
      fail(user, EXPIRED);
      throw new GoogleError(401, 'account', EXPIRED);
    }
  }

  async function call(user, url, { method = 'GET', body } = {}, again = true) {
    const token = await tokenFor(user);
    let res;
    try {
      res = await request(url, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60000) });
    } catch { throw new GoogleError(0, 'offline', 'Google ist gerade nicht erreichbar.'); }
    if (res.status === 401 && again) { access.delete(user); return call(user, url, { method, body }, false); }
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;
    const reason = data.error?.details?.find((d) => d.reason)?.reason || data.error?.status || '';
    throw new GoogleError(res.status, reason, message(res.status, reason, data.error?.message));
  }
  const message = (status, reason, text = '') => (reason === 'SERVICE_DISABLED' || /has not been used|is disabled/i.test(text) ? 'In deinem Google-Projekt ist die Google Docs API nicht eingeschaltet.'
    : status === 404 ? 'Das Dokument ist nicht mehr da. Vielleicht liegt es im Papierkorb.' : status === 403 ? 'Google erlaubt den Zugriff auf dieses Dokument nicht.'
      : status === 429 ? 'Google bittet um eine kurze Pause. Der nächste Versuch folgt von allein.' : status >= 500 ? 'Google hat gerade eine Störung. Der nächste Versuch folgt von allein.' : `Google meldet: ${text || status}`);

  return {
    configured, connect, disconnect, status, stop,
    create: (user, title) => call(user, at.docs, { method: 'POST', body: { title } }),
    read: (user, doc) => call(user, `${at.docs}/${encodeURIComponent(doc)}?includeTabsContent=true`),
    /** Only the revision, to find out cheaply whether anything changed. */
    revision: async (user, doc) => (await call(user, `${at.docs}/${encodeURIComponent(doc)}?fields=revisionId`)).revisionId || '',
    write: (user, doc, requests, revision) => call(user, `${at.docs}/${encodeURIComponent(doc)}:batchUpdate`, { method: 'POST', body: { requests, ...(revision ? { writeControl: { targetRevisionId: revision } } : {}) } }),
    close: () => { for (const u of [...pending.keys()]) stop(u); },
  };
}
