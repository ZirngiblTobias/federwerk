// Story time in our calendar and in invented ones.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { PRESETS, ageAt, dateValue, fmtDate, fmtDay, gapText, makeDate, useCalendar, validDate } from '../public/js/calendar.js';

afterEach(() => useCalendar(null));

test('our calendar', () => {
  assert.equal(fmtDate('1986-11-23T23:52', { weekday: true }), 'So, 23. November 1986, 23:52 Uhr');
  assert.equal(dateValue('2024-03-01T00:00') - dateValue('2024-02-28T00:00'), 2 * 1440);
  assert.equal(ageAt('1990-03-12', '2024-03-11'), 33);
  assert.equal(ageAt('1990-03-12', '2024-03-12'), 34);
  assert.ok(validDate('2024-02-29') && !validDate('2023-02-29') && !validDate('quatsch'));
  assert.equal(gapText(3 * 1440), '3 Tage');
  assert.equal(gapText(21 * 1440), '3 Wochen');
  assert.equal(gapText(38 * 365.25 * 1440), '38 Jahre');
});

test('English writes dates and times as people do in their country', () => {
  const code = `const [lang, home] = process.argv.slice(1);
    globalThis.document = { documentElement: { lang }, addEventListener() {} };
    Object.defineProperty(globalThis, 'navigator', { value: { language: home }, configurable: true });
    const { fmtDate } = await import(${JSON.stringify(new URL('../public/js/calendar.js', import.meta.url).href)});
    console.log(fmtDate('1986-11-23T00:05', { weekday: true }));`;
  const as = (lang, home) => execFileSync(process.execPath, ['--input-type=module', '-e', code, lang, home], { encoding: 'utf8' }).trim();
  assert.equal(as('en', 'en-US'), 'Sun, November 23, 1986, 12:05 a.m.');
  assert.equal(as('en', 'en-GB'), 'Sun, 23 November 1986, 00:05');
  assert.equal(as('en', 'de-DE'), 'Sun, 23 November 1986, 00:05');
  assert.equal(as('en', 'en-US@posix'), 'Sun, 23 November 1986, 00:05', 'a strange setting is no reason to stop');
  assert.equal(as('de', 'en-US'), 'So, 23. November 1986, 00:05 Uhr');
});

test('an invented calendar counts its own months, weeks and years', () => {
  useCalendar({ ...PRESETS.moons.make(), era: 'nach dem Fall' });
  assert.equal(fmtDate('312-13-28', { weekday: true }), 'Erdtag, 28. Rauhmond 312 nach dem Fall');
  assert.equal(dateValue('0313-01-01T00:00') - dateValue('0312-13-28T00:00'), 1440);
  assert.equal(dateValue('0001-01-01T00:00') - dateValue('0000-01-01T00:00'), 364 * 1440);
  assert.ok(validDate('0312-13-28') && !validDate('0312-14-01') && !validDate('0312-01-29'));
  assert.equal(gapText(364 * 3 * 1440), '3 Jahre');
  assert.equal(ageAt('0290-05-10', '0312-05-09'), 21);
  assert.equal(fmtDay('2026-12-24'), '24. Dezember 2026', 'real days stay in our calendar');
});

test('a calendar without weekdays never talks about weeks', () => {
  useCalendar(PRESETS.seasons.make());
  assert.equal(fmtDate('0010-04-90', { weekday: true }), '90. Winter 10');
  assert.equal(gapText(40 * 1440), '40 Tage');
});

test('dates are built from numbers', () => {
  assert.equal(makeDate(312, 3, 7), '0312-03-07');
  assert.equal(makeDate(-45, 3, 7), '-0045-03-07');
  assert.equal(makeDate(NaN, 3, 7), '');
  assert.ok(dateValue('-0045-03-07') < dateValue('0001-01-01'));
});
