// Optional writing help. It asks a language model about the project and offers
// what comes back; nothing is taken over without a click. On a server the
// request goes through /api/projects/:id/ai, in the demo to the page's host.

import { $, $$, html, num, plural, raw, short, tr, uid } from './lib.js';
import { act, ask as confirm, openDialog, toast } from './shell.js';
import { icon } from './icons.js';
import { FIELDS, INTERVIEW, RELATIONS, ROLES, STATUS, TYPES } from './schema.js';
import { commit, db, emit, entity, expert, me, online, prefs, scene, server } from './store.js';
import { S, clockIndex, firstName, fmt, name, ofType, other, relationAt, relationText, relationsOf } from './story.js';
import { face, field } from './parts.js';
import { post } from './api.js';

let host = null; // the demo's way to ask, once the page offers it
if (!online) Promise.resolve(window.claude?.use?.('sample')).then((f) => { if (f) { host = f; emit({}); } }).catch(() => { /* no help in this view */ });

export const aiPossible = () => (online ? !!server.ai : !!host);
/** Also true while the page's host has not answered yet, so that no promise is made too early. */
export const aiMaybe = () => aiPossible() || (!online && !!window.claude?.use);
export const aiReady = () => aiPossible() && prefs.ai !== false;
export const aiButton = (task, data, label, cls = 'btn quiet wide') => (aiReady() ? html`<button type="button" class="${cls} ai" data-act="ai-open" data-task="${task}" data-id="${data.id || ''}">${icon({ talk: 'message-circle', ideas: 'lightbulb', check: 'clipboard-check', fill: 'pencil', summary: 'scroll-text' }[task] || 'message-circle')}${label}</button>` : '');

/* ------------------------------------------------------------ asking */

async function request({ system, messages, signal, onText }) {
  if (online) return (await post(`projects/${db.p.id}/ai`, { system, messages }, { signal })).text;
  try { return (await host([{ role: 'user', content: system }, ...messages], { cache: false, signal, onText: ({ text }) => onText?.(text) })).text; } catch (err) {
    if (err?.code === 'cancelled') throw new DOMException('', 'AbortError');
    if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled'].includes(err?.code)) { host = null; emit({}); }
    throw new Error({ not_granted: tr('Ohne deine Zustimmung bleibt die KI-Hilfe aus.'), rate_limited: tr('Das war gerade zu viel. Versuch es später noch einmal.'), refused: tr('Darauf möchte die KI nicht antworten. Formuliere die Frage anders.') }[err?.code] || tr('Die KI hat gerade nicht geantwortet. Versuch es noch einmal.'));
  }
}

/** Reads JSON even when the model wraps it in words. */
function parse(text) {
  const body = /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1] || text;
  const from = Math.min(...['[', '{'].map((c) => { const i = body.indexOf(c); return i < 0 ? Infinity : i; })), to = Math.max(body.lastIndexOf(']'), body.lastIndexOf('}'));
  try { return JSON.parse(body.slice(from, to + 1)); } catch { throw new Error(tr('Die Antwort war nicht zu gebrauchen. Versuch es noch einmal.')); }
}

/** The first use in a project needs the owner's yes. */
async function allowed() {
  if (!online || db.p.ai) return true;
  if (me.role !== 'owner') { toast(tr('Die KI-Hilfe ist für dieses Projekt ausgeschaltet. Einschalten kann sie, wem das Projekt gehört.')); return false; }
  const yes = await confirm({ title: tr('KI-Hilfe für dieses Projekt einschalten?'), text: tr`Wenn du etwas fragst, schickt Federwerk die passenden Teile deines Projekts an ${server.aiHost} (Modell ${server.aiModel}): Figurenblätter und Zusammenfassungen, zum Zusammenfassen auch den Text der Szene. Von allein wird nie etwas geschickt.`, yes: tr('Einschalten') });
  if (yes) { commit('KI-Hilfe einschalten', (p) => { p.ai = true; }); await new Promise((r) => { setTimeout(r, 900); }); }
  return yes;
}

/* ---------------------------------------------------- what the model reads */

const sheet = (e) => [`${e.name} (${TYPES[e.type].one}${e.type === 'character' ? ', ' + ROLES[e.role || 'extra'].name : ''})`, e.summary, ...FIELDS[e.type].flatMap((g) => g.fields).filter((f) => f.key !== 'role' && e[f.key] && f.kind !== 'select').map((f) => `${f.label}: ${f.kind === 'place' ? name(e[f.key]) : f.kind === 'date' ? fmt(e[f.key]) : e[f.key]}`)].filter(Boolean).join('\n');
const links = (e, at) => relationsOf(e.id).map((r) => { const s = relationAt(r, at), o = entity(other(r, e.id)); return s && o ? `- ${o.name}: ${RELATIONS[s.type].name}, ${relationText(r, s, e.id)}` : ''; }).filter(Boolean).join('\n');
const sceneText = (s) => `${S().label.get(s.id)}. ${s.title} [${[s.pov && tr`Perspektive ${name(s.pov)}`, s.place && name(s.place), fmt(s.when), s.flashback && tr('Rückblende'), STATUS[s.status].name].filter(Boolean).join(', ')}]${s.cast.length ? tr` Dabei: ${s.cast.map(name).join(', ')}.` : ''} ${short(s.summary, 400)}${s.outcome ? tr` Ausgang: ${short(s.outcome, 200)}` : ''}`;

/** The project in a nutshell, cut to a size every model can read. */
function brief(upTo = Infinity) {
  const p = db.p, { all, no } = S();
  const out = [tr`Titel: ${p.title}`, p.genre && tr`Genre: ${p.genre}`, p.logline && tr`Worum es geht: ${p.logline}`, p.themes?.length && tr`Themen: ${p.themes.join(', ')}`,
    tr('\nFIGUREN'), ...ofType('character').map((c) => `- ${c.name} (${ROLES[c.role || 'extra'].name}): ${short(c.summary, 240)}${c.want ? tr` Will: ${short(c.want, 140)}` : ''}${c.secret ? tr` Geheimnis: ${short(c.secret, 140)}` : ''}`),
    tr('\nORTE'), ...ofType('place').map((c) => `- ${c.name}: ${short(c.summary, 140)}`), tr('\nBEZIEHUNGEN'),
    ...p.relations.map((r) => { const s = relationAt(r, Math.min(upTo, 1e9)); return s ? tr`- ${name(r.from)} und ${name(r.to)}: ${RELATIONS[s.type].name}${s.label ? ', ' + s.label : ''}` : ''; }),
    tr('\nSZENEN IN LESEREIHENFOLGE'), ...all.filter((s) => no.get(s.id) <= upTo).map(sceneText)].filter(Boolean).join('\n');
  return out.length > 90000 ? out.slice(0, 90000) + tr('\n[gekürzt]') : out;
}
const RULES = tr('Du hilfst einer Autorin oder einem Autor beim Planen eines Romans. Antworte auf Deutsch, konkret und knapp. Halte dich an das, was im Projekt steht, und erfinde keine Fakten, die ihm widersprechen. Schreibe keinen fertigen Romantext.');

/* ----------------------------------------------------------------- dialog */

/** A dialog with a place for answers, a waiting state and a stop button. */
function room(title, controls, { foot = '' } = {}) {
  let stop = null;
  const { el, close } = openDialog(title, html`${controls}<div class="aiout" aria-live="polite"></div>`, { cls: 'wide aidlg', foot, onClose: () => stop?.abort() });
  const out = $('.aiout', el);
  return {
    el, close, out,
    async run(ask, then) {
      stop?.abort();
      const mine = stop = new AbortController();
      out.innerHTML = String(html`<p class="wait"><span class="spin" aria-hidden="true"></span><span class="soft">Die KI liest dein Projekt und denkt nach.</span><button type="button" class="link">Abbrechen</button></p>`);
      $('.link', out).addEventListener('click', () => mine.abort());
      try { const text = await request({ ...ask, signal: mine.signal }); if (stop === mine && el.isConnected) then(text); } catch (err) {
        if (stop !== mine || !el.isConnected) return;
        out.innerHTML = err.name === 'AbortError' ? '' : String(html`<p class="problem">${icon('triangle-alert')}${err.message}</p>`);
      } finally { if (stop === mine) stop = null; }
    },
  };
}
const cards = (list) => list.filter((x) => x && typeof x === 'object' && (x.text || x.title)).slice(0, 12).map((x) => ({ title: String(x.title || ''), text: String(x.text || ''), scenes: Array.isArray(x.scenes) ? x.scenes.map(Number).filter(Number.isFinite) : [] }));

const TASKS = {
  /** A conversation with a character, who only knows the story up to the clock. */
  talk(id) {
    const e = entity(id), at = expert() ? clockIndex() || 1e9 : 1e9, turns = [];
    const here = S().all[Math.min(at, S().all.length) - 1];
    const system = tr`Du bist ${e.name}, eine Figur aus dem Roman „${db.p.title}“. Antworte in der Ich-Form und in der Stimme dieser Figur, höchstens 120 Wörter, ohne Regieanweisungen. Du weißt nur, was die Figur${here ? tr` nach der Szene „${here.title}“` : ''} wissen kann. Weicht eine Frage einem Geheimnis zu nahe, reagiere so, wie die Figur es täte.\n\nDEIN BLATT\n${sheet(e)}\n\nDEINE BEZIEHUNGEN\n${links(e, at)}\n\nWAS BISHER GESCHAH\n${S().all.filter((s) => S().no.get(s.id) <= at && s.cast.includes(id)).map(sceneText).join('\n').slice(0, 30000)}`;
    const open = INTERVIEW.map((q, i) => [q, i]).filter(([, i]) => !e.interview?.[i]).slice(0, 4);
    const r = room(tr`Gespräch mit ${firstName(e)}`, html`<div class="chatlog"></div><div class="chips asks">${open.map(([q]) => html`<button type="button" class="chip" data-q="${q}">${q}</button>`)}</div><form class="chatform"><input name="q" placeholder="Frag ${firstName(e)} etwas" autocomplete="off" autofocus aria-label="Deine Frage"><button type="submit" class="btn main">Fragen</button></form>`);
    const log = $('.chatlog', r.el);
    const draw = () => { log.innerHTML = String(turns.map((t, i) => html`<div class="turn ${t.role}">${t.role === 'assistant' ? face(e, 'sm') : ''}<div><p>${t.content}</p>${t.role === 'assistant' ? html`<button type="button" class="link" data-keep="${i}">${INTERVIEW.includes(turns[i - 1].content) ? tr('Ins Interview übernehmen') : tr('Als Notiz speichern')}</button>` : ''}</div></div>`).join('')); log.lastElementChild?.scrollIntoView({ block: 'nearest' }); };
    const say = (q) => { if (!q.trim()) return; const before = [...turns]; turns.push({ role: 'user', content: q.trim() }); draw(); $('.asks', r.el).hidden = true; r.run({ system, messages: turns.map(({ role, content }) => ({ role, content })) }, (text) => { turns.push({ role: 'assistant', content: text.trim() }); r.out.innerHTML = ''; draw(); }).then(() => { if (turns.at(-1)?.role === 'user') { turns.splice(before.length); $('[name=q]', r.el).value = q; } }); };
    $('form', r.el).addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target.elements.q; say(f.value); f.value = ''; });
    r.el.addEventListener('click', (ev) => {
      const q = ev.target.closest('[data-q]'), k = ev.target.closest('[data-keep]');
      if (q) say(q.dataset.q);
      if (!k) return;
      const i = Number(k.dataset.keep), question = turns[i - 1].content, n = INTERVIEW.indexOf(question), answer = turns[i].content;
      if (n >= 0) commit('Antwort übernehmen', () => { (entity(id).interview ||= {})[n] = answer; }); else commit('Notiz anlegen', (p) => p.entities.push({ id: uid('n'), type: 'note', name: short(`${firstName(e)}: ${question}`, 80), summary: '', text: answer, aliases: [], tags: [tr('Gespräch')] }));
      k.replaceWith(Object.assign(document.createElement('small'), { className: 'soft', textContent: tr('Gespeichert') }));
    });
  },

  /** Ideas for one scene, each can be kept as a note. */
  ideas(id) {
    const s = scene(id);
    const KINDS = { trouble: [tr('Was schiefgehen könnte'), tr('Hindernisse und Verschärfungen, die sich aus den Figuren ergeben')], turns: [tr('Wendungen'), tr('überraschende, aber vorbereitete Wendungen')], place: [tr('Der Ort spielt mit'), tr('wie Ort, Wetter, Tageszeit und Gegenstände die Szene verändern')], seeds: [tr('Andeutungen'), tr('kleine Dinge, die hier auftauchen und später wichtig werden könnten')] };
    const r = room(tr`Ideen für „${s.title}“`, html`<div class="chips">${Object.entries(KINDS).map(([k, [n]]) => html`<button type="button" class="chip" data-kind="${k}">${n}</button>`)}</div>`);
    r.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-kind]'), k = ev.target.closest('[data-keep]');
      if (k) { const t = k.dataset.keep; commit('Idee merken', () => { const x = scene(id); x.note = [x.note, t].filter(Boolean).join('\n'); }); k.disabled = true; k.textContent = tr('In der Notiz'); return; }
      if (!b) return;
      $$('[data-kind]', r.el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      r.run({ system: RULES, messages: [{ role: 'user', content: tr`${brief()}\n\nEs geht um diese Szene:\n${sceneText(s)}\n${[s.goal && tr`Ziel: ${s.goal}`, s.conflict && tr`Hindernis: ${s.conflict}`, s.note && tr`Notiz: ${s.note}`].filter(Boolean).join('\n')}\n\nNenne fünf Ideen: ${KINDS[b.dataset.kind][1]}. Antworte nur mit einem JSON-Array: [{"title": "kurzer Titel", "text": "ein bis zwei Sätze"}]` }] }, (text) => {
        const list = cards(parse(text));
        r.out.innerHTML = String(html`<ul class="ideas">${list.map((x) => html`<li><b>${x.title}</b><p>${x.text}</p><button type="button" class="link" data-keep="${`${x.title}: ${x.text}`}">Zur Szenennotiz</button></li>`)}</ul>`);
      });
    });
  },

  /** Suggestions for empty fields of a sheet. */
  fill(id) {
    const e = entity(id), empty = FIELDS[e.type].flatMap((g) => g.fields).filter((f) => ['area', 'line'].includes(f.kind) && f.key !== 'url' && !e[f.key]);
    if (!empty.length) { toast(tr('Auf diesem Blatt ist schon alles ausgefüllt.')); return; }
    const r = room(tr`Vorschläge für ${e.name}`, html`<p class="soft">${plural(empty.length, tr('Feld ist'), tr('Felder sind'))} noch leer. Vorhandene Angaben bleiben unberührt.</p>`, { foot: html`<button type="button" class="btn quiet" data-close>Schließen</button><button type="button" class="btn main" id="ai-take" disabled>Ausgewählte übernehmen</button>` });
    r.run({ system: RULES, messages: [{ role: 'user', content: tr`${brief()}\n\nDIESER EINTRAG\n${sheet(e)}\n${links(e, 1e9)}\n\nSchlage für diese leeren Felder etwas vor, das zum Rest passt, je ein bis zwei Sätze:\n${empty.map((f) => `- ${f.key}: ${f.label}${f.hint ? ` (${f.hint})` : ''}`).join('\n')}\n\nAntworte nur mit einem JSON-Objekt, Schlüssel wie oben: {"${empty[0].key}": "…"}` }] }, (text) => {
      const data = parse(text), list = empty.filter((f) => typeof data[f.key] === 'string' && data[f.key].trim());
      r.out.innerHTML = String(html`<ul class="offers">${list.map((f) => html`<li><label class="check"><input type="checkbox" value="${f.key}" checked><b>${f.label}</b></label><textarea rows="1" data-for="${f.key}" aria-label="${f.label}">${data[f.key].trim()}</textarea></li>`)}</ul>`);
      const go = $('#ai-take', r.el);
      go.disabled = !list.length;
      go.onclick = () => { const take = $$('.offers input:checked', r.el).map((x) => [x.value, $(`[data-for="${x.value}"]`, r.el).value.trim()]); commit('Vorschläge übernehmen', () => { const x = entity(id); for (const [k, v] of take) x[k] = v; }, { quiet: true }); r.close(); emit({}); toast(tr`${plural(take.length, tr('Feld'), tr('Felder'))} ausgefüllt.`); };
    });
  },

  /** Summary, cast and place read from the written text. */
  summary(id) {
    const s = scene(id), text = db.p.texts?.[id];
    if (!text) { toast(tr('Dafür braucht die Szene erst einen Text.')); return; }
    const r = room(tr`Text auswerten: ${s.title}`, html`<p class="soft">Die KI liest den Text der Szene (${plural(s.words, tr('Wort'), tr('Wörter'))}) und schlägt vor, was davon in deinen Plan gehört.</p>`, { foot: html`<button type="button" class="btn quiet" data-close>Schließen</button><button type="button" class="btn main" id="ai-take" disabled>Übernehmen</button>` });
    r.run({ system: RULES, messages: [{ role: 'user', content: tr`Lies diesen Szenentext:\n\n${text.slice(0, 60000)}\n\nBekannte Figuren: ${ofType('character').map((c) => c.name).join(', ')}\nBekannte Orte: ${ofType('place').map((c) => c.name).join(', ')}\n\nAntworte nur mit einem JSON-Objekt: {"summary": "was geschieht, höchstens zwei Sätze", "goal": "was die Perspektivfigur will", "conflict": "was dagegen steht", "outcome": "wie es ausgeht", "cast": ["Namen aus der Liste, die wirklich anwesend sind"], "place": "Ort aus der Liste oder leer"}` }] }, (answer) => {
      const d = parse(answer), rows = [['summary', tr('Zusammenfassung')], ['goal', tr('Ziel')], ['conflict', tr('Hindernis')], ['outcome', tr('Ausgang')]].filter(([k]) => typeof d[k] === 'string' && d[k].trim());
      const find = (type, n) => ofType(type).find((x) => x.name === n || firstName(x) === n);
      const cast = (Array.isArray(d.cast) ? d.cast : []).map((n) => find('character', String(n))).filter((x) => x && !s.cast.includes(x.id)), place = !s.place && d.place ? find('place', String(d.place)) : null;
      r.out.innerHTML = String(html`<ul class="offers">${rows.map(([k, l]) => html`<li><label class="check"><input type="checkbox" value="${k}" ${s[k] ? '' : 'checked'}><b>${l}</b>${s[k] ? html`<small class="soft">ersetzt deine Angabe</small>` : ''}</label><textarea rows="1" data-for="${k}" aria-label="${l}">${d[k].trim()}</textarea></li>`)}
        ${cast.length ? html`<li><b>Neu in der Besetzung</b><div class="castpick">${cast.map((c) => html`<label><input type="checkbox" data-cast="${c.id}" checked>${face(c, 'xs')}<span>${firstName(c)}</span></label>`)}</div></li>` : ''}${place ? html`<li><label class="check"><input type="checkbox" data-place="${place.id}" checked><b>Ort: ${place.name}</b></label></li>` : ''}</ul>`);
      const go = $('#ai-take', r.el);
      go.disabled = false;
      go.onclick = () => {
        const take = $$('.offers input[value]:checked:not([data-cast],[data-place])', r.el).map((x) => [x.value, $(`[data-for="${x.value}"]`, r.el)?.value.trim()]).filter(([, v]) => v !== undefined), who = $$('[data-cast]:checked', r.el).map((x) => x.dataset.cast), at = $('[data-place]:checked', r.el)?.dataset.place;
        commit('Auswertung übernehmen', () => { const x = scene(id); for (const [k, v] of take) x[k] = v; x.cast = [...new Set([...x.cast, ...who])]; if (at) x.place = at; }, { quiet: true });
        r.close();
        emit({});
        toast(tr('Übernommen.'));
      };
    });
  },

  /** A second pair of eyes on the whole plot. */
  check() {
    const r = room(tr('Die Handlung gegenlesen'), html`<p class="soft">Die KI liest alle ${num(S().all.length)} Szenen in deiner Reihenfolge und sucht Lücken in Logik und Motivation. Sie ergänzt die eingebaute Prüfung, die Daten und Orte vergleicht.</p>`);
    r.run({ system: RULES, messages: [{ role: 'user', content: tr`${brief()}\n\nLies die Handlung kritisch gegen: Wo fehlt eine Begründung, wo handelt jemand gegen seine Interessen, was wird angelegt und vergessen, wo ist etwas zu bequem gelöst? Nenne die acht wichtigsten Punkte, die wichtigsten zuerst. Antworte nur mit einem JSON-Array: [{"title": "kurz", "text": "was auffällt und warum, höchstens drei Sätze", "scenes": [Nummern der betroffenen Szenen]}]` }] }, (text) => {
      const list = cards(parse(text));
      r.out.innerHTML = String(html`<ul class="ideas">${list.map((x) => html`<li><b>${x.title}</b><p>${x.text}</p>${x.scenes.length ? html`<small class="soft">Szene ${x.scenes.join(', ')}</small>` : ''}</li>`)}</ul><button type="button" class="btn quiet" id="ai-note">${icon('sticky-note')}Als Notiz speichern</button>`);
      $('#ai-note', r.el).onclick = (ev) => { commit('Notiz anlegen', (p) => p.entities.push({ id: uid('n'), type: 'note', name: tr('Gegenlesen der Handlung'), summary: '', text: list.map((x) => `${x.title}${x.scenes.length ? tr` (Szene ${x.scenes.join(', ')})` : ''}\n${x.text}`).join('\n\n'), aliases: [], tags: [tr('Prüfung')] })); ev.target.disabled = true; ev.target.textContent = tr('Gespeichert'); };
    });
  },

  /** Any question about the project. */
  ask(question) {
    const r = room(tr('Frag zu deinem Projekt'), html`<form class="chatform"><input name="q" value="${question}" placeholder="Wer weiß in Szene 12 von dem Logbuch?" autocomplete="off" autofocus aria-label="Deine Frage"><button type="submit" class="btn main">Fragen</button></form>`);
    const go = (q) => { if (q.trim()) r.run({ system: RULES, messages: [{ role: 'user', content: tr`${brief()}\n\nFrage: ${q}` }] }, (text) => { r.out.innerHTML = String(html`<div class="answer">${raw(String(html`${text.trim()}`).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`).join(''))}</div>`); }); };
    $('form', r.el).addEventListener('submit', (ev) => { ev.preventDefault(); go(ev.target.elements.q.value); });
    if (question) go(question);
  },
};

export async function openAi(task, arg = '') { if (aiReady() && (await allowed())) TASKS[task]?.(arg); }
act('ai-open', (d) => { openAi(d.task, d.id); });
export { field };
