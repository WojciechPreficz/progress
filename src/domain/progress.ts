import { getLocalWeekRange } from './dates.ts';

export const WEEKLY_WORKOUT_GOAL = 2;
export const XP_PER_LEVEL = 100;

const WORKOUT_XP = 40;
const WEEKLY_BONUS_XP = 20;
const HABIT_XP = 2;
const AVATAR_LEVELS = [7, 4, 2] as const;

export type DailyActivity = {
  date: string;
  workoutCount: number;
  habitCount: number;
};

export type WeeklyProgress = {
  start: string;
  end: string;
  workoutCount: number;
  xp: number;
};

export function getLevelProgress(xp: number) {
  const level = 1 + Math.floor(xp / XP_PER_LEVEL);
  const levelXp = xp % XP_PER_LEVEL;
  const avatarLevel: 1 | (typeof AVATAR_LEVELS)[number] = AVATAR_LEVELS.find((threshold) => level >= threshold) ?? 1;
  return {
    xp,
    level,
    levelXp,
    xpToNextLevel: XP_PER_LEVEL - levelXp,
    avatarLevel,
  };
}

export function getProgress(activity: readonly DailyActivity[], now: Date) {
  const currentRange = getLocalWeekRange(now);
  const currentWeek: WeeklyProgress = { ...currentRange, workoutCount: 0, xp: 0 };
  const weeks = new Map([[currentWeek.start, currentWeek]]);

  for (const { date, workoutCount, habitCount } of activity) {
    const range = getLocalWeekRange(date);
    let week = weeks.get(range.start);
    if (!week) {
      week = { ...range, workoutCount: 0, xp: 0 };
      weeks.set(range.start, week);
    }
    week.workoutCount += workoutCount;
    week.xp += workoutCount * WORKOUT_XP + habitCount * HABIT_XP;
  }

  let totalXp = 0;
  for (const week of weeks.values()) {
    if (week.workoutCount >= WEEKLY_WORKOUT_GOAL) {
      week.xp += WEEKLY_BONUS_XP;
    }
    totalXp += week.xp;
  }

  const history = [...weeks.values()]
    .filter((week) => week !== currentWeek)
    .sort((a, b) => b.start.localeCompare(a.start));

  return { character: getLevelProgress(totalXp), currentWeek, history };
}
