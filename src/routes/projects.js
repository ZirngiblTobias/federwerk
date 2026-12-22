// Everything about one project: loading, changing, people, history, Google
// documents, writing help.

import express from 'express';
import zlib from 'node:zlib';
import { bad, denied, HttpError, missing } from '../errors.js';
import { ROLES } from '../projects.js';

export function projectRoutes({ auth, projects, hub, sync, ai }) {
  const r = express.Router();
  const small = express.json({ limit: '100kb' }), medium = express.json({ limit: '16mb' }), large = express.json({ limit: '150mb' });
  r.use(auth.required);

  /** Loads the caller's role; strangers get the same answer as for unknown projects. */
  r.param('id', (req, res, next, id) => { req.role = projects.role(id, req.user.id); next(req.role ? undefined : missing('Dieses Projekt gibt es nicht, oder du hast keinen Zugriff.')); });
  const editors = (req, res, next) => next(req.role === 'reader' ? denied('Du liest in diesem Projekt nur mit.') : undefined);
  const owners = (req, res, next) => next(req.role === 'owner' ? undefined : denied('Das darf nur, wem das Projekt gehört.'));

  /** Projects can be large, so they travel compressed. */
  const send = (req, res, data) => {
    const body = Buffer.from(JSON.stringify(data));
    if (body.length < 20000 || !req.acceptsEncodings('gzip')) { res.type('json').send(body); return; }
    zlib.gzip(body, { level: 5 }, (err, packed) => { if (err) { res.type('json').send(body); return; } res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' }).send(packed); });
  };

  r.get('/', (req, res) => res.json({ projects: projects.list(req.user.id) }));
  r.post('/', large, (req, res) => res.status(201).json({ id: projects.create(req.body?.project, req.user) }));

  r.get('/:id', (req, res) => {
    const { doc, rev } = projects.load(req.params.id);
    send(req, res, { project: doc, rev, role: req.role, members: projects.members(req.params.id), google: sync.list(req.params.id) });
  });
  r.delete('/:id', owners, (req, res) => { projects.remove(req.params.id); res.json({}); });

  /** Changes come in as operations; the answer holds everything the caller has not seen yet. */
  r.post('/:id/ops', medium, (req, res) => {
    const { client, label, ops, rev } = req.body || {};
    if (typeof client !== 'string' || !/^\w{6,24}$/.test(client)) throw bad('Kennung fehlt.');
    projects.change(req.params.id, { user: req.user, role: req.role, client, label, ops });
    const changes = projects.since(req.params.id, rev);
    send(req, res, changes ? { changes } : { reload: true });
  });

  /** Which changes arrived after a revision, without their content. */
  r.get('/:id/changes', (req, res) => res.json({ changes: projects.since(req.params.id, Number(req.query.since))?.map(({ rev, client }) => ({ rev, client })) || null }));

  r.get('/:id/live', (req, res) => {
    const project = req.params.id, client = String(req.query.client || '');
    if (!/^\w{6,24}$/.test(client)) throw bad('Kennung fehlt.');
    res.set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write('retry: 2000\n\n');
    const me = hub.join(project, { client, user: req.user, session: req.session, res });
    const seen = Number(req.get('last-event-id') || req.query.since), changes = projects.since(project, seen);
    if (!changes) hub.sendTo(me, 'reload', {}); else for (const c of changes) hub.sendTo(me, 'change', c, c.rev);
  });
  r.post('/:id/look', small, (req, res) => { hub.look(req.params.id, String(req.body?.client || ''), String(req.body?.view || '').slice(0, 40), String(req.body?.sel || '').slice(0, 90)); res.json({}); });

  r.get('/:id/images/:image', (req, res) => {
    const row = projects.readImage(req.params.id, req.params.image);
    if (!row) throw missing('Dieses Bild gibt es nicht.');
    res.set({ 'Content-Type': row.type, 'Cache-Control': 'private, max-age=31536000, immutable', 'Content-Security-Policy': "default-src 'none'" }).send(row.bytes);
  });
  r.get('/:id/export', (req, res) => send(req, res, projects.withImages(req.params.id, projects.load(req.params.id).doc)));

  /* ---- history and snapshots ---- */

  r.get('/:id/history', (req, res) => res.json({ changes: projects.history(req.params.id, Number(req.query.before) || undefined), versions: projects.versions(req.params.id) }));
  r.post('/:id/versions', editors, small, (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 120);
    if (!name) throw bad('Gib dem Zwischenstand einen Namen.');
    projects.addVersion(req.params.id, projects.load(req.params.id).doc, { name, who: req.user.name });
    res.status(201).json({ versions: projects.versions(req.params.id) });
  });
  r.post('/:id/versions/:version/restore', owners, (req, res) => { projects.restore(req.params.id, req.params.version, req.user); res.json({ versions: projects.versions(req.params.id) }); });

  /* ---- people ---- */

  r.get('/:id/members', (req, res) => res.json({ members: projects.members(req.params.id) }));
  r.put('/:id/members/:user', owners, small, (req, res) => { if (!ROLES.includes(req.body?.role)) throw bad('Diese Rolle gibt es nicht.'); projects.setRole(req.params.id, req.params.user, req.body.role); res.json({ members: projects.members(req.params.id) }); });
  r.delete('/:id/members/:user', (req, res) => {
    if (req.role !== 'owner' && req.params.user !== req.user.id) throw denied();
    projects.setRole(req.params.id, req.params.user, null);
    res.json({ members: projects.members(req.params.id) });
  });
  r.post('/:id/invites', owners, small, (req, res) => {
    if (!['editor', 'reader'].includes(req.body?.role)) throw bad('Diese Rolle gibt es nicht.');
    res.status(201).json(auth.invite({ project: req.params.id, role: req.body.role, by: req.user.name }));
  });

  /* ---- Google documents ---- */

  r.post('/:id/google/:book', editors, async (req, res) => { await sync.create(req.params.id, req.params.book, req.user); res.status(201).json({ google: sync.list(req.params.id) }); });
  r.delete('/:id/google/:book', owners, (req, res) => { sync.unlink(req.params.id, req.params.book, req.user); res.json({ google: sync.list(req.params.id) }); });
  r.post('/:id/google/:book/sync', small, async (req, res) => {
    const again = Array.isArray(req.body?.again) && req.role !== 'reader' ? req.body.again.filter((x) => typeof x === 'string') : [];
    if (Array.isArray(req.body?.seen) && req.role !== 'reader') { sync.seen(req.params.id, req.params.book, req.body.seen.filter((x) => typeof x === 'string')); res.json({ google: sync.list(req.params.id) }); return; }
    const result = await sync.sync(req.params.id, req.params.book, { force: again.length > 0 || req.body?.force === true, again });
    res.json({ ...result, google: sync.list(req.params.id) });
  });
  r.get('/:id/texts/:scene', (req, res) => res.json({ texts: projects.textsOf(req.params.id, req.params.scene) }));
  r.get('/:id/texts/:scene/:text', (req, res) => { const t = projects.textAt(req.params.id, req.params.scene, req.params.text); if (!t) throw missing('Diesen Textstand gibt es nicht mehr.'); res.json(t); });

  /* ---- writing help ---- */

  r.post('/:id/ai', editors, express.json({ limit: '2mb' }), async (req, res) => {
    if (!projects.load(req.params.id).doc.ai) throw new HttpError(403, 'Die KI-Hilfe ist für dieses Projekt nicht eingeschaltet.', 'off');
    const stop = new AbortController();
    res.on('close', () => { if (!res.writableEnded) stop.abort(); });
    try { res.json(await ai.ask(req.user.id, req.body, stop.signal)); } catch (err) { if (!stop.signal.aborted) throw err; }
  });

  return r;
}
