import assert from 'node:assert/strict';
import { test } from 'node:test';

// West of UTC, so a date printed in local time slips into the previous day. CI runs in UTC, where
// the UTC test below could never fail. Set before the import: date.ts builds its formatter on load.
process.env.TZ = 'America/Bogota';
const { formatSpan, monthsBetween, monthsSince, monthYear, toISODate, yearsSince } = await import('../src/utils/date.ts');

const utc = (date: string) => new Date(date);

test('monthsBetween counts calendar months, so a tenure matches its printed dates', () => {
  assert.equal(monthsBetween(utc('2024-06-01'), utc('2025-09-30')), 15);
  assert.equal(monthsBetween(utc('2018-12-26'), utc('2021-04-01')), 28);
});

test('monthsBetween shows a role started this month as one month', () => {
  assert.equal(monthsBetween(utc('2025-10-01'), utc('2025-10-20')), 1);
});

test('total experience counts completed time only, and years and months agree', (t) => {
  const start = utc('2018-12-26');
  t.mock.timers.enable({ apis: ['Date'], now: utc('2026-12-25') });
  assert.equal(yearsSince(start), 7);
  assert.equal(formatSpan(monthsSince(start)), '7y 11m');
  t.mock.timers.setTime(utc('2026-12-26').getTime());
  assert.equal(yearsSince(start), 8);
  assert.equal(formatSpan(monthsSince(start)), '8y');
});

test('formatSpan drops the empty unit', () => {
  assert.equal(formatSpan(27), '2y 3m');
  assert.equal(formatSpan(8), '8m');
  assert.equal(formatSpan(12), '1y');
  assert.equal(formatSpan(0), '0m');
});

test('dates print in UTC, so the first of a month never slips into the previous one', () => {
  assert.equal(monthYear.format(utc('2025-10-01')), 'Oct 2025');
  assert.equal(toISODate(utc('2025-10-01')), '2025-10-01');
});
