// Sign-in, own account, invitation links and the Google connection.

import express from 'express';
import { bad, field } from '../errors.js';
import { PASSWORD } from '../auth.js';

export function accountRoutes({ auth, db, google, ai, projects, keys, useKeys, print, dropExpired, version }) {
  const r = express.Router();
  const json = express.json({ limit: '100kb' });
  const solo = !!keys;
  const server = () => ({ version, solo, pdf: !!print, google: google.configured, ai: ai.configured, aiHost: ai.host, aiModel: ai.model });

  r.get('/session', (req, res) => res.json({ setup: !solo && auth.empty(), user: req.user || null, server: req.user ? server() : { version, solo } }));

  r.post('/setup', json, async (req, res) => {
    const user = await auth.create(req.body, { admin: true });
    res.status(201).json({ user: auth.open(res, user.id), server: server() });
  });
  r.post('/login', json, async (req, res) => res.json({ user: await auth.login(req, res), server: server() }));
  r.post('/logout', (req, res) => { auth.close(req, res); dropExpired(); res.json({}); });

  /* ---- invitation links: joining a project, a new account, a new password ---- */

  r.get('/invites/:token', (req, res) => {
    const i = auth.findInvite(req.params.token);
    res.json({ kind: i.kind, project: i.title || '', role: i.role || '', by: i.made_by, login: i.kind === 'reset' ? auth.user(i.user_id)?.login : '', min: PASSWORD.min });
  });
  r.post('/invites/:token', json, async (req, res) => {
    const i = auth.findInvite(req.params.token);
    if (i.kind === 'reset') { const id = await auth.reset(i, req.body); dropExpired(); res.json({ user: auth.open(res, id) }); return; }
    if (!req.user && !req.body?.login) throw bad('Lege ein Konto an oder melde dich an.');
    const created = req.user ? null : await auth.create(req.body);
    auth.useInvite(auth.findInvite(req.params.token));
    if (i.project_id) projects.join(i.project_id, created?.id || req.user.id, i.role);
    res.status(created ? 201 : 200).json({ user: created ? auth.open(res, created.id) : req.user, project: i.project_id || '', server: server() });
  });

  /* ---- own account ---- */

  r.put('/me', auth.required, json, (req, res) => {
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(field(req.body, 'name', 'Dein Name', { max: 60 }), req.user.id);
    res.json({ user: auth.user(req.user.id) });
  });
  r.put('/me/prefs', auth.required, json, (req, res) => res.json({ prefs: auth.savePrefs(req.user, req.body) }));
  r.put('/me/password', auth.required, json, async (req, res) => { await auth.changePassword(req.user, req.body, auth.cookieOf(req)); dropExpired(); res.json({}); });
  r.post('/me/logout-others', auth.required, (req, res) => { auth.closeAll(req.user.id, auth.cookieOf(req)); dropExpired(); res.json({}); });

  /* ---- Google account ---- */

  r.get('/google', auth.required, (req, res) => res.json(google.status(req.user.id)));
  r.post('/google', auth.required, async (req, res) => res.json(await google.connect(req.user.id)));
  r.delete('/google', auth.required, async (req, res) => { await google.disconnect(req.user.id); res.json(google.status(req.user.id)); });

  /* ---- access keys, only in the program ---- */

  if (keys) {
    r.get('/keys', auth.required, (req, res) => res.json(keys.view()));
    r.put('/keys/google', auth.required, json, (req, res) => {
      // A sign-in belongs to the client it was made with
      if (keys.setGoogle(req.body)) db.prepare('DELETE FROM google_accounts').run();
      useKeys();
      res.json({ keys: keys.view(), server: server() });
    });
    r.put('/keys/ai', auth.required, json, (req, res) => { keys.setAi(req.body); useKeys(); res.json({ keys: keys.view(), server: server() }); });
  }

  /** Only the program can turn a page into a PDF; browsers do it themselves. */
  if (print) r.post('/pdf', auth.required, async (req, res) => { res.type('application/pdf').send(await print()); });

  return r;
}
