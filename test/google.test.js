// Google Docs: sign-in and syncing against the stand-in server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diff } from '../public/js/diff.js';
import { emptyProject, sampleProject } from '../public/js/sample.js';
import { fakeGoogle } from './fake-google.js';
import { join, start } from './helpers.js';

const set = (p, v) => ({ o: 'set', p, v });
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

function novel() {
  const p = emptyProject('Testroman');
  const s = (id, chapter, title) => ({ id, chapter, title, when: '', place: '', pov: '', cast: [], items: [], threads: ['t1'], tension: 5, status: 'planned', words: 0, target: 1000, summary: '', mood: {} });
  p.chapters = [{ id: 'k1', book: 'b1', title: 'Ankunft', act: 1, target: 0, doc: null }, { id: 'k2', book: 'b1', title: 'Der Brief', act: 1, target: 0, doc: null }];
  p.scenes = [s('s1', 'k1', 'Am Hafen'), s('s2', 'k1', 'Der falsche Koffer'), s('s3', 'k2', 'Mitternacht')];
  return p;
}

async function world(t, project = novel()) {
  const g = await fakeGoogle(), s = await start({ google: g.options });
  t.after(async () => { await s.stop(); await g.stop(); });
  const c = s.client();
  c.user = (await c.setup()).data.user;
  const id = (await c.post('/projects', { project })).data.id;
  const w = {
    g, s, c, id,
    load: async () => (await c.get('/projects/' + id)).data.project,
    scene: async (x) => (await w.load()).scenes.find((y) => y.id === x),
    connect: async () => { await c.post('/google'); for (let i = 0; i < 60 && !(await c.get('/google')).data.connected; i++) await sleep(10); },
    create: async () => { const r = await c.post(`/projects/${id}/google/b1`); assert.equal(r.status, 201, JSON.stringify(r.data)); w.doc = [...g.docs.keys()].at(-1); return r.data; },
    sync: async (body = {}) => { const r = await c.post(`/projects/${id}/google/b1/sync`, body); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; },
  };
  return w;
}

test('signing in with a code', async (t) => {
  const { g, c } = await world(t);
  g.approve = false;
  const p = (await c.post('/google')).data;
  assert.deepEqual([p.configured, p.connected, p.pending.code, p.pending.url], [true, false, 'ABCD-EFGH', 'https://www.google.com/device']);
  assert.match(g.scope, /drive\.file$/);
  await sleep(80);
  assert.equal((await c.get('/google')).data.connected, false);
  g.approve = true;
  for (let i = 0; i < 40 && !(await c.get('/google')).data.connected; i++) await sleep(10);
  const done = (await c.get('/google')).data;
  assert.deepEqual([done.connected, done.email, done.pending], [true, 'autorin@example.com', null]);
  assert.equal((await c.del('/google')).data.connected, false);
});

test('a refused sign-in says so, a server without keys as well', async (t) => {
  const { g, c } = await world(t);
  g.approve = 'denied';
  await c.post('/google');
  await sleep(80);
  assert.match((await c.get('/google')).data.pending.error, /abgelehnt/);
  const bare = await start(); t.after(bare.stop);
  const b = bare.client();
  await b.setup();
  assert.equal((await b.get('/google')).data.configured, false);
  assert.equal((await b.post('/google')).status, 409);
});

test('the refresh token is stored encrypted', async (t) => {
  const w = await world(t);
  await w.connect();
  const row = w.s.parts.db.prepare('SELECT refresh FROM google_accounts').get();
  assert.ok(row.refresh.startsWith('v1.') && !row.refresh.includes('refresh-1'));
});

test('a new document gets a tab per chapter and a heading per scene', async (t) => {
  const w = await world(t);
  await w.connect();
  const { google } = await w.create();
  assert.deepEqual(w.g.outline(w.doc), [['1. Ankunft', 'Am Hafen', 'Der falsche Koffer'], ['2. Der Brief', 'Mitternacht']]);
  assert.equal(google[0].error, '');
  const p = await w.load();
  assert.equal(p.books[0].doc, `https://docs.google.com/document/d/${w.doc}/edit`);
  assert.equal(p.books[0].sync, true);
  assert.ok(p.chapters.every((x) => x.tab) && p.scenes.every((x) => x.heading));
  assert.equal(p.scenes.length, 3, 'no scene was added twice');
});

test('text comes back with word counts, status, the word log and earlier versions', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.write(w.doc, '1. Ankunft', 'Am Hafen', 'Sie stieg als Letzte aus.\n\nNiemand wartete.');
  const r = await w.sync();
  assert.deepEqual([r.changed, r.words], [true, 7]);
  let p = await w.load();
  assert.equal(p.texts.s1, 'Sie stieg als Letzte aus.\n\nNiemand wartete.');
  assert.deepEqual([p.scenes[0].words, p.scenes[0].status], [7, 'draft']);
  assert.deepEqual(p.log, [{ date: '2026-12-22', words: 7 }]);
  assert.equal((await w.sync()).changed, false);
  w.s.clock.t += 30 * 60000;
  w.g.write(w.doc, '1. Ankunft', 'Am Hafen', 'Sie stieg aus.');
  await w.sync();
  p = await w.load();
  assert.equal(p.scenes[0].words, 3);
  assert.deepEqual(p.log, [{ date: '2026-12-22', words: 7 }], 'deleting words does not count against the day');
  const { texts } = (await w.c.get(`/projects/${w.id}/texts/s1`)).data;
  assert.deepEqual(texts.map((x) => x.words), [3, 7]);
  assert.match((await w.c.get(`/projects/${w.id}/texts/s1/${texts[1].id}`)).data.text, /Niemand/);
});

test('new scenes and chapters appear in the document, between the right headings', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.write(w.doc, '1. Ankunft', 'Am Hafen', 'Text eins.');
  w.g.write(w.doc, '1. Ankunft', 'Der falsche Koffer', 'Text zwei.');
  const p = await w.load(), s = (id, chapter, title) => ({ ...structuredClone(p.scenes[0]), id, chapter, title, words: 0, heading: '' });
  await w.c.ops(w.id, [
    set(['scenes', '#n0'], s('n0', 'k1', 'Ganz am Anfang')), set(['scenes', '#n1'], s('n1', 'k1', 'Dazwischen')), set(['scenes', '#n2'], s('n2', 'k1', 'Noch eine')), set(['scenes', '#n3'], s('n3', 'k1', 'Am Ende')),
    set(['chapters', '#k9'], { id: 'k9', book: 'b1', title: 'Eingeschoben', act: 1, target: 0 }), { o: 'order', p: ['chapters'], v: ['k1', 'k9', 'k2'] },
    { o: 'order', p: ['scenes'], v: ['n0', 's1', 'n1', 'n2', 's2', 'n3', 's3'] },
  ]);
  await w.sync();
  assert.deepEqual(w.g.outline(w.doc), [['1. Ankunft', 'Ganz am Anfang', 'Am Hafen', 'Dazwischen', 'Noch eine', 'Der falsche Koffer', 'Am Ende'], ['2. Eingeschoben'], ['3. Der Brief', 'Mitternacht']]);
  const after = await w.load();
  assert.equal(after.scenes.length, 7);
  assert.equal(after.texts.s1, 'Text eins.');
  assert.equal(after.texts.s2, 'Text zwei.');
  assert.deepEqual([after.texts.n0, after.texts.n1], [undefined, undefined]);
  // The ids still belong to the right scenes
  w.g.write(w.doc, '1. Ankunft', 'Ganz am Anfang', 'Neu.');
  await w.sync();
  assert.equal((await w.load()).texts.n0, 'Neu.');
  assert.equal((await w.load()).texts.s1, 'Text eins.');
});

test('titles follow whoever changed them last', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  await w.c.ops(w.id, [set(['scenes', '#s2', 'title'], 'Ein Koffer voller Uhren und noch viel mehr'), set(['chapters', '#k2', 'title'], 'Post')]);
  w.g.edit(w.doc, (d) => { d.tabs[0].paras.find((p) => p.text === 'Am Hafen').text = 'Kai drei'; d.tabs[0].title = 'Heimkehr'; });
  await w.sync();
  assert.deepEqual(w.g.outline(w.doc).map((x) => x.slice(1)), [['Kai drei', 'Ein Koffer voller Uhren und noch viel mehr'], ['Mitternacht']]);
  const p = await w.load();
  assert.equal(p.scenes[0].title, 'Kai drei');
  assert.equal(p.chapters[0].title, 'Heimkehr');
  await w.sync({ force: true });
  assert.deepEqual(w.g.outline(w.doc).map((x) => x[0]), ['1. Heimkehr', '2. Post']);
  assert.equal((await w.load()).chapters[0].title, 'Heimkehr');
});

test('scenes started in the document appear in Federwerk', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.edit(w.doc, (d) => { const { paras } = d.tabs[0]; paras.splice(paras.findIndex((p) => p.text === 'Der falsche Koffer'), 0, w.g.heading('Im Regen'), { text: 'Es goss.', style: 'NORMAL_TEXT', head: '' }); });
  await w.sync();
  const p = await w.load(), titles = p.scenes.filter((s) => s.chapter === 'k1').map((s) => s.title);
  assert.deepEqual(titles, ['Am Hafen', 'Im Regen', 'Der falsche Koffer']);
  assert.equal(p.scenes[1].words, 2);
  await w.sync({ force: true });
  assert.equal((await w.load()).scenes.length, 4);
});

test('text is never deleted: lost headings are reported and can be put back with their text', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.write(w.doc, '1. Ankunft', 'Am Hafen', 'Sie stieg aus.\n\nEs regnete.');
  await w.sync();
  w.g.edit(w.doc, (d) => { const { paras } = d.tabs[0]; const i = paras.findIndex((p) => p.text === 'Am Hafen'); paras.splice(i, paras.findIndex((p) => p.text === 'Der falsche Koffer') - i); });
  let { google } = await w.sync();
  assert.deepEqual(google[0].lost, ['s1']);
  assert.equal((await w.load()).texts.s1, 'Sie stieg aus.\n\nEs regnete.', 'Federwerk keeps the last text');
  ({ google } = await w.sync({ again: ['s1'] }));
  assert.deepEqual(google[0].lost, []);
  assert.deepEqual(w.g.outline(w.doc)[0], ['1. Ankunft', 'Am Hafen', 'Der falsche Koffer']);
  assert.deepEqual(w.g.docs.get(w.doc).tabs[0].paras.slice(0, 3).map((p) => p.text), ['Am Hafen', 'Sie stieg aus.', 'Es regnete.']);
  assert.equal((await w.load()).scenes.length, 3);
});

test('rearranging in the document is followed, a conflict is only reported', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  const swap = (d) => { const { paras } = d.tabs[0], i = paras.findIndex((p) => p.text === 'Der falsche Koffer'); const tail = paras.splice(i); paras.unshift(...tail); };
  w.g.edit(w.doc, swap);
  await w.sync();
  assert.deepEqual((await w.load()).scenes.map((s) => s.id), ['s2', 's1', 's3']);
  await w.c.ops(w.id, [{ o: 'order', p: ['scenes'], v: ['s1', 's2', 's3'] }]);
  const { google } = await w.sync();
  assert.deepEqual(google[0].order, ['k1']);
  assert.deepEqual(w.g.outline(w.doc)[0].slice(1), ['Der falsche Koffer', 'Am Hafen'], 'text is not moved');
  assert.deepEqual((await w.load()).scenes.map((s) => s.id), ['s1', 's2', 's3']);
});

test('moving a scene to another chapter in the document', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.write(w.doc, '1. Ankunft', 'Der falsche Koffer', 'Er war leer.');
  await w.sync();
  // Cut and paste gives the heading a new id
  w.g.edit(w.doc, (d) => { const { paras } = d.tabs[0], i = paras.findIndex((p) => p.text === 'Der falsche Koffer'); const cut = paras.splice(i); cut[0].head = 'h.neu'; if (!paras.length) paras.push({ text: '', style: 'NORMAL_TEXT', head: '' }); d.tabs[1].paras.push(...cut); });
  await w.sync();
  const p = await w.load();
  assert.equal(p.scenes.length, 3);
  assert.equal(p.scenes.find((s) => s.id === 's2').chapter, 'k2');
  assert.equal(p.texts.s2, 'Er war leer.');
});

test('writing in Federwerk and in the document at once loses nothing', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.write(w.doc, '2. Der Brief', 'Mitternacht', 'Zwölf Schläge.');
  const [a, b] = await Promise.all([w.sync(), w.c.ops(w.id, [set(['scenes', '#s3', 'summary'], 'Die Uhr schlägt.')])]);
  assert.equal(b.status, 200);
  assert.equal(a.words, 2);
  const s = await w.scene('s3');
  assert.deepEqual([s.summary, s.words], ['Die Uhr schlägt.', 2]);
});

test('problems with Google are explained in plain words', async (t) => {
  const w = await world(t);
  assert.equal((await w.c.post(`/projects/${w.id}/google/b1`)).status, 502, 'not connected yet');
  await w.connect(); await w.create();
  w.g.disabled = true;
  let r = await w.c.post(`/projects/${w.id}/google/b1/sync`);
  assert.equal(r.status, 502);
  assert.match(r.data.error, /nicht eingeschaltet/);
  assert.match((await w.c.get('/projects/' + w.id)).data.google[0].error, /nicht eingeschaltet/);
  w.g.disabled = false;
  await w.sync();
  assert.equal((await w.c.get('/projects/' + w.id)).data.google[0].error, '');
  w.g.docs.delete(w.doc);
  assert.match((await w.c.post(`/projects/${w.id}/google/b1/sync`, { force: true })).data.error, /Papierkorb/);
  // The refresh token has expired
  w.g.tokens.clear(); w.g.refreshOk = false; w.s.clock.t += 2 * 3600000;
  r = await w.c.post(`/projects/${w.id}/google/b1/sync`, { force: true });
  assert.match(r.data.error, /abgelaufen/);
  assert.match((await w.c.get('/google')).data.error, /abgelaufen/);
  assert.deepEqual(w.s.errors, []);
});

test('readers may ask for a sync, but not create or cut documents', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  const leser = await join(w.c, w.id, 'reader', 'Lena');
  assert.equal((await leser.post(`/projects/${w.id}/google/b1/sync`)).status, 200);
  assert.equal((await leser.del(`/projects/${w.id}/google/b1`)).status, 403);
  assert.equal((await w.c.del(`/projects/${w.id}/google/b1`)).status, 200);
  const p = await w.load();
  assert.equal(p.books[0].sync, undefined);
  assert.ok(p.books[0].doc, 'the link stays');
  assert.equal((await leser.post(`/projects/${w.id}/google/b1`)).status, 403);
});

test('the sample novel with 26 scenes survives being put into a document', async (t) => {
  const w = await world(t, sampleProject());
  const before = await w.load();
  await w.connect(); await w.create();
  await w.sync({ force: true });
  const p = await w.load();
  assert.deepEqual(p.scenes.map((s) => [s.id, s.title, s.words]), before.scenes.map((s) => [s.id, s.title, s.words]));
  assert.equal(p.texts.s06, before.texts.s06);
  assert.equal(w.g.outline(w.doc).length, 12);
});

/* --------------------------------------------- writing on both sides */

/** Writes a text in Federwerk, as the editor does. */
async function type(w, scene, text) {
  const { data: { project, rev } } = await w.c.get('/projects/' + w.id), next = structuredClone(project);
  if (text) next.texts[scene] = text; else delete next.texts[scene];
  const ops = diff(project, next);
  if (!ops.length) return;
  const r = await w.c.ops(w.id, ops, { rev, label: 'Text geschrieben' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
}
const paras = (w, tab = 0) => w.g.docs.get(w.doc).tabs[tab].paras;

test('text written in Federwerk arrives in the document, with italic and bold', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  await type(w, 's1', 'Sie stieg *leise* aus.\n\n„**Nein**“, sagte er.\nOder ja.\n\n***\n\nSpäter.');
  const r = await w.sync();
  assert.equal(r.changed, true);
  assert.equal(r.words, 0, 'words written here were counted here');
  assert.equal(w.g.read(w.doc, 'Am Hafen'), 'Sie stieg *leise* aus.\n„**Nein**“, sagte er.\u000bOder ja.\n***\nSpäter.');
  assert.equal(w.g.read(w.doc, 'Der falsche Koffer'), '');
  assert.equal((await w.load()).texts.s1, 'Sie stieg *leise* aus.\n\n„**Nein**“, sagte er.\nOder ja.\n\n***\n\nSpäter.');
  assert.equal((await w.sync()).changed, false);
  // A small correction touches only this word
  const before = paras(w).map((p) => p.text);
  await type(w, 's1', 'Sie stieg *laut* aus.\n\n„**Nein**“, sagte er.\nOder ja.\n\n***\n\nSpäter.');
  w.g.calls.length = 0;
  await w.sync();
  assert.deepEqual(paras(w).map((p) => p.text), before.map((x) => x.replace('leise', 'laut')));
  assert.equal(w.g.read(w.doc, 'Am Hafen').split('\n')[0], 'Sie stieg *laut* aus.');
  assert.deepEqual(paras(w).filter((p) => p.head).map((p) => p.text), ['Am Hafen', 'Der falsche Koffer']);
});

test('both sides write at the same time: different paragraphs are joined', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.write(w.doc, '1. Ankunft', 'Am Hafen', 'Eins.\nZwei.\nDrei.');
  await w.sync();
  await type(w, 's1', 'Eins, neu in Federwerk.\n\nZwei.\n\nDrei.');
  w.g.write(w.doc, '1. Ankunft', 'Am Hafen', 'Eins.\nZwei.\nDrei, neu im Dokument.\nVier.');
  await w.sync();
  assert.equal((await w.load()).texts.s1, 'Eins, neu in Federwerk.\n\nZwei.\n\nDrei, neu im Dokument.\n\nVier.');
  assert.equal(w.g.read(w.doc, 'Am Hafen'), 'Eins, neu in Federwerk.\nZwei.\nDrei, neu im Dokument.\nVier.');
  assert.deepEqual((await w.c.get('/projects/' + w.id)).data.google[0].clash, []);
});

test('both sides changed the same words: the document counts, the other version is kept', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.write(w.doc, '1. Ankunft', 'Am Hafen', 'Der Himmel war grau.\nEnde.');
  await w.sync();
  await type(w, 's1', 'Der Himmel war rot.\n\nEnde.');
  w.g.write(w.doc, '1. Ankunft', 'Am Hafen', 'Der Himmel war blau.\nEnde.');
  const r = await w.sync();
  assert.deepEqual(r.google[0].clash, ['s1']);
  assert.equal((await w.load()).texts.s1, 'Der Himmel war blau.\n\nEnde.');
  const { texts } = (await w.c.get(`/projects/${w.id}/texts/s1`)).data;
  const old = await Promise.all(texts.filter((x) => x.id).map(async (x) => (await w.c.get(`/projects/${w.id}/texts/s1/${x.id}`)).data.text));
  assert.ok(old.includes('Der Himmel war rot.\n\nEnde.'), JSON.stringify(old));
  assert.deepEqual((await w.c.post(`/projects/${w.id}/google/b1/sync`, { seen: ['s1'] })).data.google[0].clash, []);
});

test('text comes to Google by itself a moment after writing', async (t) => {
  const g = await fakeGoogle(), s = await start({ google: g.options, syncSoon: 30 });
  t.after(async () => { await s.stop(); await g.stop(); });
  const c = s.client();
  await c.setup();
  const id = (await c.post('/projects', { project: novel() })).data.id, w = { g, s, c, id };
  await c.post('/google'); for (let i = 0; i < 60 && !(await c.get('/google')).data.connected; i++) await sleep(10);
  await c.post(`/projects/${id}/google/b1`); w.doc = [...g.docs.keys()].at(-1);
  await type(w, 's3', 'Von allein.');
  for (let i = 0; i < 60 && g.read(w.doc, 'Mitternacht') !== 'Von allein.'; i++) await sleep(20);
  assert.equal(g.read(w.doc, 'Mitternacht'), 'Von allein.');
  assert.deepEqual(s.errors, []);
});

test('paragraphs come and go without touching what is around them', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.write(w.doc, '1. Ankunft', 'Der falsche Koffer', '\tEingerückt.\n\nMit Leerzeile.\n\nLetzter.');
  await w.sync();
  assert.equal((await w.load()).texts.s2, 'Eingerückt.\n\nMit Leerzeile.\n\nLetzter.');
  await type(w, 's2', 'Eingerückt!\n\nNeu dazwischen.\n\nMit Leerzeile.\n\nLetzter.');
  await w.sync();
  assert.equal(w.g.read(w.doc, 'Der falsche Koffer'), '\tEingerückt!\n\nNeu dazwischen.\n\nMit Leerzeile.\n\nLetzter.', 'keeps tab and empty lines');
  await type(w, 's2', 'Mit Leerzeile.');
  await w.sync();
  assert.equal(w.g.read(w.doc, 'Der falsche Koffer').trim(), 'Mit Leerzeile.');
  await type(w, 's2', '');
  await w.sync();
  assert.equal(w.g.read(w.doc, 'Der falsche Koffer').trim(), '');
  assert.equal((await w.load()).texts.s2, undefined);
  assert.deepEqual(w.g.outline(w.doc), [['1. Ankunft', 'Am Hafen', 'Der falsche Koffer'], ['2. Der Brief', 'Mitternacht']]);
});

test('a refusal by Google loses nothing and does not stop the other direction', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  w.g.write(w.doc, '1. Ankunft', 'Am Hafen', 'Alt.');
  await w.sync();
  await type(w, 's1', 'Neu in Federwerk.');
  w.g.write(w.doc, '2. Der Brief', 'Mitternacht', 'Neu im Dokument.');
  w.g.refuse = 'insertText';
  const r = await w.c.post(`/projects/${w.id}/google/b1/sync`, {});
  assert.equal(r.status, 502);
  const p = await w.load();
  assert.equal(p.texts.s1, 'Neu in Federwerk.');
  assert.equal(p.texts.s3, 'Neu im Dokument.');
  w.g.refuse = '';
  await w.sync();
  assert.equal(w.g.read(w.doc, 'Am Hafen'), 'Neu in Federwerk.');
  assert.equal((await w.load()).texts.s1, 'Neu in Federwerk.');
});

test('hundreds of random edits on both sides end with the same text', async (t) => {
  const w = await world(t);
  await w.connect(); await w.create();
  const pick = (n) => Math.floor(Math.random() * n), words = ['Meer', '*Wind*', '**laut**', 'und', 'sie', 'ging', '„Ja“', '🌊', 'heim'];
  const par = () => Array.from({ length: 1 + pick(6) }, () => words[pick(words.length)]).join(' ');
  const mutate = (list) => { for (let i = 0; i <= pick(3); i++) { const at = pick(list.length + 1); [() => list.splice(at, 0, par()), () => list.length && list.splice(Math.min(at, list.length - 1), 1), () => { if (list.length) { const j = Math.min(at, list.length - 1); list[j] = `${list[j]} ${words[pick(words.length)]}`; } }, () => { if (list.length) { const j = Math.min(at, list.length - 1); list[j] = par() + ' ' + list[j]; } }][pick(4)](); } return list; };
  const plain = (x) => x.replace(/\*/g, '');
  const heads = { s1: 'Am Hafen', s2: 'Der falsche Koffer', s3: 'Mitternacht' };
  for (let round = 0; round < 120; round++) {
    const p = await w.load();
    for (const id of Object.keys(heads)) {
      const now = (p.texts[id] || '').split('\n\n').filter(Boolean);
      if (pick(3)) await type(w, id, mutate([...now]).join('\n\n'));
      if (!pick(3)) w.g.write(w.doc, id === 's3' ? '2. Der Brief' : '1. Ankunft', heads[id], mutate(now.map(plain)).map(plain).join('\n'));
    }
    await w.sync();
    const q = await w.load();
    for (const [id, head] of Object.entries(heads)) assert.equal(w.g.read(w.doc, head).split('\n').filter((x) => x.trim()).join('\n\n'), q.texts[id] || '', `round ${round}, ${id}`);
    assert.deepEqual(w.g.outline(w.doc), [['1. Ankunft', 'Am Hafen', 'Der falsche Koffer'], ['2. Der Brief', 'Mitternacht']]);
    assert.equal((await w.sync()).changed, false);
  }
});
