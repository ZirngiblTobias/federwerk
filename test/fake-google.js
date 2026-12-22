// A small stand-in for Google: device sign-in and the parts of the Docs API
// that Federwerk uses, with real text positions. It is deliberately strict: any
// position outside the document is an error, as it is with Google.
//
// Run directly for trying things out:  node test/fake-google.js 4600

import http from 'node:http';

export async function fakeGoogle(port = 0) {
  const g = { client: 'id', secret: 'secret', docs: new Map(), approve: true, codes: 0, refreshOk: true, disabled: false, calls: [], n: 0, tokens: new Set() };
  const next = (p) => p + (++g.n).toString(36);
  const fail = (status, message, extra = {}) => Object.assign(new Error(message), { status, extra });

  const size = (t) => t.paras.reduce((n, p) => n + p.text.length + 1, 1);
  const locate = (t, index) => { let at = 1; for (const [i, p] of t.paras.entries()) { const end = at + p.text.length + 1; if (index >= at && index < end) return { i, p, off: index - at }; at = end; } throw fail(400, `Index ${index} must be less than the end index of the referenced segment, ${size(t)}.`); };
  const tabOf = (d, id) => { const t = id ? d.tabs.find((x) => x.id === id) : d.tabs[0]; if (!t) throw fail(400, `No tab ${id}`); return t; };
  // Bold and italic, one number per character. Tests that change text by hand need not care.
  const fmt = (p) => (p.fmt?.length === p.text.length ? p.fmt : (p.fmt = Array(p.text.length).fill(0)));
  const checkRange = (t, r) => { if (!(r.startIndex >= 1 && r.startIndex < r.endIndex && r.endIndex <= size(t))) throw fail(400, `Invalid range ${JSON.stringify(r)} in ${size(t)}`); };

  const does = {
    addDocumentTab: (d, r) => { const t = { id: next('t.'), title: r.tabProperties?.title || 'Tab', paras: [{ text: '', style: 'NORMAL_TEXT', head: '' }] }; if (t.title.length > 50) throw fail(400, 'title too long'); d.tabs.splice(r.tabProperties?.index ?? d.tabs.length, 0, t); return { addDocumentTab: { tabProperties: { tabId: t.id, title: t.title, index: d.tabs.indexOf(t) } } }; },
    updateDocumentTabProperties: (d, r) => { if (r.fields !== 'title') throw fail(400, 'fields'); tabOf(d, r.tabProperties.tabId).title = r.tabProperties.title; return {}; },
    insertText: (d, r) => {
      if (/[\u0000-\u0008\u000c-\u001f\ue000-\uf8ff]/.test(r.text)) throw fail(400, 'control characters');
      const t = tabOf(d, r.location.tabId), { i, p, off } = locate(t, r.location.index), f = fmt(p), like = (off ? f[off - 1] : f[0]) || 0;
      const text = p.text.slice(0, off) + r.text + p.text.slice(off), marks = [...f.slice(0, off), ...Array(r.text.length).fill(like), ...f.slice(off)];
      const heading = p.style.startsWith('HEADING');
      let at = 0;
      const rows = text.split('\n').map((x, n) => { const row = { ...p, text: x, fmt: marks.slice(at, at + x.length), head: n && heading ? next('h.') : p.head }; at += x.length + 1; return row; });
      t.paras.splice(i, 1, ...rows);
      return {};
    },
    deleteContentRange: (d, { range: r }) => {
      const t = tabOf(d, r.tabId); checkRange(t, r);
      if (r.endIndex === size(t)) throw fail(400, 'The range cannot include the newline character at the end of the segment.');
      const a = locate(t, r.startIndex), b = locate(t, r.endIndex);
      const row = { ...a.p, text: a.p.text.slice(0, a.off) + b.p.text.slice(b.off), fmt: [...fmt(a.p).slice(0, a.off), ...fmt(b.p).slice(b.off)] };
      // Whole paragraphs disappear; what is left keeps the style of the later one
      t.paras.splice(a.i, b.i - a.i + 1, a.off === 0 && b.i > a.i ? { ...b.p, text: row.text, fmt: row.fmt } : row);
      return {};
    },
    updateTextStyle: (d, { range: r, textStyle, fields }) => {
      const t = tabOf(d, r.tabId); checkRange(t, r);
      if (!['*', 'bold,italic'].includes(fields)) throw fail(400, 'fields');
      const bits = (textStyle.italic ? 1 : 0) + (textStyle.bold ? 2 : 0);
      let at = 1;
      for (const p of t.paras) { const f = fmt(p); for (let i = 0; i < f.length; i++) if (at + i >= r.startIndex && at + i < r.endIndex) f[i] = bits; at += p.text.length + 1; }
      return {};
    },
    updateParagraphStyle: (d, { range: r, paragraphStyle, fields }) => {
      if (fields !== 'namedStyleType') throw fail(400, 'fields');
      const t = tabOf(d, r.tabId); checkRange(t, r);
      let at = 1;
      for (const p of t.paras) { const end = at + p.text.length + 1; if (at < r.endIndex && end > r.startIndex) { p.style = paragraphStyle.namedStyleType; p.head = p.style.startsWith('HEADING') ? p.head || next('h.') : ''; } at = end; }
      return {};
    },
  };

  const elements = (p, start) => {
    const f = fmt(p), out = [];
    for (let i = 0; i < p.text.length;) { let j = i + 1; while (j < p.text.length && f[j] === f[i]) j++; out.push({ startIndex: start + i, endIndex: start + j, textRun: { content: p.text.slice(i, j), textStyle: { ...(f[i] & 1 ? { italic: true } : {}), ...(f[i] & 2 ? { bold: true } : {}) } } }); i = j; }
    const last = out.at(-1);
    if (last) { last.textRun.content += '\n'; last.endIndex++; } else out.push({ startIndex: start, endIndex: start + 1, textRun: { content: '\n', textStyle: {} } });
    return out;
  };
  const toJson = (d) => ({
    documentId: d.id, title: d.title, revisionId: 'rev-' + d.rev,
    tabs: d.tabs.map((t, index) => { let at = 1; return { tabProperties: { tabId: t.id, title: t.title, index }, documentTab: { body: { content: [{ endIndex: 1, sectionBreak: {} }, ...t.paras.map((p) => { const startIndex = at; at += p.text.length + 1; return { startIndex, endIndex: at, paragraph: { elements: elements(p, startIndex), paragraphStyle: { namedStyleType: p.style, ...(p.head ? { headingId: p.head } : {}) } } }; })] } } }; }),
  });

  /** What an author does in the document itself. */
  g.write = (doc, tab, heading, text) => { const d = g.docs.get(doc), t = d.tabs.find((x) => x.title === tab || x.id === tab), i = t.paras.findIndex((p) => p.text === heading && p.head); let j = i + 1; while (j < t.paras.length && !t.paras[j].head) j++; t.paras.splice(i + 1, j - i - 1, ...text.split('\n').map((x) => ({ text: x, style: 'NORMAL_TEXT', head: '' }))); d.rev++; };
  /** The text below a heading the way people read it: *italic*, **bold**, one line per paragraph. */
  g.read = (doc, heading) => {
    const { paras } = g.docs.get(doc).tabs.find((t) => t.paras.some((p) => p.text === heading && p.head)), i = paras.findIndex((p) => p.text === heading && p.head), out = [];
    for (let j = i + 1; j < paras.length && !paras[j].head; j++) out.push(fmt(paras[j]).reduce((o, f, k) => o + (f !== (paras[j].fmt[k - 1] || 0) ? '*'.repeat(f ^ (paras[j].fmt[k - 1] || 0)) : '') + paras[j].text[k], '') + '*'.repeat(paras[j].fmt.at(-1) || 0));
    return out.join('\n');
  };
  g.edit = (doc, fn) => { const d = g.docs.get(doc); fn(d); d.rev++; };
  g.outline = (doc) => g.docs.get(doc).tabs.map((t) => [t.title, ...t.paras.filter((p) => p.head).map((p) => p.text)]);
  g.heading = (text) => ({ text, style: 'HEADING_2', head: next('h.') });

  const server = http.createServer(async (req, res) => {
    const reply = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
    let raw = '';
    for await (const c of req) raw += c;
    const url = new URL(req.url, 'http://x');
    g.calls.push(req.method + ' ' + url.pathname + url.search);
    try {
      if (url.pathname === '/device') { const f = new URLSearchParams(raw); if (f.get('client_id') !== g.client) return reply(401, { error: 'invalid_client' }); g.codes++; g.scope = f.get('scope'); return reply(200, { device_code: 'dev' + g.codes, user_code: 'ABCD-EFGH', verification_url: 'https://www.google.com/device', expires_in: 1800, interval: g.interval ?? 0.02 }); }
      if (url.pathname === '/token') {
        const f = new URLSearchParams(raw);
        if (f.get('client_secret') !== g.secret) return reply(401, { error: 'invalid_client' });
        const token = next('access-'); g.tokens.add(token);
        if (f.get('grant_type') === 'refresh_token') return g.refreshOk ? reply(200, { access_token: token, expires_in: 3600 }) : reply(400, { error: 'invalid_grant' });
        if (g.approve === 'denied') return reply(403, { error: 'access_denied' });
        if (!g.approve) return reply(428, { error: 'authorization_pending' });
        return reply(200, { access_token: token, expires_in: 3600, refresh_token: 'refresh-1', scope: g.scope, token_type: 'Bearer', id_token: `x.${Buffer.from(JSON.stringify({ email: 'autorin@example.com' })).toString('base64url')}.y` });
      }
      // Only for trying things out by hand: writes as the author would
      if (url.pathname === '/author') { const a = JSON.parse(raw), id = a.doc || [...g.docs.keys()].at(-1); g.write(id, a.tab, a.heading, a.text); return reply(200, { doc: id, outline: g.outline(id) }); }
      if (url.pathname === '/revoke') return reply(200, {});
      if (!g.tokens.has((req.headers.authorization || '').replace('Bearer ', ''))) return reply(401, { error: { status: 'UNAUTHENTICATED' } });
      if (g.disabled) return reply(403, { error: { status: 'PERMISSION_DENIED', message: 'Google Docs API has not been used in project 1 before or it is disabled.', details: [{ reason: 'SERVICE_DISABLED' }] } });
      const body = raw ? JSON.parse(raw) : {};
      if (url.pathname === '/docs' && req.method === 'POST') { const d = { id: next('doc'), title: body.title, rev: 1, tabs: [{ id: 't.0', title: 'Tab 1', paras: [{ text: '', style: 'NORMAL_TEXT', head: '' }] }] }; g.docs.set(d.id, d); return reply(200, { documentId: d.id, title: d.title }); }
      const [, id, verb] = /^\/docs\/([^/:]+)(?::(\w+))?$/.exec(url.pathname) || [];
      const d = g.docs.get(id);
      if (!d) return reply(404, { error: { status: 'NOT_FOUND', message: 'Requested entity was not found.' } });
      if (verb === 'batchUpdate') {
        const want = body.writeControl?.targetRevisionId;
        if (want && !(Number(want.slice(4)) <= d.rev)) throw fail(400, 'unknown revision');
        const copy = structuredClone(d), replies = body.requests.map((r) => { const [k] = Object.keys(r); if (!does[k] || g.refuse === k) throw fail(400, 'unknown request ' + k); return does[k](copy, r[k]); });
        copy.rev++;
        g.docs.set(id, copy);
        return reply(200, { documentId: id, replies });
      }
      if (url.searchParams.get('fields') === 'revisionId') return reply(200, { revisionId: 'rev-' + d.rev });
      if (url.searchParams.get('includeTabsContent') !== 'true') throw fail(400, 'tabs missing');
      return reply(200, toJson(d));
    } catch (err) { if (!err.status) console.error(err); return reply(err.status || 500, { error: { status: 'INVALID_ARGUMENT', message: err.message } }); }
  });
  await new Promise((r) => { server.listen(port, '127.0.0.1', r); });
  const base = `http://127.0.0.1:${server.address().port}`;
  g.options = { clientId: 'id', clientSecret: 'secret', urls: { device: base + '/device', token: base + '/token', revoke: base + '/revoke', docs: base + '/docs' } };
  g.stop = () => new Promise((r) => { server.closeAllConnections(); server.close(r); });
  return g;
}
if (process.argv[1]?.endsWith('fake-google.js')) { const g = await fakeGoogle(Number(process.argv[2]) || 4600); console.log(JSON.stringify(g.options)); }
