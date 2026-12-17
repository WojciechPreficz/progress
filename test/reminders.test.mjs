import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getReminderSchedule, reconcileReminderSchedule } from '../src/domain/reminders.ts';

const settings = {
  workoutDaysMask: 65, workoutTime: '18:30', habitTime: '07:15',
  workoutEnabled: true, habitsEnabled: true,
};

test('harmonogram używa dni Expo i jednej wspólnej godziny dla każdego rodzaju przypomnień', () => {
  assert.deepEqual(getReminderSchedule(settings), [
    { kind: 'workout', key: 'workout:2:18:30', weekday: 2, hour: 18, minute: 30 },
    { kind: 'workout', key: 'workout:1:18:30', weekday: 1, hour: 18, minute: 30 },
    { kind: 'habits', key: 'habits:07:15', hour: 7, minute: 15 },
  ]);
  assert.deepEqual(getReminderSchedule({ ...settings, workoutEnabled: false, habitsEnabled: false }), []);
});

test('uzgodnienie usuwa nieaktualne i podwójne wpisy oraz wznawia częściowy zapis po błędzie', async () => {
  const scheduled = new Map([
    ['dismissed-day', 'workout:3:18:30'],
    ['old-time', 'workout:2:18:30'],
    ['new-time', 'workout:2:20:00'],
    ['duplicate', 'workout:2:20:00'],
  ]);
  const calls = [];
  let canScheduleHabits = false;
  const scheduler = {
    async list() {
      return [...scheduled].map(([identifier, key]) => ({ identifier, key }));
    },
    async cancel(identifier) {
      calls.push(['cancel', identifier]);
      scheduled.delete(identifier);
    },
    async schedule({ key, kind }) {
      calls.push(['schedule', key]);
      if (kind === 'habits' && !canScheduleHabits) {
        throw new Error('Błąd systemowy');
      }
      scheduled.set(key, key);
    },
  };

  const updated = { ...settings, workoutTime: '20:00' };
  const desired = getReminderSchedule(updated);
  await assert.rejects(reconcileReminderSchedule(desired, scheduler), /Błąd systemowy/);
  assert.deepEqual([...scheduled], [
    ['new-time', 'workout:2:20:00'], ['workout:1:20:00', 'workout:1:20:00'],
  ]);

  canScheduleHabits = true;
  calls.length = 0;
  await reconcileReminderSchedule(desired, scheduler);
  await reconcileReminderSchedule(desired, scheduler);
  assert.deepEqual(calls, [['schedule', 'habits:07:15']]);

  await reconcileReminderSchedule(getReminderSchedule({ ...updated, workoutEnabled: false }), scheduler);
  assert.deepEqual([...scheduled], [['habits:07:15', 'habits:07:15']]);
  await reconcileReminderSchedule([], scheduler);
  assert.equal(scheduled.size, 0);
});
