// Projects: loading, changing together, history, snapshots and pictures.
// A project is one JSON document. Browsers send small operations; the server
// applies them in order, repairs what is not valid and tells everybody.

import zlib from 'node:zlib';
import { apply, checkOps, diff } from '../public/js/diff.js';
import { clean, cleanTouched, eachImage, formerIds, FORMAT, looksLikeProject } from '../public/js/model.js';
import { countWords } from '../public/js/lib.js';
import { bad, denied, HttpError, missing } from './errors.js';
import { id as newId, sha256 } from './crypto-utils.js';

const KEEP_CHANGES = 3000, KEEP_STEPS = 300, SAME_STEP = 10 * 60000, KEEP_TEXTS = 40, TEXT_EVERY = 20 * 60000, KEEP_AUTO = 30, KEEP_NAMED = 100, MAX_DOC = 40 * 1024 * 1024, CACHE = 40;
const IMAGE = /^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/;
export const ROLES = ['owner', 'editor', 'reader'];

export function createProjects({ db, hub, now, dayOf, onText = () => {} }) {
  const cache = new Map();
  const iso = () => new Date(now()).toISOString();
  const q = {
    get: db.prepare('SELECT * FROM projects WHERE id = ?'),
    save: db.prepare('UPDATE projects SET title = ?, doc = ?, rev = ?, updated_at = ? WHERE id = ?'),
    log: db.prepare('INSERT INTO changes (project_id, rev, user_id, who, client, label, at, ops) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    since: db.prepare('SELECT rev, user_id AS user, who, client, label, at, ops FROM changes WHERE project_id = ? AND rev > ? ORDER BY rev'),
    last: db.prepare('SELECT user_id AS user, client, label, at FROM changes WHERE project_id = ? AND rev = ?'),
    merge: db.prepare("UPDATE changes SET label = '' WHERE project_id = ? AND rev = ?"),
    trim: db.prepare("DELETE FROM changes WHERE project_id = @project AND (rev <= @rev - @keep OR (label = '' AND rev <= @rev - @steps))"),
    texts: db.prepare('SELECT scene, text FROM prose WHERE project_id = ?'),
    text: db.prepare('SELECT text, at FROM prose WHERE project_id = ? AND scene = ?'),
    setText: db.prepare('INSERT INTO prose (project_id, scene, text, at) VALUES (@project, @scene, @text, @at) ON CONFLICT (project_id, scene) DO UPDATE SET text = @text, at = @at'),
    lastText: db.prepare('SELECT at FROM texts WHERE project_id = ? AND scene = ? ORDER BY id DESC LIMIT 1').pluck(),
    role: db.prepare('SELECT role FROM members WHERE project_id = ? AND user_id = ?').pluck(),
    lastAuto: db.prepare('SELECT at FROM versions WHERE project_id = ? AND auto = 1 ORDER BY at DESC LIMIT 1').pluck(),
    addVersion: db.prepare('INSERT INTO versions (id, project_id, at, name, auto, who, doc) VALUES (?, ?, ?, ?, ?, ?, ?)'),
  };

  /* ------------------------------------------------------------- pictures */

  const imageUrl = (project, image) => `api/projects/${project}/images/${image}`;
  /** Moves pictures out of the document into their own table. One from another project is copied if this person may see it. */
  function storeImages(project, doc, user) {
    return eachImage(doc, (src) => {
      const m = IMAGE.exec(src);
      if (!m) return src.startsWith('api/projects/') && !src.startsWith(`api/projects/${project}/`) ? copyImage(project, src, user) : src;
      const bytes = Buffer.from(m[2], 'base64');
      if (bytes.length > 6 * 1024 * 1024 || !signature(bytes, m[1])) return '';
      const image = sha256(bytes);
      db.prepare('INSERT OR IGNORE INTO images (project_id, id, type, bytes) VALUES (?, ?, ?, ?)').run(project, image, m[1], bytes);
      return imageUrl(project, image);
    });
  }
  const copyImage = (project, src, user) => {
    const [, , from, , image] = src.split('/');
    const n = user && q.role.get(from, user.id) && db.prepare('INSERT OR IGNORE INTO images (project_id, id, type, bytes) SELECT ?, id, type, bytes FROM images WHERE project_id = ? AND id = ?').run(project, from, image).changes;
    return n || readImage(project, image) ? imageUrl(project, image) : '';
  };
  const readImage = (project, image) => db.prepare('SELECT type, bytes FROM images WHERE project_id = ? AND id = ?').get(project, image);
  /** Puts pictures back into a copy of the document, for files people save. */
  function withImages(project, doc) {
    return eachImage(structuredClone(doc), (src) => {
      const m = /^api\/projects\/[\w-]+\/images\/([0-9a-f]{64})$/.exec(src);
      if (!m) return src;
      const row = readImage(project, m[1]);
      return row ? `data:${row.type};base64,${row.bytes.toString('base64')}` : '';
    });
  }

  /* --------------------------------------------------------------- texts */

  /** Writes down the texts that changed and puts aside what was there before. */
  function saveTexts(project, before, after, at) {
    for (const scene of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const old = before[scene] || '', text = after[scene] || '';
      if (old === text) continue;
      if (old) keepText(project, scene, old, text);
      // An empty text stays on record, because the sync has to know that it was emptied
      if (text || old) q.setText.run({ project, scene, text, at });
    }
  }
  /** Earlier states of a text: one per twenty minutes of writing, and one before every big cut. */
  function keepText(project, scene, old, next) {
    const last = q.lastText.get(project, scene), words = countWords(old);
    if (last && now() - Date.parse(last) < TEXT_EVERY && words - countWords(next) < 80) return;
    putAside(project, scene, old, q.text.get(project, scene)?.at || iso());
  }
  function putAside(project, scene, text, at = iso()) {
    db.prepare('INSERT INTO texts (project_id, scene, at, words, text) VALUES (?, ?, ?, ?, ?)').run(project, scene, at, countWords(text), text);
    db.prepare('DELETE FROM texts WHERE project_id = @project AND scene = @scene AND id NOT IN (SELECT id FROM texts WHERE project_id = @project AND scene = @scene ORDER BY id DESC LIMIT @keep)').run({ project, scene, keep: KEEP_TEXTS });
  }
  /** The text as it is now (id 0), then the earlier ones. */
  function textsOf(project, scene) {
    const cur = q.text.get(project, scene);
    const old = db.prepare('SELECT id, at, words FROM texts WHERE project_id = ? AND scene = ? AND text <> ? ORDER BY id DESC').all(project, scene, cur?.text || '');
    return [...(cur?.text ? [{ id: 0, at: cur.at, words: countWords(cur.text) }] : []), ...old];
  }
  function textAt(project, scene, id) {
    if (Number(id) === 0) { const cur = q.text.get(project, scene); return cur && { id: 0, at: cur.at, words: countWords(cur.text), text: cur.text }; }
    return db.prepare('SELECT id, at, words, text FROM texts WHERE project_id = ? AND scene = ? AND id = ?').get(project, scene, id);
  }

  /* ---------------------------------------------------------- load, change */

  function load(project) {
    let e = cache.get(project);
    if (!e) {
      const row = q.get.get(project);
      if (!row) throw missing('Dieses Projekt gibt es nicht (mehr).');
      const texts = Object.fromEntries(q.texts.all(project).filter((t) => t.text).map((t) => [t.scene, t.text]));
      e = { doc: clean({ ...JSON.parse(row.doc), texts }), rev: row.rev };
      if (cache.size >= CACHE) cache.delete(cache.keys().next().value);
    } else cache.delete(project);
    cache.set(project, e);
    return e;
  }

  /** What readers may do, and who may touch which comment. */
  function guard(role, user, ops, before, after) {
    if (role === 'reader' && ops.some((o) => o.p[0] !== 'comments' || !o.p[1]?.startsWith('#'))) throw denied('Du liest in diesem Projekt nur mit. Kommentieren kannst du trotzdem.');
    if (role !== 'owner' && ops.some((o) => o.p[0] === 'ai')) throw denied('Ob die KI-Hilfe erlaubt ist, entscheidet, wem das Projekt gehört.');
    if (!ops.some((o) => o.p[0] === 'comments')) return;
    const old = new Map(before.comments.map((c) => [c.id, c]));
    after.comments = after.comments.map((c) => {
      const was = old.get(c.id);
      if (!was) return { ...c, by: user.id, name: user.name, at: iso() };
      const mine = was.by === user.id;
      return { ...was, text: mine ? c.text : was.text, ...(mine || role !== 'reader' ? { done: !!c.done } : {}) };
    });
    const kept = new Set(after.comments.map((c) => c.id));
    for (const c of before.comments) if (!kept.has(c.id) && c.by !== user.id && role !== 'owner') after.comments.push(c);
  }

  /**
   * Applies operations and returns the change that results from them. trusted
   * is set for the server's own work, such as the Google Docs sync.
   */
  function change(project, { user, role, client = '', label = '', ops, trusted = false }) {
    if (!trusted) try { checkOps(ops); } catch { throw bad('Die Änderung ist nicht lesbar.', 'ops'); }
    const e = load(project);
    const next = apply(structuredClone(e.doc), ops);
    cleanTouched(next, ops);
    if (!trusted) guard(role, user, ops, e.doc, next);
    next.id = project;
    next.v = FORMAT;
    storeImages(project, next, user);
    const real = diff(e.doc, next);
    if (!real.length) return null;
    const json = JSON.stringify({ ...next, texts: undefined });
    if (json.length + Object.values(next.texts).reduce((n, t) => n + t.length, 0) > MAX_DOC) throw new HttpError(413, 'Das Projekt ist zu groß geworden. Entferne große Texte oder Bilder.', 'size');
    const row = { rev: e.rev + 1, user: user?.id || null, who: user?.name || 'Google Docs', client, label: String(label).slice(0, 120) || 'Änderung', at: iso(), ops: real };
    db.transaction(() => {
      autoVersion(project, e.doc);
      q.save.run(next.title, json, row.rev, row.at, project);
      saveTexts(project, e.doc.texts, next.texts, row.at);
      // Doing the same thing again and again, such as typing, is one line in the history
      const last = q.last.get(project, e.rev);
      if (last && last.user === row.user && last.client === client && last.label === row.label && now() - Date.parse(last.at) < SAME_STEP) q.merge.run(project, e.rev);
      q.log.run(project, row.rev, row.user, row.who, client, row.label, row.at, JSON.stringify(real));
      if (row.rev % 100 === 0) q.trim.run({ project, rev: row.rev, keep: KEEP_CHANGES, steps: KEEP_STEPS });
    })();
    cache.set(project, { doc: next, rev: row.rev });
    hub.send(project, 'change', row, row.rev);
    const scenes = real.filter((o) => o.p[0] === 'texts' && o.p[1]).map((o) => o.p[1]);
    if (scenes.length && user) onText(project, scenes);
    return row;
  }

  /** Changes after a revision, or null if they are no longer on record. */
  function since(project, rev) {
    const e = load(project);
    if (rev === e.rev) return [];
    if (!Number.isInteger(rev) || rev > e.rev) return null;
    const rows = q.since.all(project, rev);
    return rows.length === e.rev - rev ? rows.map((r) => ({ ...r, ops: JSON.parse(r.ops) })) : null;
  }

  /* ------------------------------------------------------------- versions */

  const pack = (doc) => zlib.gzipSync(JSON.stringify(doc), { level: 6 });
  function addVersion(project, doc, { name = '', auto = false, who = 'Federwerk' } = {}) {
    const version = newId('v');
    q.addVersion.run(version, project, iso(), name, auto ? 1 : 0, who, pack(doc));
    db.prepare('DELETE FROM versions WHERE project_id = @project AND auto = @auto AND id NOT IN (SELECT id FROM versions WHERE project_id = @project AND auto = @auto ORDER BY at DESC, rowid DESC LIMIT @keep)').run({ project, auto: auto ? 1 : 0, keep: auto ? KEEP_AUTO : KEEP_NAMED });
    return version;
  }
  /** Before the first change of a day, yesterday's state is put aside. */
  function autoVersion(project, doc) {
    const last = q.lastAuto.get(project);
    if ((!last || dayOf(Date.parse(last)) !== dayOf(now())) && (doc.scenes.length || doc.entities.length)) addVersion(project, doc, { auto: true });
  }
  const versions = (project) => db.prepare('SELECT id, at, name, auto, who FROM versions WHERE project_id = ? ORDER BY at DESC, rowid DESC').all(project).map((v) => ({ ...v, auto: !!v.auto }));

  function restore(project, version, user) {
    const row = db.prepare('SELECT * FROM versions WHERE project_id = ? AND id = ?').get(project, version);
    if (!row) throw missing('Diesen Zwischenstand gibt es nicht mehr.');
    const old = clean(JSON.parse(zlib.gunzipSync(row.doc)));
    const { doc } = load(project);
    addVersion(project, doc, { auto: true });
    // Talk about the project, written words and texts are not turned back
    Object.assign(old, { comments: doc.comments, log: doc.log, texts: { ...old.texts, ...doc.texts }, ai: doc.ai });
    return change(project, { user, role: 'owner', label: row.name ? `Zwischenstand „${row.name}“ zurückgeholt` : 'Früheren Zwischenstand zurückgeholt', ops: diff(doc, clean(old)), trusted: true });
  }

  /* ------------------------------------------------------------- projects */

  const role = (project, userId) => q.role.get(project, userId) || null;
  const members = (project) => db.prepare(`SELECT u.id, u.name, u.login, u.color, m.role FROM members m JOIN users u ON u.id = m.user_id WHERE m.project_id = ? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END, u.name`).all(project);
  /** Every project of a person, with what the bookshelf shows of it. */
  const list = (userId) => db.prepare(`SELECT p.id, p.title, p.updated_at AS updated, p.created_at AS created, m.role, json_extract(p.doc, '$.sample') AS sample, json_extract(p.doc, '$.lang') AS lang, p.rev = 0 AS fresh, json_extract(p.doc, '$.genre') AS genre, json_extract(p.doc, '$.author') AS author,
      json_extract(p.doc, '$.links') AS links, json_extract(p.doc, '$.was') AS was, json_extract(p.doc, '$.goals.words') AS goal, json_array_length(p.doc, '$.books') AS books, json_array_length(p.doc, '$.scenes') AS scenes,
      (SELECT COALESCE(SUM(json_extract(s.value, '$.words')), 0) FROM json_each(p.doc, '$.scenes') s) AS words,
      (SELECT COUNT(*) FROM members x WHERE x.project_id = p.id) AS people
    FROM projects p JOIN members m ON m.project_id = p.id WHERE m.user_id = ? ORDER BY p.updated_at DESC, p.rowid DESC`).all(userId).map((p) => ({ ...p, sample: p.sample === 1 ? 'novel' : p.sample || '', lang: p.lang || '', fresh: !!p.fresh, links: JSON.parse(p.links || '[]'), was: JSON.parse(p.was || '[]') }));

  function create(input, user) {
    if (!looksLikeProject(input)) throw bad('Das ist keine Federwerk-Datei.', 'format');
    const project = newId('p');
    const doc = clean(input);
    doc.was = formerIds(doc, project);
    doc.id = project;
    doc.comments = doc.comments.map((c) => ({ ...c, by: '' }));
    delete doc.ai;
    for (const b of doc.books) delete b.sync;
    db.transaction(() => {
      db.prepare('INSERT INTO projects (id, title, doc, rev, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)').run(project, doc.title, '{}', iso(), iso());
      db.prepare('INSERT INTO members (project_id, user_id, role) VALUES (?, ?, ?)').run(project, user.id, 'owner');
      storeImages(project, doc, user);
      db.prepare('UPDATE projects SET doc = ? WHERE id = ?').run(JSON.stringify({ ...doc, texts: undefined }), project);
      saveTexts(project, {}, doc.texts, iso());
    })();
    return project;
  }
  function remove(project) {
    db.prepare('DELETE FROM projects WHERE id = ?').run(project);
    cache.delete(project);
    hub.kick((p) => p === project);
  }

  function setRole(project, userId, next) {
    const now = role(project, userId);
    if (!now) throw missing('Diese Person ist nicht im Projekt.');
    const owners = members(project).filter((m) => m.role === 'owner');
    if (now === 'owner' && next !== 'owner' && owners.length < 2) throw bad('Ein Projekt braucht mindestens eine Person, der es gehört.', 'owner');
    if (next) db.prepare('UPDATE members SET role = ? WHERE project_id = ? AND user_id = ?').run(next, project, userId);
    else { db.prepare('DELETE FROM members WHERE project_id = ? AND user_id = ?').run(project, userId); hub.kick((p, u) => p === project && u.id === userId); }
    hub.send(project, 'members', members(project));
  }
  function join(project, userId, next) {
    if (role(project, userId)) return;
    db.prepare('INSERT INTO members (project_id, user_id, role) VALUES (?, ?, ?)').run(project, userId, next);
    hub.send(project, 'members', members(project));
  }

  const history = (project, before = 1e15, limit = 60) => db.prepare("SELECT rev, user_id AS user, who, label, at FROM changes WHERE project_id = ? AND rev < ? AND label <> '' ORDER BY rev DESC LIMIT ?").all(project, before, limit);

  /** Forgets pictures that no document or snapshot uses any more. */
  function sweepImages() {
    for (const p of db.prepare('SELECT DISTINCT project_id AS id FROM images').all()) {
      const used = new Set(), note = (json) => { for (const m of json.matchAll(/images\/([0-9a-f]{64})/g)) used.add(m[1]); };
      note(q.get.get(p.id)?.doc || '');
      for (const v of db.prepare('SELECT doc FROM versions WHERE project_id = ?').iterate(p.id)) note(zlib.gunzipSync(v.doc).toString());
      for (const c of db.prepare('SELECT ops FROM changes WHERE project_id = ?').iterate(p.id)) note(c.ops);
      for (const i of db.prepare('SELECT id FROM images WHERE project_id = ?').all(p.id)) if (!used.has(i.id)) db.prepare('DELETE FROM images WHERE project_id = ? AND id = ?').run(p.id, i.id);
    }
  }

  return { load, change, since, create, remove, list, role, members, setRole, join, history, textsOf, textAt, putAside, versions, addVersion, restore, readImage, withImages, sweepImages, forget: () => cache.clear() };
}

const HEAD = { 'image/png': [0x89, 0x50, 0x4e, 0x47], 'image/jpeg': [0xff, 0xd8, 0xff], 'image/gif': [0x47, 0x49, 0x46, 0x38], 'image/webp': [0x52, 0x49, 0x46, 0x46] };
/** Do the first bytes match the type the picture claims to be? */
const signature = (bytes, type) => HEAD[type].every((b, i) => bytes[i] === b);
