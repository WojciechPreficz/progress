import { getProgress, type DailyActivity } from '../domain/progress.ts';
import type { createDatabase } from './connection.ts';

export function createProgressRepository(database: ReturnType<typeof createDatabase>) {
  return {
    get: (now: Date) => database.read(async (db) => {
      const activity = await db.getAllAsync<DailyActivity>(`
        SELECT completed_local_date AS date, COUNT(*) AS workoutCount, 0 AS habitCount
        FROM workout_sessions WHERE status = 'completed' GROUP BY completed_local_date
        UNION ALL
        SELECT local_date AS date, 0 AS workoutCount, COUNT(*) AS habitCount
        FROM habit_logs GROUP BY local_date
      `);
      return getProgress(activity, now);
    }),
  };
}
