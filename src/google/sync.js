// Keeps books and their Google documents together.
//
//   Federwerk -> Google: a tab for each new chapter, a heading for each new
//                       scene, changed titles, text written in Federwerk.
//   Google -> Federwerk: text written in the document, titles changed there,
//                       scenes started there.
//
// For every scene the database keeps the text both sides last agreed on
// (prose.base). What differs from it is what somebody wrote since then, so
// both sides can be joined paragraph by paragraph. Where both changed the same
// words, the document wins, and the other version is put with the earlier texts.
// Headings and scenes are never deleted or moved in the document.

import { countWords } from '../../public/js/lib.js';
import { diff } from '../../public/js/diff.js';
import { merge } from '../../public/js/prose.js';
import { bad, HttpError } from '../errors.js';
import { id as newId } from '../crypto-utils.js';
import { GoogleError } from './client.js';
import { headingOf, insertRequests, readTabs, renameRequests, tabTitle, textRequests } from './document.js';

const PASTED = 8000; // more new words than this at once were not written today
const SOON = 15000, LATEST = 90000; // text goes to Google in a pause, or after a while of writing

export function createSync({ db, google, projects, hub, now, dayOf, log = () => {}, soon = SOON }) {
  const running = new Map(), waiting = new Map();
  const q = {
    base: db.prepare('SELECT base FROM prose WHERE project_id = ? AND scene = ?').pluck(),
    agree: db.prepare("INSERT INTO prose (project_id, scene, text, at, base) VALUES (@project, @scene, '', @at, @base) ON CONFLICT (project_id, scene) DO UPDATE SET base = @base"),
    ahead: db.prepare("SELECT scene FROM prose WHERE project_id = ? AND text <> COALESCE(base, '')").pluck(),
  };
  const link = (project, book) => db.prepare('SELECT * FROM google_docs WHERE project_id = ? AND book = ?').get(project, book);
  const iso = () => new Date(now()).toISOString();

  const view = (r) => { const s = JSON.parse(r.state); return { book: r.book, url: urlOf(r.doc_id), by: r.user_id, synced: r.synced_at, error: r.error, lost: Object.keys(s.lost || {}), lostTabs: Object.keys(s.lostTabs || {}), order: Object.keys(s.differs || {}), clash: Object.keys(s.clash || {}) }; };
  const list = (project) => db.prepare('SELECT * FROM google_docs WHERE project_id = ?').all(project).map(view);
  const urlOf = (doc) => `https://docs.google.com/document/d/${doc}/edit`;
  const announce = (project) => hub.send(project, 'google', list(project));

  /** Creates the document for a book and fills it with chapters and scenes. */
  async function create(project, book, user) {
    const { doc } = projects.load(project);
    const b = doc.books.find((x) => x.id === book);
    if (!b) throw bad('Diesen Band gibt es nicht.');
    if (link(project, book)) throw bad('Dieser Band hat schon ein Dokument.');
    const made = await asked(() => google.create(user.id, b.title || doc.title));
    db.prepare('INSERT INTO google_docs (project_id, book, doc_id, user_id) VALUES (?, ?, ?, ?)').run(project, book, made.documentId, user.id);
    projects.change(project, { user, role: 'owner', label: 'Google Doc angelegt', trusted: true, ops: [{ o: 'set', p: ['books', '#' + book, 'doc'], v: urlOf(made.documentId) }, { o: 'set', p: ['books', '#' + book, 'sync'], v: true }] });
    return sync(project, book, { force: true });
  }

  function unlink(project, book, user) {
    for (const s of scenesOf(projects.load(project).doc, book)) db.prepare('UPDATE prose SET base = NULL WHERE project_id = ? AND scene = ?').run(project, s.id);
    db.prepare('DELETE FROM google_docs WHERE project_id = ? AND book = ?').run(project, book);
    projects.change(project, { user, role: 'owner', label: 'Google Doc getrennt', trusted: true, ops: [{ o: 'del', p: ['books', '#' + book, 'sync'] }] });
    announce(project);
  }

  /** Runs one sync per book at a time. Errors are kept with the link. */
  function sync(project, book, { force = false, again = [] } = {}) {
    const key = project + ' ' + book;
    if (running.has(key)) return running.get(key);
    const job = (async () => {
      const row = link(project, book);
      if (!row) throw bad('Dieser Band hat kein Dokument, das Federwerk abgleicht.');
      try {
        const result = await run(project, row, { force, again });
        db.prepare("UPDATE google_docs SET error = '' WHERE project_id = ? AND book = ?").run(project, book);
        return result;
      } catch (err) {
        if (!(err instanceof GoogleError)) throw err;
        db.prepare('UPDATE google_docs SET error = ? WHERE project_id = ? AND book = ?').run(err.message, project, book);
        throw new HttpError(502, err.message, 'google');
      }
    })().finally(() => { running.delete(key); announce(project); });
    running.set(key, job);
    return job;
  }
  const asked = async (fn) => { try { return await fn(); } catch (err) { if (err instanceof GoogleError) throw new HttpError(502, err.message, 'google'); throw err; } };

  const scenesOf = (doc, book) => { const own = new Set(doc.chapters.filter((c) => c.book === book).map((c) => c.id)); return doc.scenes.filter((s) => own.has(s.chapter)); };

  /** Somebody wrote in Federwerk: bring it to the document in the next pause. */
  function nudge(project, scenes) {
    if (!google.configured) return;
    const links = db.prepare("SELECT d.book FROM google_docs d JOIN google_accounts a ON a.user_id = d.user_id WHERE d.project_id = ? AND a.error = ''").pluck().all(project);
    if (!links.length) return;
    const { doc } = projects.load(project), touched = new Set(scenes);
    for (const book of links) {
      if (!scenesOf(doc, book).some((s) => touched.has(s.id))) continue;
      const key = project + ' ' + book, w = waiting.get(key) || { since: Date.now() };
      clearTimeout(w.timer);
      w.timer = setTimeout(() => { waiting.delete(key); sync(project, book).catch((err) => { if (!(err instanceof HttpError)) log(err); }); }, Math.max(0, Math.min(soon, w.since + LATEST - Date.now())));
      w.timer.unref?.();
      waiting.set(key, w);
    }
  }

  /** The author has read that a text was changed on both sides. */
  function seen(project, book, scenes) {
    const row = link(project, book);
    if (!row) return;
    const state = JSON.parse(row.state);
    for (const id of scenes) delete state.clash?.[id];
    db.prepare('UPDATE google_docs SET state = ? WHERE project_id = ? AND book = ?').run(JSON.stringify(state), project, book);
    announce(project);
  }

  /** What the document should contain, as Federwerk sees it. */
  function plan(doc, book) {
    return doc.chapters.filter((c) => c.book === book).map((c, i) => ({ c, title: tabTitle(i + 1, c), scenes: doc.scenes.filter((s) => s.chapter === c.id).map((s) => ({ s, title: headingOf(s) })) }));
  }
  const signature = (p) => JSON.stringify(p.map((x) => [x.c.id, x.title, x.scenes.map((y) => [y.s.id, y.title])]));

  async function run(project, row, { force, again }) {
    const user = row.user_id, docId = row.doc_id;
    const state = { tabs: {}, heads: {}, order: {}, lost: {}, lostTabs: {}, clash: {}, sign: '', ...JSON.parse(row.state) };
    let want = plan(projects.load(project).doc, row.book);
    const ahead = () => { const { doc: d } = projects.load(project), mine = new Set(q.ahead.all(project)); return scenesOf(d, row.book).filter((s) => mine.has(s.id) && !d.excerpt?.[s.id] && !state.lost[s.id] && !state.lostTabs[s.chapter]); };
    if (!force && state.sign === signature(want) && !ahead().length && (await google.revision(user, docId)) === row.stamp) {
      db.prepare('UPDATE google_docs SET synced_at = ? WHERE project_id = ? AND book = ?').run(iso(), project, row.book);
      return { changed: false, words: 0 };
    }
    for (const id of again) { delete state.lost[id]; delete state.lostTabs[id]; delete state.heads[id]; delete state.tabs[id]; q.agree.run({ project, scene: id, at: iso(), base: null }); }

    let doc = await google.read(user, docId), tabs = readTabs(doc);
    const write = async (requests) => { if (!requests.length) return null; const r = await google.write(user, docId, requests, doc.revisionId); doc = await google.read(user, docId); tabs = readTabs(doc); return r; };

    /* Tabs: one per chapter */
    const tabOf = (id) => tabs.find((t) => t.id === state.tabs[id]?.tab);
    for (const x of want) if (state.tabs[x.c.id] && !tabOf(x.c.id)) { state.lostTabs[x.c.id] = 1; delete state.tabs[x.c.id]; }
    const blank = !Object.keys(state.tabs).length && tabs.length === 1 && !tabs[0].sections.some((s) => s.text || s.head) ? tabs[0] : null;
    for (const [i, x] of want.entries()) {
      if (state.tabs[x.c.id] || state.lostTabs[x.c.id]) continue;
      if (blank && !Object.keys(state.tabs).length) { await write([{ updateDocumentTabProperties: { tabProperties: { tabId: blank.id, title: x.title }, fields: 'title' } }]); state.tabs[x.c.id] = { tab: blank.id, title: x.title }; continue; }
      const prev = want.slice(0, i).reverse().map((y) => tabOf(y.c.id)).find((t) => t && !t.depth);
      const reply = await write([{ addDocumentTab: { tabProperties: { title: x.title, ...(prev ? { index: prev.index + 1 } : {}) } } }]);
      const made = reply.replies?.[0]?.addDocumentTab?.tabProperties?.tabId || tabs.find((t) => t.title === x.title && !Object.values(state.tabs).some((k) => k.tab === t.id))?.id;
      if (!made) throw new GoogleError(500, 'tab', 'Google hat den neuen Tab nicht bestätigt. Versuch es noch einmal.');
      state.tabs[x.c.id] = { tab: made, title: x.title };
    }

    /* Titles: whoever changed one since last time wins, Federwerk if both did */
    const edits = [], newNames = new Map();
    for (const x of want) {
      const t = tabOf(x.c.id), known = state.tabs[x.c.id];
      if (!t || !known) continue;
      if (x.title !== known.title && x.title !== t.title) edits.push({ updateDocumentTabProperties: { tabProperties: { tabId: t.id, title: x.title }, fields: 'title' } });
      else if (t.title !== known.title && x.title === known.title) newNames.set(x.c.id, t.title.replace(/^\s*\d+\s*[.:)-]\s*/, '') || t.title);
      known.title = newNames.has(x.c.id) ? t.title : x.title;
      const heads = new Map(t.sections.filter((s) => s.head).map((s) => [s.head, s]));
      edits.push(...renameRequests(t, x.scenes.flatMap(({ s, title }) => {
        const k = state.heads[s.id], section = k && heads.get(k.head);
        if (!section) return [];
        if (title !== k.title && title !== section.title) { k.title = title; return [{ section, title }]; }
        if (section.title !== k.title && title === k.title) newNames.set(s.id, section.title);
        k.title = section.title;
        return [];
      })));
    }
    await write(edits);

    /* Headings: one per scene */
    const fresh = new Set(); // scenes whose text goes to the document with their heading
    const allHeads = () => new Map(tabs.flatMap((t) => t.sections.filter((s) => s.head).map((s) => [s.head, { ...s, tab: t.id }])));
    let heads = allHeads();
    const free = () => { const used = new Set(Object.values(state.heads).map((h) => h.head)); return [...heads.values()].filter((h) => !used.has(h.head)); };
    const scenes = want.flatMap((x) => x.scenes.map((y) => ({ ...y, chapter: x.c.id })));
    for (const { s, title } of scenes) {
      if (!state.heads[s.id] || heads.has(state.heads[s.id].head)) continue;
      // Cut and pasted headings get a new id: find them again by their title
      const moved = free().find((h) => h.title === state.heads[s.id].title || h.title === title);
      if (moved) state.heads[s.id] = { head: moved.head, title: moved.title }; else { state.lost[s.id] = 1; delete state.heads[s.id]; }
    }
    const { texts } = projects.load(project).doc, excerpt = projects.load(project).doc.excerpt || {};
    for (const x of want) {
      const t = tabOf(x.c.id);
      if (!t) continue;
      const adds = x.scenes.flatMap(({ s, title }, i) => {
        if (state.heads[s.id] || state.lost[s.id]) return [];
        const next = x.scenes.slice(i + 1).map((y) => heads.get(state.heads[y.s.id]?.head)).find((h) => h && h.tab === t.id);
        return [{ s, title, text: excerpt[s.id] ? '' : texts[s.id], before: next ? next.start : null }];
      });
      if (!adds.length) continue;
      for (const a of adds) fresh.add(a.s.id);
      await write(insertRequests(t, adds));
      heads = allHeads();
      const here = [...heads.values()].filter((h) => h.tab === t.id);
      // A heading that was pushed down may have handed its id to the new one above it
      for (const { s } of x.scenes) { const k = state.heads[s.id], h = k && heads.get(k.head); if (h && h.title !== k.title && !newNames.has(s.id)) { const real = here.find((y) => y.title === k.title && !Object.values(state.heads).some((z) => z !== k && z.head === y.head)); if (real) k.head = real.head; } }
      const used = new Set(Object.values(state.heads).map((h) => h.head));
      for (const a of adds) { const h = here.find((y) => y.title === a.title && !used.has(y.head)); if (h) { used.add(h.head); state.heads[a.s.id] = { head: h.head, title: h.title }; } }
    }

    /* Texts written in Federwerk: only the paragraphs that are different */
    /** The scenes of a tab with their paragraphs. What stands before the first heading belongs to the first scene. */
    const partsOf = (t) => {
      const [opening, ...rest] = t.sections, byHead = new Map(Object.entries(state.heads).map(([id, h]) => [h.head, id]));
      return rest.map((section, i) => { const paras = i ? section.paras : [...opening.paras, ...section.paras]; return { section, paras, id: byHead.get(section.head), text: paras.map((x) => x.text).join('\n\n') }; });
    };
    const joined = new Map(), sent = new Map(), pushes = []; // scene -> what Federwerk had, scene -> what the document should say now
    for (const x of want) {
      const t = tabOf(x.c.id), { doc: d } = projects.load(project), list = [];
      for (const { section, paras, id, text } of t ? partsOf(t) : []) {
        if (!id || !d.scenes.some((y) => y.id === id) || d.excerpt?.[id]) continue;
        const mine = d.texts[id] || '', base = q.base.get(project, id) ?? null;
        joined.set(id, mine);
        if (fresh.has(id) || mine === text || mine === (base ?? '')) continue;
        // Two texts that never had anything in common: the document counts
        const m = base === null && text ? { text, clash: true } : merge(base ?? '', mine, text), { requests, locked } = textRequests(t, section, paras, m.text);
        if (m.clash || locked) { projects.putAside(project, id, mine); state.clash[id] = iso(); }
        if (requests.length) { list.push({ at: section.start, requests }); sent.set(id, m.text); }
      }
      pushes.push(...list.sort((a, b) => b.at - a.at).flatMap((y) => y.requests));
    }
    // A refusal must not keep the text of the document from coming in
    let refused = null;
    try { await write(pushes); } catch (err) { if (err.status !== 400) throw err; refused = err; }

    /* Read back: texts, word counts, new scenes, order */
    const base = projects.load(project).doc, next = structuredClone(base), agreed = new Map();
    let written = 0;
    for (const x of want) {
      const t = tabOf(x.c.id), c = next.chapters.find((y) => y.id === x.c.id);
      if (!t || !c) continue;
      c.tab = t.id;
      if (newNames.has(c.id)) c.title = newNames.get(c.id);
      const order = [];
      for (const { section, id, text } of partsOf(t)) {
        let s = next.scenes.find((y) => y.id === id);
        if (id && !s) continue; // deleted in Federwerk, still in the document
        if (!s) {
          s = { id: newId('s'), chapter: c.id, title: section.title, when: '', place: '', pov: '', cast: [], items: [], threads: next.threads[0] ? [next.threads[0].id] : [], tension: 5, status: 'planned', words: 0, target: 1800, summary: '', mood: {} };
          const before = order.at(-1), at = before ? next.scenes.findIndex((y) => y.id === before) + 1 : next.scenes.findIndex((y) => y.chapter === c.id);
          next.scenes.splice(at < 0 ? next.scenes.length : at, 0, s);
          state.heads[s.id] = { head: section.head, title: section.title };
        }
        order.push(s.id);
        delete state.lost[s.id];
        s.heading = section.head;
        if (s.chapter !== c.id) s.chapter = c.id;
        if (newNames.has(s.id)) s.title = newNames.get(s.id);
        const mine = next.texts[s.id] || '', then = joined.get(s.id);
        if (refused && sent.has(s.id)) continue;
        if (sent.has(s.id) && sent.get(s.id) !== text && !state.clash[s.id]) projects.putAside(project, s.id, then);
        // Words that were typed here while Google was answering are kept
        written += takeText(next, s, then === undefined || then === mine ? text : merge(then, mine, text).text);
        if (!next.excerpt?.[s.id]) agreed.set(s.id, text);
      }
      follow(next, c.id, order, state);
    }
    const today = dayOf(now());
    if (written) { const day = next.log.find((l) => l.date === today); if (day) day.words += written; else next.log.push({ date: today, words: written }); }
    const ops = diff(base, next);
    if (ops.length) projects.change(project, { label: 'Text aus Google Docs', trusted: true, ops });
    db.transaction(() => { for (const [scene, text] of agreed) if (q.base.get(project, scene) !== text) q.agree.run({ project, scene, at: iso(), base: text }); })();
    want = plan(projects.load(project).doc, row.book);
    state.sign = signature(want);
    db.prepare('UPDATE google_docs SET state = ?, stamp = ?, synced_at = ? WHERE project_id = ? AND book = ?').run(JSON.stringify(state), doc.revisionId || '', iso(), project, row.book);
    if (refused) throw refused;
    return { changed: ops.length > 0 || pushes.length > 0, words: written };
  }

  /** Stores the text of a scene. Returns how many words were written since last time. */
  function takeText(p, s, text) {
    const old = p.texts[s.id] || '';
    // An empty section says nothing about words counted by hand or an excerpt
    if (!text && (!old || p.excerpt?.[s.id])) return 0;
    if (text === old && !p.excerpt?.[s.id]) return 0;
    const words = countWords(text), before = old && !p.excerpt?.[s.id] ? countWords(old) : s.words;
    if (text) p.texts[s.id] = text; else delete p.texts[s.id];
    if (p.excerpt) delete p.excerpt[s.id];
    s.words = words;
    if (words && ['idea', 'planned'].includes(s.status)) s.status = 'draft';
    const gain = words - before;
    return gain > 0 && gain <= PASTED ? gain : 0;
  }

  /** If scenes were rearranged in the document and not here, follow the document. */
  function follow(p, chapter, order, state) {
    const known = new Set(order), mine = p.scenes.filter((s) => s.chapter === chapter && known.has(s.id)).map((s) => s.id);
    const last = (state.order[chapter] || []).filter((id) => known.has(id));
    state.differs ||= {};
    delete state.differs[chapter];
    if (mine.join() !== order.join()) {
      if (last.length && mine.filter((id) => last.includes(id)).join() !== last.join()) { state.differs[chapter] = 1; return; }
      const spots = p.scenes.map((s, i) => (s.chapter === chapter && known.has(s.id) ? i : -1)).filter((i) => i >= 0), rows = order.map((id) => p.scenes.find((s) => s.id === id));
      spots.forEach((at, i) => { p.scenes[at] = rows[i]; });
    }
    state.order[chapter] = order;
  }

  /** Looks after all documents in the background. */
  async function round() {
    for (const row of db.prepare('SELECT d.project_id, d.book FROM google_docs d JOIN google_accounts a ON a.user_id = d.user_id WHERE a.error = \'\'').all()) await sync(row.project_id, row.book).catch((err) => { if (!(err instanceof HttpError)) log(err); });
  }

  const close = () => { for (const w of waiting.values()) clearTimeout(w.timer); waiting.clear(); };

  return { create, unlink, sync, seen, nudge, list, round, close };
}
