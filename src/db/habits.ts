import type { createDatabase } from './connection.ts';

export type Habit = { id: string; label: string; isActive: boolean };
export type HabitLog = { habitId: string; localDate: string };

export function createHabitRepository(database: ReturnType<typeof createDatabase>) {
  return {
    list: () => database.read(async (db) => {
      const rows = await db.getAllAsync<{ id: string; label: string; isActive: 0 | 1 }>(`
        SELECT id, label, is_active AS isActive FROM habits
        ORDER BY CASE id WHEN 'protein' THEN 0 WHEN 'creatine' THEN 1 WHEN 'vitamin-d' THEN 2 ELSE 3 END, id
      `);
      return rows.map(({ isActive, ...habit }): Habit => ({ ...habit, isActive: isActive === 1 }));
    }),

    listLogs: (start: string, end: string) => database.read((db) => db.getAllAsync<HabitLog>(`
      SELECT habit_id AS habitId, local_date AS localDate
      FROM habit_logs WHERE local_date BETWEEN ? AND ?
    `, [start, end])),

    setDone: (habitId: string, localDate: string, done: boolean) => database.transaction(async (db) => {
      const date = new Date(`${localDate}T00:00:00Z`);
      if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== localDate) {
        throw new Error('Nieprawidłowa data wpisu nawyku.');
      }

      if (done) {
        await db.runAsync(`
          INSERT INTO habit_logs (id, habit_id, local_date) VALUES (lower(hex(randomblob(16))), ?, ?)
          ON CONFLICT (habit_id, local_date) DO NOTHING
        `, [habitId, localDate]);
      } else {
        await db.runAsync('DELETE FROM habit_logs WHERE habit_id = ? AND local_date = ?', [habitId, localDate]);
      }
    }),

    setLabel: (id: string, label: string) => database.transaction(async (db) => {
      const trimmed = label.trim();
      if (!trimmed) {
        throw new Error('Nazwa nawyku jest wymagana.');
      }
      await db.runAsync('UPDATE habits SET label = ? WHERE id = ?', [trimmed, id]);
    }),

    setActive: (id: string, active: boolean) => database.transaction(async (db) => {
      await db.runAsync('UPDATE habits SET is_active = ? WHERE id = ?', [active ? 1 : 0, id]);
    }),
  };
}
