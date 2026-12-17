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
  const thresholds = [0, 100, 225, 381, 576, 820, 1125, 1506, 1983, 2579, 3324, 4255];
  const avatars = [1, 2, 2, 4, 4, 6, 6, 8, 8, 10, 10];

  for (const [index, avatarLevel] of avatars.entries()) {
    const level = index + 1;
    const startXp = thresholds[index];
    const levelUpCost = thresholds[index + 1] - startXp;

    assert.deepEqual(getLevelProgress(startXp), {
      xp: startXp, level, levelXp: 0, xpToNextLevel: levelUpCost, avatarLevel,
    });
    const lastXp = thresholds[index + 1] - 1;
    assert.deepEqual(getLevelProgress(lastXp), {
      xp: lastXp, level, levelXp: levelUpCost - 1, xpToNextLevel: 1, avatarLevel,
    });
  }
});
