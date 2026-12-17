import { validateReminderSettings, type ReminderSettings } from '../domain/reminders.ts';
import type { createDatabase } from './connection.ts';

type SettingsRow = Omit<ReminderSettings, 'workoutEnabled' | 'habitsEnabled'> & {
  workoutEnabled: 0 | 1;
  habitsEnabled: 0 | 1;
};

export function createReminderRepository(database: ReturnType<typeof createDatabase>) {
  return {
    get: () => database.read(async (db): Promise<ReminderSettings> => {
      const settings = await db.getFirstAsync<SettingsRow>(`
        SELECT workout_days_mask AS workoutDaysMask, workout_time_local AS workoutTime,
          habit_time_local AS habitTime, workout_reminders_enabled AS workoutEnabled,
          habit_reminders_enabled AS habitsEnabled
        FROM settings WHERE id = 1
      `);
      if (!settings) {
        throw new Error('Brak ustawień aplikacji.');
      }
      return {
        ...settings,
        workoutEnabled: settings.workoutEnabled === 1,
        habitsEnabled: settings.habitsEnabled === 1,
      };
    }),

    save: (settings: ReminderSettings) => database.transaction(async (db) => {
      validateReminderSettings(settings);
      const { workoutDaysMask, workoutTime, habitTime, workoutEnabled, habitsEnabled } = settings;
      const { changes } = await db.runAsync(`
        UPDATE settings SET workout_days_mask = ?, workout_time_local = ?, habit_time_local = ?,
          workout_reminders_enabled = ?, habit_reminders_enabled = ?
        WHERE id = 1
      `, [workoutDaysMask, workoutTime, habitTime, workoutEnabled ? 1 : 0, habitsEnabled ? 1 : 0]);
      if (changes !== 1) {
        throw new Error('Brak ustawień aplikacji.');
      }
    }),
  };
}
