// What happened in a project, and earlier states to go back to.

import { $, $$, ago, countWords, html, plural, tr, trLabel } from './lib.js';
import { plain, toHtml } from './prose.js';
import { act, ask, openDialog, toast } from './shell.js';
import { icon } from './icons.js';
import { commit, db, flush, me, online, scene, setText } from './store.js';
import { get, post } from './api.js';

export const historySection = () => (online ? html`<section><h2>Verlauf und Zwischenstände</h2><p class="soft">Federwerk legt jeden Tag von allein einen Zwischenstand zurück. Vor großen Umbauten kannst du selbst einen sichern.</p><div class="btnrow">${me.role === 'reader' ? '' : html`<button type="button" class="btn quiet" data-act="version-new">${icon('bookmark-plus')}Zwischenstand sichern</button>`}<button type="button" class="btn quiet" data-act="history">${icon('history')}Verlauf ansehen</button></div></section>` : '');

const base = () => `projects/${db.p.id}`;

act('version-new', () => {
  const { el, close } = openDialog(tr('Zwischenstand sichern'), html`<form id="v-form"><label class="field"><span>Name</span><input name="name" required maxlength="120" placeholder="zum Beispiel: vor dem neuen Ende" autofocus autocomplete="off"></label></form>`, { cls: 'small', foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="submit" form="v-form" class="btn main">Zwischenstand sichern</button>` });
  $('#v-form', el).addEventListener('submit', async (ev) => { ev.preventDefault(); try { await post(base() + '/versions', { name: ev.target.elements.name.value }); close(); toast(tr('Zwischenstand gesichert.')); } catch (err) { toast(err.message); } });
});

act('history', async () => {
  let d;
  try { d = await get(base() + '/history'); } catch (err) { toast(err.message); return; }
  // Runs of changes by one person within an hour become one line
  const groups = (list) => { const out = []; for (const c of list) { const g = out.at(-1); if (g && g.who === c.who && Date.parse(g.from) - Date.parse(c.at) < 3600000) { g.from = c.at; g.n++; if (!g.labels.includes(c.label)) g.labels.push(c.label); } else out.push({ who: c.who, at: c.at, from: c.at, n: 1, labels: [c.label] }); } return out; };
  const rows = (list) => groups(list).map((g) => html`<li><b>${g.who}</b><small class="soft">${ago(g.at)}</small><p>${g.labels.slice(0, 5).map(trLabel).join(', ')}${g.labels.length > 5 ? tr(' und mehr') : ''}</p></li>`);
  const { el, close } = openDialog(tr('Verlauf und Zwischenstände'), html`<h3>Zwischenstände</h3>${d.versions.length ? html`<ul class="vers">${d.versions.map((v) => html`<li><span class="hic">${icon(v.auto ? 'clock-3' : 'bookmark-plus')}</span><div class="grow"><b>${v.name || tr('Automatisch gesichert')}</b><small class="soft">${ago(v.at)}${v.auto ? '' : `, ${v.who}`}</small></div>${me.role === 'owner' ? html`<button type="button" class="btn quiet" data-back="${v.id}" data-name="${v.name || ago(v.at)}">Zurückholen</button>` : ''}</li>`)}</ul>` : html`<p class="soft">Noch keiner. Der erste entsteht mit der nächsten Änderung.</p>`}
    <h3>Änderungen</h3><ul class="log">${rows(d.changes)}</ul>${d.changes.length === 60 ? html`<button type="button" class="btn quiet" id="log-more">Ältere anzeigen</button>` : d.changes.length ? '' : html`<p class="soft">Noch keine Änderung.</p>`}`, { cls: 'wide' });
  $$('[data-back]', el).forEach((b) => b.addEventListener('click', async () => {
    if (!(await ask({ title: tr`Zwischenstand „${b.dataset.name}“ zurückholen?`, text: tr('Der jetzige Stand wird vorher gesichert, du kannst also zurück. Kommentare und deine Texte bleiben, wie sie sind.'), yes: tr('Zurückholen') }))) return;
    try { await post(`${base()}/versions/${b.dataset.back}/restore`); close(); toast(tr('Der frühere Stand ist wieder da.')); } catch (err) { toast(err.message); }
  }));
  $('#log-more', el)?.addEventListener('click', async (ev) => { const more = await get(`${base()}/history?before=${d.changes.at(-1).rev}`).catch(() => null); if (!more) return; d.changes = more.changes; $('.log', el).insertAdjacentHTML('beforeend', rows(more.changes).join('')); if (more.changes.length < 60) ev.target.remove(); });
});

/** Earlier states of one scene's text. */
act('texts', async ({ id }) => {
  const s = scene(id);
  let list;
  try { await flush(); ({ texts: list } = await get(`${base()}/texts/${id}`)); } catch (err) { toast(err.message); return; }
  const free = me.role !== 'reader';
  const { el, close } = openDialog(tr`Textstände: ${s.title}`, list.length ? html`<div class="texts"><ul>${list.map((t, i) => html`<li><button type="button" data-text="${t.id}" aria-pressed="${String(!i)}"><b>${t.id ? ago(t.at) : tr('Jetzt')}</b><small>${plural(t.words, tr('Wort'), tr('Wörter'))}</small></button></li>`)}</ul><div class="textview"><div class="prose"></div><div class="btnrow"><button type="button" class="btn quiet" id="t-copy">${icon('copy')}Text kopieren</button>${free ? html`<button type="button" class="btn main" id="t-back">${icon('rotate-ccw')}Diese Fassung zurückholen</button>` : ''}</div></div></div><p class="soft">Federwerk hebt etwa alle zwanzig Minuten eine Fassung auf, und immer eine, bevor viel gelöscht wird.</p>` : html`<p>Sobald du an dieser Szene schreibst, hebt Federwerk hier frühere Fassungen auf.</p>`, { cls: 'wide' });
  if (!list.length) return;
  let text = '', shown = 0;
  const show = async (t) => { shown = Number(t); text = (await get(`${base()}/texts/${id}/${t}`)).text; $('.prose', el).innerHTML = toHtml(text); $('.prose', el).scrollTop = 0; if (free) $('#t-back', el).hidden = !shown; };
  el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-text]'); if (!b) return; $$('[data-text]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); show(b.dataset.text).catch((err) => toast(err.message)); });
  $('#t-copy', el).addEventListener('click', async () => { try { await navigator.clipboard.writeText(plain(text)); toast(tr('Text kopiert.')); } catch { toast(tr('Kopieren ist hier nicht möglich.')); } });
  // pasted: bringing back old words is not writing
  $('#t-back', el)?.addEventListener('click', () => { commit('Früheren Text zurückgeholt', (p) => setText(p, id, text, { pasted: countWords(text) - countWords(p.texts[id]) })); close(); toast(tr('Die frühere Fassung ist wieder da. Die andere bleibt unter den Textständen.')); });
  show(list[0].id).catch((err) => toast(err.message));
});
