// Writing mode: the text of a scene on the left, everything the author has to
// keep in mind for it on the right. The text field itself is in editor.js.

import { $, $$, fmtDate, html, LANG, noun, num, today, tr } from '../lib.js';
import { act, afterPointer, redraw } from '../shell.js';
import { icon } from '../icons.js';
import { STATUS } from '../schema.js';
import { beforeRead, canEdit, chapter, commit, db, emit, entity, expert, online, people, saveView, scene, setText, ui } from '../store.js';
import { S, firstName, mentions, missingFromScene, name, relationAt } from '../story.js';
import { area, face, options, pick, sceneNo, stitchOf } from '../parts.js';
import { freshen, googleLine } from '../google.js';
import { createEditor } from '../editor.js';
import { select } from '../inspector.js';
import { aiButton } from '../ai.js';
import { commentBox } from '../comments.js';

let root, editor = null, later = 0;

/** The scene shown in writing mode, with a sensible default. */
function current() {
  const { all, inChapter, chapters } = S();
  let s = scene(ui.write.scene);
  if (!s || !all.includes(s)) s = all.find((x) => ['draft', 'planned'].includes(x.status) && !x.words) || all[0];
  const c = s ? chapter(s.chapter) : chapters[0];
  if (s) ui.write = { chapter: s.chapter, scene: s.id };
  return { s, c, list: c ? inChapter.get(c.id) : [] };
}
const language = () => db.p.lang || LANG;
export const quoteStyle = () => db.p.quotes || (language() === 'en' ? 'english' : 'low');

/** How much there is, how much there should be, and what was written today. */
function counts(s, words = s.words) {
  const day = db.p.log.find((l) => l.date === today())?.words || 0, goal = db.p.goals.daily;
  // Numbers from before the app had an editor of its own, or from a text that is somewhere else
  const byHand = words === s.words && words > 0 && !db.p.texts[s.id], note = db.p.excerpt?.[s.id] ? tr('hier ein Ausschnitt') : byHand ? tr('von Hand eingetragen') : '';
  return html`<b>${num(words)}</b> ${noun(words, tr('Wort'), tr('Wörter'))}${s.target ? tr` von ${num(s.target)}` : ''}<i class="wbar" style="--p:${Math.min(100, (words / (s.target || words || 1)) * 100)}%"></i><span class="${note ? '' : 'today'}">${note || (goal ? tr`heute ${num(day)} von ${num(goal)}` : tr`heute ${num(day)}`)}</span>`;
}

/** Says who else has this text open. */
function company() {
  const others = people.here.filter((x) => x.sel === 'text:' + ui.write.scene).map((x) => x.name), el = $('.whint', root);
  if (el) redraw(el, others.length ? html`<p class="wother">${icon('pen-line')}${tr`${others.join(', ')} schreibt gerade auch an dieser Szene.`}</p>` : '');
}

function draw() {
  const box = root?.firstElementChild;
  if (!box) return;
  const { s, c, list } = current();
  const { all, chapters, chapterNo, no } = S();
  box.classList.toggle('none', !s);
  if (!s) { redraw($('.wnone', box), html`<h2>Noch keine Szene</h2><p>Der Schreibmodus zeigt dir neben dem Text alles, was für die Szene wichtig ist.</p><button type="button" class="btn main" data-act="new-scene">Szene anlegen</button>`); editor.destroy(); return; }
  const text = db.p.texts?.[s.id] || '', free = canEdit();
  const at = no.get(s.id);
  const next = all[all.indexOf(s) + 1];

  redraw($('.wnav', box), html`<select data-change="write-chapter" aria-label="Kapitel">${options(Object.fromEntries(chapters.map((x) => [x.id, tr`Kapitel ${chapterNo.get(x.id)}: ${x.title}`])), c.id)}</select><div class="wscenes" data-scroll="wscenes">${list.map((x) => html`<button type="button" class="chip" data-act="write-scene" data-id="${x.id}" aria-pressed="${String(x.id === s.id)}">${sceneNo(x)}. ${x.title}</button>`)}${free ? html`<button type="button" class="chip" data-act="new-scene" data-chapter="${c.id}" aria-label="Szene hinzufügen" title="Szene hinzufügen">${icon('plus')}</button>` : ''}</div>`);
  redraw($('.sheet > header', box), html`<div class="wtitle"><input class="title" style="--len:${s.title.length || 1}" data-bind="scene:${s.id}:title" value="${s.title}" aria-label="Titel der Szene" autocomplete="off"><p class="wcount" id="wcount">${counts(s)}</p></div>
    <div class="wtools" role="toolbar" aria-label="Schreiben">${free ? html`<button type="button" class="ib" data-act="text-format" data-kind="italic" aria-label="Kursiv" title="Kursiv (Strg I)">${icon('italic')}</button><button type="button" class="ib" data-act="text-format" data-kind="bold" aria-label="Fett" title="Fett (Strg B)">${icon('bold')}</button><button type="button" class="ib" data-act="text-format" data-kind="break" aria-label="Absatztrenner" title="Absatztrenner: drei Sternchen">${icon('asterisk')}</button>` : ''}
      ${online ? html`<button type="button" class="ib" data-act="texts" data-id="${s.id}" aria-label="Frühere Textstände" title="Frühere Textstände">${icon('history')}</button>` : ''}
      <button type="button" class="btn quiet calmbtn" data-act="calm">${icon('maximize-2')}Nur der Text</button><button type="button" class="btn quiet calmoff" data-act="calm">${icon('minimize-2')}Beenden</button></div>`);
  company();
  editor.show(s.id, text, { readOnly: !free, lang: language(), label: tr`Text der Szene „${s.title}“`, placeholder: free ? tr('Hier beginnt deine Szene.') : tr('Diese Szene hat noch keinen Text.') });
  redraw($('.wend', box), next ? html`<button type="button" class="btn quiet" data-act="write-scene" data-id="${next.id}" title="Strg Eingabe">${next.chapter === s.chapter ? tr`Nächste Szene: ${next.title}` : tr`Kapitel ${chapterNo.get(next.chapter)}: ${next.title}`}${icon('arrow-right')}</button>` : free ? html`<button type="button" class="btn quiet" data-act="new-scene" data-chapter="${c.id}">${icon('plus')}Neue Szene</button>` : '');
  redraw($('.sheet > footer', box), html`${googleLine(c, s)}<p class="wkeys">${free ? tr('Strg und Klick auf einen unterstrichenen Namen öffnet den Eintrag. *Sternchen* machen Text kursiv.') : tr('Ein Klick auf einen unterstrichenen Namen öffnet den Eintrag.')}</p>`);

  const place = entity(s.place), found = new Map();
  for (const m of mentions(text)) found.set(m.id, (found.get(m.id) || 0) + 1);
  const missing = missingFromScene(s);
  const cast = s.cast.map(entity).filter(Boolean);
  const between = db.p.relations.filter((r) => s.cast.includes(r.from) && s.cast.includes(r.to)).map((r) => ({ r, st: relationAt(r, at) })).filter((x) => x.st && !(x.r.kin && x.st.type === 'family' && x.r.kin === 'parent' && cast.length > 4));
  const plant = db.p.seeds.filter((x) => x.setup === s.id), pay = db.p.seeds.filter((x) => x.payoff === s.id);
  const stand = (e) => (e.arc || []).filter((x) => (no.get(x.scene) ?? 1e9) <= at).sort((a, b) => no.get(a.scene) - no.get(b.scene)).at(-1)?.text;
  redraw($('.mate', box), html`
        ${missing.length ? html`<section class="found"><h3>Im Text gefunden</h3>${missing.map((id) => html`<div class="miss">${face(entity(id), 'sm')}<p><b>${name(id)}</b> wird ${found.get(id) === 1 ? tr('einmal') : tr`${num(found.get(id))} Mal`} erwähnt.</p><button type="button" class="chip" data-act="text-present" data-id="${s.id}" data-x="${id}">Ist dabei</button><button type="button" class="chip" data-act="text-mentioned" data-id="${s.id}" data-x="${id}">Nur erwähnt</button></div>`)}</section>` : ''}
        <section><h3>Darum geht es</h3><dl>${[[tr('Ziel'), s.goal], [tr('Hindernis'), s.conflict], [tr('Ausgang'), s.outcome]].map(([k, v]) => (v ? html`<dt>${k}</dt><dd>${v}</dd>` : ''))}</dl>${s.goal || s.conflict || s.outcome ? '' : html`<p class="soft">${s.summary || tr('Noch nichts festgelegt.')}</p>`}<div class="wstat"><span class="sstat st-${s.status}">${pick(`scene:${s.id}:status`, Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.name])), s.status, undefined, tr('Stand'))}</span><button type="button" class="link" data-act="select" data-kind="scene" data-id="${s.id}">Szene bearbeiten</button></div>${text ? aiButton('summary', { id: s.id }, tr('Text auswerten')) : ''}</section>
        ${cast.length ? html`<section><h3>Wer im Raum ist</h3>${cast.map((e) => html`<button type="button" class="mrole" data-act="select" data-kind="entity" data-id="${e.id}">${face(e, 'md')}<span><b>${e.name}${s.pov === e.id ? html`<i class="tag">Perspektive</i>` : ''}</b>${stand(e) ? html`<small>${stand(e)}</small>` : ''}${e.voice ? html`<small class="voice">${e.voice}</small>` : ''}</span></button>`)}
          ${between.length ? html`<div class="rows">${between.map(({ r, st }) => html`<button type="button" class="row" data-act="select" data-kind="relation" data-id="${r.id}">${stitchOf(st.type, 34)}<span><b>${firstName(entity(r.from))} und ${firstName(entity(r.to))}</b><small>${st.label}</small></span></button>`)}</div>` : ''}</section>` : ''}
        ${place ? html`<section><h3>${place.name}</h3><p class="soft">${fmtDate(s.when, { weekday: true })}</p><dl>${[[tr('Stimmung'), place.mood], [tr('Sehen'), place.see], [tr('Hören'), place.hear], [tr('Riechen'), place.smell]].map(([k, v]) => (v ? html`<dt>${k}</dt><dd>${v}</dd>` : ''))}</dl>${place.see || place.hear || place.smell ? '' : html`<p>${place.summary}</p>`}</section>` : ''}
        ${expert() && (plant.length || pay.length) ? html`<section><h3>Nicht vergessen</h3><ul class="todo">${plant.map((x) => html`<li>${icon('sprout')}<span>Andeuten: <b>${x.title}</b></span></li>`)}${pay.map((x) => html`<li>${icon('check')}<span>Auflösen: <b>${x.title}</b></span></li>`)}</ul></section>` : ''}
        <section><h3>Notiz zur Szene</h3>${area(`scene:${s.id}:note`, s.note, { placeholder: tr('Was dir beim Schreiben einfällt') })}</section>
        ${commentBox('scene:' + s.id)}`);
}

/* --------------------------------------------------------------- writing */

function save(id, text, pasted) {
  commit('Text geschrieben', (p) => setText(p, id, text, { pasted }), { key: 'text:' + id, quiet: true });
  // The rest of the page follows in a pause, so that typing stays smooth
  clearTimeout(later);
  later = setTimeout(() => afterPointer(() => emit({ typing: true })), 700);
}
/** Shows the number of words while somebody types. */
function typed(words) { const s = scene(ui.write.scene), el = $('#wcount', root); if (s && el) el.innerHTML = String(counts(s, words)); }
function buttons() { const st = editor?.active() ? editor.state() : {}; for (const b of $$('.wtools [data-kind]', root)) if (b.dataset.kind !== 'break') b.setAttribute('aria-pressed', String(!!st[b.dataset.kind])); }

function calm(on) {
  document.body.classList.toggle('calm', on);
  if (on) editor?.focus(!editor.active());
}
function onKey(ev) { if (ev.key === 'Escape' && document.body.classList.contains('calm') && !document.querySelector('dialog[open]')) { ev.preventDefault(); calm(false); } }

act('calm', () => calm(!document.body.classList.contains('calm')));
act('text-format', ({ kind }) => { editor?.format(kind); buttons(); });
act('write-scene', ({ id }) => {
  const s = scene(id);
  if (!s) return;
  editor?.flush();
  ui.write = { chapter: s.chapter, scene: id };
  saveView();
  if (location.hash !== '#schreiben') return;
  emit({});
  $('.sheet', root).scrollTop = 0;
});
act('write-chapter', (d) => { const id = d.value || d.id; editor?.flush(); ui.write = { chapter: id, scene: S().inChapter.get(id)?.[0]?.id || '' }; saveView(); if (location.hash === '#schreiben') { emit({}); $('.sheet', root).scrollTop = 0; } });
act('text-present', (d) => commit('Besetzung ergänzen', () => { const s = scene(d.id), e = entity(d.x); const k = e.type === 'item' ? 'items' : 'cast'; s[k] = [...(s[k] || []), d.x]; }));
act('text-mentioned', (d) => commit('Erwähnung merken', () => { const s = scene(d.id); s.mentioned = [...(s.mentioned || []), d.x]; }));

// Clicking a button must not take the caret out of the text
document.addEventListener('mousedown', (ev) => { if (ev.target.closest?.('.wtools [data-kind]')) ev.preventDefault(); });

export default {
  title: tr('Schreibmodus'), flush: true, tools: () => '',
  here: company,
  /** What others see: which text somebody has open. */
  sel: () => (canEdit() && ui.write.scene ? 'text:' + ui.write.scene : ''),
  render(el) {
    root = el;
    el.innerHTML = '<div class="writer"><div class="empty wnone"></div><div class="wnav"></div><div class="desk"><article class="sheet" data-scroller><header></header><div class="whint"></div><div class="pagebox"></div><div class="wend"></div><footer class="soft"></footer></article><aside class="mate"></aside></div></div>';
    $('.mate', el).setAttribute('aria-label', tr('Begleiter zur Szene'));
    editor = createEditor($('.pagebox', el), {
      save, typed, quotes: quoteStyle,
      names: (text) => mentions(text).map((m) => ({ ...m, color: entity(m.id)?.color || '' })),
      open: (id) => select('entity', id),
      next: () => { const { all } = S(), n = all[all.indexOf(scene(ui.write.scene)) + 1]; if (n) { ui.write = { chapter: n.chapter, scene: n.id }; saveView(); emit({}); $('.sheet', root).scrollTop = 0; editor.focus(false); } },
    });
    beforeRead(() => editor?.flush());
    document.addEventListener('selectionchange', buttons);
    document.addEventListener('keydown', onKey);
    draw();
    freshen(current().c);
  },
  update: draw,
  destroy() {
    calm(false);
    clearTimeout(later);
    document.removeEventListener('selectionchange', buttons);
    document.removeEventListener('keydown', onKey);
    editor?.destroy();
    editor = null;
    beforeRead(null);
  },
};
