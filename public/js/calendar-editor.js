// Dialog for a calendar of one's own: months, weekdays, name of the era.

import { $, $$, calendar, fmtDate, html, plural, PRESETS, tr, useCalendar, validDate } from './lib.js';
import { act, openDialog, toast } from './shell.js';
import { icon } from './icons.js';
import { commit, db, emit } from './store.js';
import { calendarShape } from './model.js';

export const calendarLine = () => { const c = db.p.calendar; return c ? html`<b>${c.name || tr('Eigener Kalender')}</b>: ${plural(c.months.length, tr('Monat'), tr('Monate'))}, ${plural(c.months.reduce((n, m) => n + m.days, 0), tr('Tag'), tr('Tage'))} im Jahr${c.week.length ? `, ${plural(c.week.length, tr('Wochentag'), tr('Wochentage'))}` : ''}` : tr('Diese Geschichte benutzt unseren Kalender.'); };

/** Every date in the project, to count those a calendar does not know. */
const dates = (p) => [...p.scenes.map((s) => s.when), ...p.events.map((e) => e.when), ...p.entities.flatMap((e) => [e.born, e.died])].filter(Boolean);

act('calendar', () => {
  let cal = db.p.calendar ? structuredClone(db.p.calendar) : null;
  const { el, close } = openDialog(tr('Kalender der Geschichte'), html`<div id="cal"></div>`, { cls: 'wide', foot: html`<button type="button" class="btn quiet" data-close>Abbrechen</button><button type="button" class="btn main" id="cal-ok">Kalender übernehmen</button>` });
  const box = $('#cal', el);
  const read = () => { if (!cal) return; cal.name = $('#cal-name', box).value; cal.era = $('#cal-era', box).value; cal.week = $('#cal-week', box).value.split(',').map((x) => x.trim()).filter(Boolean); cal.months = $$('.cmonth', box).map((r) => ({ name: $('.mn', r).value, days: Math.max(1, Math.min(99, Number($('.md', r).value) || 1)) })); };
  const preview = () => { const was = calendar(); useCalendar(cal); const p = $('#cal-preview', box); if (p) p.textContent = tr`So sieht ein Datum aus: ${fmtDate('0312-02-07T21:30', { weekday: true })}`; useCalendar(was); };
  const draw = () => {
    box.innerHTML = String(html`<div class="chips" role="group" aria-label="Kalender"><button type="button" class="chip" data-cal="" aria-pressed="${String(!cal)}">Unser Kalender</button>${Object.entries(PRESETS).map(([k, x]) => html`<button type="button" class="chip" data-cal="${k}" title="${x.text}">${x.name}</button>`)}</div>
      ${cal ? html`<div class="two"><label class="field"><span>Name</span><input id="cal-name" value="${cal.name}"></label><label class="field"><span>Zusatz hinter der Jahreszahl</span><input id="cal-era" value="${cal.era}" placeholder="zum Beispiel: nach dem Fall"></label></div>
        <div class="field"><span>Monate und ihre Tage</span><ol class="cmonths">${cal.months.map((m, i) => html`<li class="cmonth"><span class="nr">${i + 1}</span><input class="mn" value="${m.name}" aria-label="Name des ${i + 1}. Monats"><input class="md num" inputmode="numeric" value="${m.days}" aria-label="Tage"><button type="button" class="ib sm" data-drop="${i}" aria-label="Monat entfernen" ${cal.months.length < 2 ? 'disabled' : ''}>${icon('x')}</button></li>`)}</ol><button type="button" class="btn quiet" id="cal-more">${icon('plus')}Monat</button></div>
        <label class="field"><span>Wochentage</span><input id="cal-week" value="${cal.week.join(', ')}" placeholder="durch Komma getrennt, leer lassen für keine"></label><p class="soft" id="cal-preview"></p>` : html`<p>Januar bis Dezember, Schaltjahre, Wochentage. Für eine erfundene Welt wähle eine Vorlage und ändere, was du willst.</p>`}`);
    preview();
  };
  box.addEventListener('click', (ev) => {
    const p = ev.target.closest('[data-cal]'), d = ev.target.closest('[data-drop]');
    if (p) { cal = p.dataset.cal ? PRESETS[p.dataset.cal].make() : null; draw(); }
    if (d) { read(); cal.months.splice(Number(d.dataset.drop), 1); draw(); }
    if (ev.target.closest('#cal-more')) { read(); cal.months.push({ name: tr`${cal.months.length + 1}. Monat`, days: 30 }); draw(); $$('.mn', box).at(-1).focus(); }
  });
  box.addEventListener('input', () => { read(); preview(); });
  $('#cal-ok', el).addEventListener('click', () => {
    read();
    const next = calendarShape(cal);
    commit('Kalender ändern', (p) => { if (next) p.calendar = next; else delete p.calendar; }, { quiet: true });
    close();
    emit({ full: true });
    const lost = dates(db.p).filter((d) => !validDate(d)).length;
    toast(lost ? tr`Kalender geändert. ${plural(lost, tr('Datum passt'), tr('Daten passen'))} nicht mehr hinein und ${lost === 1 ? tr('braucht') : tr('brauchen')} eine neue Angabe.` : tr('Kalender geändert.'), { ms: lost ? 8000 : 4200 });
  });
  draw();
});
