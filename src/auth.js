// Accounts, logins and invitation links.

import { bad, field, HttpError, missing } from './errors.js';
import { hashPassword, id, sha256, token, verifyPassword, wasteTime } from './crypto-utils.js';
import { knows } from './solo.js';

const DAY = 86400000;
const SESSION = 30 * DAY, INVITE = 7 * DAY;
const COOKIE = 'federwerk_session'; // geflecht_session until version 1.1
const TRIES = 8, PAUSE = 15 * 60000;
const COLORS = ['#D6273C', '#2B66C4', '#0F8B8D', '#B0418C', '#B9770E', '#6B4BB8', '#4F7C46', '#8A4B32'];
export const PASSWORD = { min: 8, max: 200 };

const pub = (u) => u && { id: u.id, login: u.login, name: u.name, color: u.color, admin: !!u.admin, prefs: JSON.parse(u.prefs) };

/** solo is the secret of the program's window; without it people log in. */
export function createAuth({ db, now, secureCookies = false, solo = '' }) {
  const q = {
    count: db.prepare('SELECT COUNT(*) FROM users').pluck(),
    byId: db.prepare('SELECT * FROM users WHERE id = ?'),
    byLogin: db.prepare('SELECT * FROM users WHERE login = ?'),
    all: db.prepare(`SELECT u.id, u.login, u.name, u.color, u.admin, u.created_at, u.seen_at, (SELECT COUNT(*) FROM members m WHERE m.user_id = u.id) AS projects,
      (SELECT COUNT(*) FROM members m WHERE m.user_id = u.id AND m.role = 'owner') AS owns FROM users u ORDER BY u.created_at`),
    add: db.prepare('INSERT INTO users (id, login, name, password, admin, color, prefs, created_at) VALUES (@id, @login, @name, @password, @admin, @color, @prefs, @at)'),
    session: db.prepare('SELECT s.token, s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?'),
    addSession: db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'),
    invite: db.prepare('SELECT i.*, p.title FROM invites i LEFT JOIN projects p ON p.id = i.project_id WHERE i.token = ? AND i.expires_at > ?'),
  };
  const iso = () => new Date(now()).toISOString();

  /* ------------------------------------------------------------- sessions */

  const cookieOf = (req) => /(?:^|;\s*)(?:federwerk|geflecht)_session=([\w-]{20,})/.exec(req.headers.cookie || '')?.[1] || '';
  const setCookie = (res, value, age) => res.append('Set-Cookie', `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.round(age / 1000)}${secureCookies ? '; Secure' : ''}`);

  /** The one person the program is for. Never has a password, so nobody can log in as them. */
  function owner() {
    const first = () => db.prepare('SELECT * FROM users WHERE admin = 1 ORDER BY created_at, id LIMIT 1').get();
    if (!first()) q.add.run({ id: id('u'), login: 'ich', name: 'Du', password: 'none', admin: 1, color: COLORS[0], prefs: '{}', at: iso() });
    return first();
  }

  /** Middleware: finds out who is asking. Active people stay logged in. */
  function attach(req, res, next) {
    if (solo) { if (knows(solo, req)) { req.user = pub(owner()); req.session = solo; } next(); return; }
    const raw = cookieOf(req);
    const row = raw && q.session.get(sha256(raw), now());
    if (row) {
      req.user = pub(row);
      req.session = row.token;
      if (row.expires_at - now() < SESSION - DAY) {
        db.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?').run(now() + SESSION, row.token);
        db.prepare('UPDATE users SET seen_at = ? WHERE id = ?').run(iso(), row.id);
        setCookie(res, raw, SESSION);
      }
    }
    next();
  }
  const required = (req, res, next) => next(req.user ? undefined : new HttpError(401, 'Bitte melde dich an.', 'login'));
  const adminOnly = (req, res, next) => next(req.user?.admin ? undefined : new HttpError(403, 'Das darf nur die Verwaltung des Servers.'));

  function open(res, userId) {
    const t = token();
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now());
    q.addSession.run(sha256(t), userId, now() + SESSION);
    db.prepare('UPDATE users SET seen_at = ? WHERE id = ?').run(iso(), userId);
    setCookie(res, t, SESSION);
    return pub(q.byId.get(userId));
  }
  function close(req, res) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(sha256(cookieOf(req)));
    setCookie(res, '', 0);
  }
  /** Is this login still valid? Live connections outlast the request that opened them. */
  const alive = (session) => (solo ? session === solo : !!q.session.get(session, now()));
  const closeAll = (userId, keep = '') => db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(userId, keep && sha256(keep));

  /* ---------------------------------------------------------------- login */

  const tries = new Map();
  function brake(key) {
    const t = tries.get(key);
    if (t?.until > now()) throw new HttpError(429, `Zu viele Versuche. Bitte warte ${Math.ceil((t.until - now()) / 60000)} Minuten.`, 'wait');
  }
  function failed(key) {
    if (tries.size > 5000) tries.clear();
    const t = tries.get(key) || { n: 0, until: 0 };
    t.n++;
    if (t.n >= TRIES) { t.n = 0; t.until = now() + PAUSE; }
    tries.set(key, t);
  }

  async function login(req, res) {
    const name = String(req.body?.login || '').trim(), password = String(req.body?.password || '').slice(0, PASSWORD.max);
    const key = `${name.toLowerCase()}|${req.ip}`;
    brake(key);
    const user = q.byLogin.get(name);
    if (!(user ? await verifyPassword(password, user.password) : await wasteTime(password))) {
      failed(key);
      throw new HttpError(401, 'Name oder Passwort stimmt nicht.', 'wrong');
    }
    tries.delete(key);
    return open(res, user.id);
  }

  /* ------------------------------------------------------------- accounts */

  async function create(body, { admin = false } = {}) {
    const name = field(body, 'name', 'Dein Name', { max: 60 });
    const login = field(body, 'login', 'Der Anmeldename', { min: 2, max: 60 });
    if (!/^[\p{L}\p{N}._@+-]+$/u.test(login)) throw bad('Der Anmeldename darf nur Buchstaben, Ziffern und . _ - @ + enthalten.');
    const password = field(body, 'password', 'Das Passwort', PASSWORD);
    const hash = await hashPassword(password);
    // Checked after hashing, which takes a moment, so two quick requests cannot both win
    if (admin && q.count.get()) throw new HttpError(409, 'Federwerk ist schon eingerichtet. Bitte melde dich an.', 'setup');
    if (q.byLogin.get(login)) throw new HttpError(409, 'Diesen Anmeldenamen gibt es schon.', 'taken');
    const user = { id: id('u'), login, name, password: hash, admin: admin ? 1 : 0, color: COLORS[q.count.get() % COLORS.length], prefs: '{}', at: iso() };
    q.add.run(user);
    return user;
  }

  async function changePassword(user, body, keep) {
    const next = field(body, 'password', 'Das neue Passwort', PASSWORD);
    if (!(await verifyPassword(String(body?.old || ''), q.byId.get(user.id).password))) throw new HttpError(403, 'Das bisherige Passwort stimmt nicht.', 'wrong');
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(await hashPassword(next), user.id);
    closeAll(user.id, keep);
  }

  const PREFS = {
    mode: (v) => ['simple', 'expert'].includes(v), theme: (v) => ['', 'light', 'dark'].includes(v), size: (v) => ['', 'large'].includes(v), lang: (v) => ['', 'de', 'en'].includes(v),
    ai: (v) => typeof v === 'boolean', welcomed: (v) => typeof v === 'boolean',
    seen: (v) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length < 60 && Object.entries(v).every(([k, x]) => /^[a-z-]{1,30}$/.test(k) && x === 1),
  };
  function savePrefs(user, body) {
    const prefs = { ...user.prefs };
    for (const [k, ok] of Object.entries(PREFS)) if (body?.[k] !== undefined && ok(body[k])) prefs[k] = body[k];
    db.prepare('UPDATE users SET prefs = ? WHERE id = ?').run(JSON.stringify(prefs), user.id);
    return prefs;
  }

  /* -------------------------------------------------------------- invites */

  /** kind: join (new or existing person) or reset (new password for user). */
  function invite({ kind = 'join', project = null, role = null, user = null, by }) {
    const t = token(24);
    db.prepare('DELETE FROM invites WHERE expires_at <= ?').run(now());
    db.prepare('INSERT INTO invites (token, kind, project_id, role, user_id, made_by, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(sha256(t), kind, project, role, user, by, now() + INVITE);
    return { token: t, expires: new Date(now() + INVITE).toISOString() };
  }
  function findInvite(t) {
    const row = q.invite.get(sha256(String(t)), now());
    if (!row) throw missing('Dieser Link ist abgelaufen oder wurde schon benutzt. Lass dir einen neuen schicken.');
    return row;
  }
  const useInvite = (row) => { if (!db.prepare('DELETE FROM invites WHERE token = ?').run(row.token).changes) throw missing('Dieser Link wurde schon benutzt.'); };

  async function reset(row, body) {
    const hash = await hashPassword(field(body, 'password', 'Das neue Passwort', PASSWORD));
    useInvite(row);
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, row.user_id);
    closeAll(row.user_id);
    return row.user_id;
  }

  return {
    attach, required, adminOnly, open, close, closeAll, alive, login, create, changePassword, savePrefs, invite, findInvite, useInvite, reset, cookieOf,
    empty: () => !q.count.get(), user: (userId) => pub(q.byId.get(userId)), users: () => q.all.all().map((u) => ({ ...u, admin: !!u.admin })),
  };
}
