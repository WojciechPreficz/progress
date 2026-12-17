import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getLevelProgress, getProgress } from '../src/domain/progress.ts';

test('pierwszy i trzeci trening dają po 40 XP, a drugi daje 60 XP', () => {
  const date = '2026-12-07';
  const now = new Date(2026, 11, 7);
  const expectedXp = [0, 40, 100, 140];

  for (const [workoutCount, xp] of expectedXp.entries()) {
    const activity = Array.from({ length: workoutCount }, () => ({ date, workoutCount: 1, habitCount: 0 }));
    const progress = getProgress(activity, now);
    assert.equal(progress.character.xp, xp);
    assert.deepEqual(progress.currentWeek, { start: date, end: '2026-12-13', workoutCount, xp });
    assert.deepEqual(progress.history, []);
  }
});

test('premie rozliczają się osobno w tygodniach, a po przerwie widać historię i aktualny cel', () => {
  const activity = [
    { date: '2026-12-13', workoutCount: 2, habitCount: 0 },
    { date: '2026-12-14', workoutCount: 1, habitCount: 1 },
    { date: '2026-12-20', workoutCount: 2, habitCount: 0 },
    { date: '2027-01-03', workoutCount: 0, habitCount: 1 },
  ];
  const progress = getProgress(activity, new Date(2027, 0, 11));
  assert.equal(progress.character.xp, 244);
  assert.deepEqual(progress.currentWeek, { start: '2027-01-11', end: '2027-01-17', workoutCount: 0, xp: 0 });
  assert.deepEqual(progress.history, [
    { start: '2026-12-28', end: '2027-01-03', workoutCount: 0, xp: 2 },
    { start: '2026-12-14', end: '2026-12-20', workoutCount: 3, xp: 142 },
    { start: '2026-12-07', end: '2026-12-13', workoutCount: 2, xp: 100 },
  ]);
});

test('pasek poziomu i wariant awatara zmieniają się na właściwych progach XP', () => {
  for (const [xp, level, levelXp, xpToNextLevel, avatarLevel] of [
    [0, 1, 0, 100, 1],
    [99, 1, 99, 1, 1],
    [100, 2, 0, 100, 2],
    [200, 3, 0, 100, 2],
    [299, 3, 99, 1, 2],
    [300, 4, 0, 100, 4],
    [599, 6, 99, 1, 4],
    [600, 7, 0, 100, 7],
    [700, 8, 0, 100, 7],
  ]) {
    assert.deepEqual(getLevelProgress(xp), { xp, level, levelXp, xpToNextLevel, avatarLevel });
  }
});
