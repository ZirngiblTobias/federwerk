// The guided tour: points at the real controls, one after the other. What is
// highlighted stays usable, so people can try it right away.

import { $, clamp, html, tr } from './lib.js';
import { act, openDialog, run as trigger } from './shell.js';
import { icon } from './icons.js';
import { applies, chapterFor, chapterOf, GUIDE, moreOf } from './guide.js';
import { chooseStart } from './welcome.js';
import { edition } from './privacy.js';
import { db, emit, expert, me, openSample, prefs, setPrefs, ui } from './store.js';
import { S, ofType } from './story.js';
import { select } from './inspector.js';

let run = null;
export const about = () => ({ expert: expert(), edition: edition(), admin: me.admin });
export const stepsOf = (c) => (applies(c, about()) ? (c.steps || []).filter((s) => applies(s, about())) : []);
export const tourChapters = () => GUIDE.filter((c) => c.route && stepsOf(c).length);

/** Too little in this project to show anything with it. */
const sparse = () => !db.p.sample && (ofType('character').length < 2 || S().all.length < 2);
const lead = () => ofType('character').find((c) => c.role === 'lead') || ofType('character')[0];
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const narrow = () => innerWidth <= 980;

/** Opens what a step wants to talk about. */
function prepare(step) {
  if (step.open === 'text') {
    // A scene whose text is already there, best one with a hint to remember
    const list = S().all.filter((x) => db.p.texts?.[x.id]), s = list.find((x) => db.p.seeds.some((a) => a.setup === x.id || a.payoff === x.id)) || list[0];
    if (s && ui.write.scene !== s.id) ui.write = { chapter: s.chapter, scene: s.id };
    ui.sel = null;
    emit({});
    return;
  }
  const target = { lead: () => lead() && ['entity', lead().id], bond: () => { const r = db.p.relations.find((x) => x.phases?.length) || db.p.relations[0]; return r && ['relation', r.id]; }, scene: () => { const s = S().shown.find((x) => x.cast.length > 1 && x.goal) || S().shown[0]; return s && ['scene', s.id]; } }[step.open]?.();
  if (!target) { if (ui.sel) select(null); return; }
  if (ui.sel?.id !== target[1]) select(...target);
}
const routeOf = (chapter, step) => (step.path === 'sheet' ? (lead() ? `blatt-${lead().id}` : '') : chapter.route);

async function find(step) {
  if (!step.at) return null;
  for (let i = 0; i < 14; i++) { const el = $(step.at); if (el && el.getClientRects().length && !el.closest('[hidden]')) return el; await sleep(50); }
  return undefined;
}

/** Starts at the given chapters, or takes all that fit the mode. */
export async function startTour(ids = null) {
  const list = ids ? ids.map(chapterOf).filter((c) => c && stepsOf(c).length) : tourChapters();
  if (!list.length) return;
  if (sparse() && list.some((c) => !['start', 'projekt', 'einstellungen'].includes(c.id))) {
    const c = await chooseStart({ title: tr('Mit einem Beispiel?'), intro: html`<p>Dein Projekt ist noch fast leer. In einem Beispiel gibt es zu allem etwas zu sehen. Dein Projekt bleibt, wie es ist, du wechselst nachher einfach zurück.</p>`, modes: false, no: tr('Hier bleiben'), yes: tr('Beispiel öffnen') });
    if (!c) return;
    if (c.yes) await openSample(c.sample);
  }
  end();
  const box = document.createElement('div');
  box.className = 'tour';
  box.innerHTML = String(html`<i class="dim"></i><i class="dim"></i><i class="dim"></i><i class="dim"></i><div class="ring" hidden></div><div class="tcard" role="dialog" aria-label="Rundgang"></div>`);
  document.body.append(box);
  run = { steps: list.flatMap((c) => stepsOf(c).map((s, i, all) => ({ c, s, i, n: all.length }))), at: -1, box, el: null, turn: 0, from: location.hash };
  addEventListener('keydown', keys, true);
  follow();
  await go(0, 1);
}

export function end(done = false) {
  if (!run) return;
  removeEventListener('keydown', keys, true);
  cancelAnimationFrame(run.frame);
  run.box.remove();
  document.body.classList.remove('nav-open');
  run = null;
  if (done) openDialog(tr('Das war der Rundgang'), html`<p>Alles Gezeigte steht auch im Handbuch, und das Fragezeichen oben erklärt immer die Ansicht, in der du bist.</p>`, { cls: 'small', foot: html`<a class="btn quiet" href="#hilfe" data-close>Handbuch öffnen</a><button type="button" class="btn main" data-close autofocus>Loslegen</button>` });
}

async function go(to, dir) {
  const mine = ++run.turn;
  const finished = run.steps[run.at];
  if (dir > 0 && finished && finished.i === finished.n - 1) see(finished.c.id);
  if (to >= run.steps.length) { end(true); return; }
  if (to < 0) { if (run.at < 0) end(); return; }
  const { c, s } = run.steps[to], route = routeOf(c, s);
  if (route && decodeURIComponent(location.hash.slice(1)) !== route) { location.hash = route; for (let i = 0; i < 20 && document.body.dataset.route !== route; i++) await sleep(20); }
  if (run?.turn !== mine) return;
  prepare(s);
  await sleep(30);
  const el = route || !s.path ? await find(s) : undefined;
  if (run?.turn !== mine) return;
  // Not there, for example because this project has nothing of the kind
  if (el === undefined) { run.at = run.at < 0 ? -1 : run.at; await go(to + dir, dir); return; }
  run.at = to;
  run.el = el;
  document.body.classList.toggle('nav-open', !!el?.closest('.spine') && narrow());
  if (el && !el.closest('.canvas')) el.scrollIntoView({ block: 'center', inline: 'center' });
  draw();
}
const see = (id) => { if (!prefs.seen?.[id]) setPrefs({ seen: { ...prefs.seen, [id]: 1 } }); };

function draw() {
  const { c, s, i, n } = run.steps[run.at], last = run.at === run.steps.length - 1;
  const chapters = [...new Set(run.steps.map((x) => x.c))];
  const card = $('.tcard', run.box);
  card.innerHTML = String(html`<header><span>${chapters.length > 1 ? tr`${c.title}, ${chapters.indexOf(c) + 1} von ${chapters.length}` : c.title}</span><button type="button" class="ib sm" data-t="end" aria-label="Rundgang beenden">${icon('x')}</button></header>
    <h2>${s.title}</h2><p>${s.text}</p><div class="tprog" aria-hidden="true">${Array.from({ length: n }, (_, k) => html`<i class="${k <= i ? 'on' : ''}"></i>`)}</div>
    <footer>${run.at > 0 ? html`<button type="button" class="btn quiet" data-t="back">Zurück</button>` : ''}${chapters.length > 1 && !last ? html`<button type="button" class="link" data-t="skip">${chapters.indexOf(c) === chapters.length - 1 ? tr('Beenden') : tr('Nächster Bereich')}</button>` : ''}<button type="button" class="btn main" data-t="next">${last ? tr('Fertig') : tr('Weiter')}</button></footer>`);
  card.onclick = (ev) => {
    const t = ev.target.closest('[data-t]')?.dataset.t;
    if (t === 'end') end();
    if (t === 'next') go(run.at + 1, 1);
    if (t === 'back') go(run.at - 1, -1);
    if (t === 'skip') { const k = run.steps.findIndex((x, j) => j > run.at && x.c !== c); if (k < 0) end(); else go(k, 1); }
  };
  place(true);
  $('[data-t="next"]', card).focus({ preventScroll: true });
}

function keys(ev) {
  if (!run || document.querySelector('dialog[open]') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const field = ev.target.closest?.('input,textarea,select');
  if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(); return; }
  if (field) return;
  if (ev.key === 'ArrowRight') { ev.preventDefault(); ev.stopPropagation(); go(run.at + 1, 1); }
  if (ev.key === 'ArrowLeft') { ev.preventDefault(); ev.stopPropagation(); go(run.at - 1, -1); }
}

/** Keeps highlight and card in place while the page moves underneath. */
function follow() { if (!run) return; place(); run.frame = requestAnimationFrame(follow); }

function place(fresh = false) {
  const { box, el } = run, step = run.steps[run.at]?.s;
  if (!step) return;
  box.hidden = !!document.querySelector('dialog[open]');
  // The page may have redrawn the control
  const now = step.at && (!el || !el.isConnected) ? $(step.at) : el;
  if (now !== el) run.el = now;
  const r = now?.getBoundingClientRect(), W = innerWidth, H = innerHeight, pad = 6;
  const hole = r && r.width ? { l: clamp(r.left - pad, 0, W), t: clamp(r.top - pad, 0, H), r: clamp(r.right + pad, 0, W), b: clamp(r.bottom + pad, 0, H) } : null;
  const card = $('.tcard', box), cw = card.offsetWidth, ch = card.offsetHeight;
  const key = JSON.stringify([hole, W, H, cw, ch, step.title]);
  if (!fresh && key === run.key) return;
  run.key = key;
  const dims = box.querySelectorAll('.dim'), set = (d, l, t, w, h) => { d.style.cssText = `left:${l}px;top:${t}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px`; };
  const ring = $('.ring', box);
  ring.hidden = !hole;
  if (hole) {
    set(dims[0], 0, 0, W, hole.t); set(dims[1], 0, hole.b, W, H - hole.b); set(dims[2], 0, hole.t, hole.l, hole.b - hole.t); set(dims[3], hole.r, hole.t, W - hole.r, hole.b - hole.t);
    ring.style.cssText = `left:${hole.l}px;top:${hole.t}px;width:${hole.r - hole.l}px;height:${hole.b - hole.t}px`;
  } else { set(dims[0], 0, 0, W, H); for (const d of [...dims].slice(1)) set(d, 0, 0, 0, 0); }
  // A free spot for the card: beside, below or above
  const gap = 16, fit = (x, y) => x >= gap && y >= gap && x + cw <= W - gap && y + ch <= H - gap;
  let x = (W - cw) / 2, y = (H - ch) / 2;
  if (hole) {
    const midY = clamp((hole.t + hole.b - ch) / 2, gap, H - ch - gap), midX = clamp((hole.l + hole.r - cw) / 2, gap, W - cw - gap);
    const spots = W < 700 ? [[midX, hole.b + gap], [midX, hole.t - ch - gap]] : [[hole.r + gap, midY], [hole.l - cw - gap, midY], [midX, hole.b + gap], [midX, hole.t - ch - gap]];
    const free = spots.find(([a, b]) => fit(a, b));
    if (free) [x, y] = free; else {
      // No room next to it: the corner of a large area, or the edge of the window where the card hides least
      const right = Math.max(gap, W - cw - gap), low = Math.max(gap, H - ch - gap), corner = [clamp(hole.r - cw - 24, gap, right), clamp(hole.b - ch - 24, gap, low)];
      const hides = ([a, b]) => Math.max(0, Math.min(a + cw, hole.r) - Math.max(a, hole.l)) * Math.max(0, Math.min(b + ch, hole.b) - Math.max(b, hole.t));
      const best = [[midX, low], [midX, gap], [right, midY], [gap, midY], [right, low], [gap, low], [right, gap], [gap, gap]].reduce((m, c) => (hides(c) < hides(m) ? c : m));
      [x, y] = hides(best) < hides(corner) * 0.8 ? best : corner;
    }
  }
  card.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

/* ------------------------------------------------------------------- help */

/** The question mark: explains the view that is open. */
act('view-help', () => {
  const c = chapterFor(document.body.dataset.view === 'blatt' ? 'figuren' : document.body.dataset.view), steps = stepsOf(c);
  const { el, close } = openDialog(tr`Hilfe: ${c.title}`, html`<p class="lead">${c.lead}</p><dl class="helplist">${steps.map((s) => html`<dt>${s.title}</dt><dd>${s.text}</dd>`)}${moreOf(c, about()).map(([t, x]) => html`<dt>${t}</dt><dd>${x}</dd>`)}</dl>`,
    { foot: html`<a class="btn quiet" href="#hilfe-${c.id}" data-close>${icon('book-open')}Im Handbuch</a>${steps.length ? html`<button type="button" class="btn main" id="show-me">Zeig es mir</button>` : ''}` });
  $('#show-me', el)?.addEventListener('click', () => { close(); startTour([c.id]); });
});
act('tour', async (d) => {
  if (d.id) { startTour([d.id]); return; }
  const c = await chooseStart({ title: tr('Rundgang'), intro: html`<p>Er erklärt jede Einstellung direkt an ihrem Platz. Du kannst jederzeit abbrechen.</p>`, own: !db.p.sample && !sparse(), no: tr('Abbrechen'), yes: tr('Rundgang starten') });
  if (!c?.yes) return;
  trigger('mode', { value: c.mode, quiet: true });
  if (c.sample !== 'own') await openSample(c.sample);
  startTour();
});
act('tour-from', (d) => { const all = tourChapters().map((c) => c.id); startTour(all.slice(Math.max(0, all.indexOf(d.value || d.id)))); });
