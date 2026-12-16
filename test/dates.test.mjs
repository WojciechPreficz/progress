import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getLocalDate, getLocalWeekRange, getRecentLocalDates, millisecondsUntilNextLocalDay } from '../src/domain/dates.ts';

process.env.TZ = 'Europe/Warsaw';

test('niedziela zamyka tydzień, a poniedziałek rozpoczyna nowy', () => {
  assert.deepEqual(getLocalWeekRange(new Date(2026, 11, 13)), {
    start: '2026-12-07',
    end: '2026-12-13',
  });
  assert.deepEqual(getLocalWeekRange(new Date(2026, 11, 14)), {
    start: '2026-12-14',
    end: '2026-12-20',
  });
});

test('granice tygodnia mogą wypaść w dwóch różnych latach', () => {
  assert.deepEqual(getLocalWeekRange(new Date(2027, 0, 1)), {
    start: '2026-12-28',
    end: '2027-01-03',
  });
});

test('data lokalna po przesunięciu zegara na czas letni różni się od daty UTC', () => {
  const date = new Date('2026-03-29T22:30:00Z');
  assert.equal(getLocalDate(date), '2026-03-30');
  assert.deepEqual(getLocalWeekRange(date), {
    start: '2026-03-30',
    end: '2026-04-05',
  });

  assert.deepEqual(getLocalWeekRange(new Date(2026, 2, 29, 0, 30)), {
    start: '2026-03-23',
    end: '2026-03-29',
  });
});

test('tydzień zachowuje tę samą niedzielę przy powrocie do czasu zimowego', () => {
  const dates = [
    new Date('2026-10-25T00:30:00Z'),
    new Date('2026-10-25T01:30:00Z'),
    new Date('2026-10-25T22:30:00Z'),
    new Date(2026, 9, 19, 0, 30),
  ];

  for (const date of dates) {
    assert.deepEqual(getLocalWeekRange(date), {
      start: '2026-10-19',
      end: '2026-10-25',
    });
  }
});

test('historia obejmuje dziś i sześć poprzednich lokalnych dat przez zmianę czasu', () => {
  assert.deepEqual(getRecentLocalDates(new Date(2026, 2, 30, 0, 15), 7), [
    '2026-03-30', '2026-03-29', '2026-03-28', '2026-03-27', '2026-03-26', '2026-03-25', '2026-03-24',
  ]);
});

test('odświeżanie o północy uwzględnia krótszą i dłuższą dobę', () => {
  const hour = 60 * 60 * 1000;
  assert.equal(millisecondsUntilNextLocalDay(new Date(2026, 2, 29, 0, 0)), 23 * hour);
  assert.equal(millisecondsUntilNextLocalDay(new Date(2026, 9, 25, 0, 0)), 25 * hour);
  assert.equal(millisecondsUntilNextLocalDay(new Date(2026, 11, 13, 23, 59, 59, 999)), 1);
});
