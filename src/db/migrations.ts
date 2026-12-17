import type { SQLiteDatabase } from 'expo-sqlite';

import { starterWorkouts } from './starter-workouts.ts';

type Migration = (db: SQLiteDatabase) => Promise<void>;

const migrations: readonly Migration[] = [
  async (db) => {
    await db.execAsync(`
      CREATE TABLE workout_templates (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        archived_at TEXT
      );

      CREATE TABLE exercises (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        archived_at TEXT
      );

      CREATE TABLE template_exercises (
        id TEXT PRIMARY KEY NOT NULL,
        template_id TEXT NOT NULL REFERENCES workout_templates(id) ON DELETE CASCADE,
        exercise_id TEXT NOT NULL REFERENCES exercises(id),
        position INTEGER NOT NULL CHECK (position >= 0),
        target_sets INTEGER NOT NULL CHECK (target_sets > 0),
        reps_min INTEGER NOT NULL CHECK (reps_min > 0),
        reps_max INTEGER NOT NULL CHECK (reps_max >= reps_min),
        UNIQUE (template_id, position)
      );

      CREATE TABLE workout_sessions (
        id TEXT PRIMARY KEY NOT NULL,
        template_id TEXT NOT NULL REFERENCES workout_templates(id),
        template_name_snapshot TEXT NOT NULL,
        started_at_utc TEXT NOT NULL,
        finished_at_utc TEXT,
        completed_local_date TEXT,
        status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'discarded')),
        is_short INTEGER NOT NULL DEFAULT 0 CHECK (is_short IN (0, 1)),
        CHECK (status <> 'completed' OR (
          finished_at_utc IS NOT NULL AND completed_local_date IS NOT NULL
        ))
      );

      CREATE UNIQUE INDEX one_session_in_progress
        ON workout_sessions (status) WHERE status = 'in_progress';

      CREATE TABLE session_exercises (
        id TEXT PRIMARY KEY NOT NULL,
        session_id TEXT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
        exercise_id TEXT NOT NULL REFERENCES exercises(id),
        exercise_name_snapshot TEXT NOT NULL,
        position INTEGER NOT NULL CHECK (position >= 0),
        target_sets INTEGER NOT NULL CHECK (target_sets > 0),
        reps_min INTEGER NOT NULL CHECK (reps_min > 0),
        reps_max INTEGER NOT NULL CHECK (reps_max >= reps_min),
        UNIQUE (session_id, position)
      );

      CREATE TABLE workout_sets (
        id TEXT PRIMARY KEY NOT NULL,
        session_exercise_id TEXT NOT NULL REFERENCES session_exercises(id) ON DELETE CASCADE,
        set_no INTEGER NOT NULL CHECK (set_no > 0),
        weight_g INTEGER NOT NULL CHECK (weight_g >= 0),
        reps INTEGER NOT NULL CHECK (reps > 0),
        UNIQUE (session_exercise_id, set_no)
      );

      CREATE TABLE habits (
        id TEXT PRIMARY KEY NOT NULL,
        label TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
      );

      CREATE TABLE habit_logs (
        id TEXT PRIMARY KEY NOT NULL,
        habit_id TEXT NOT NULL REFERENCES habits(id),
        local_date TEXT NOT NULL,
        UNIQUE (habit_id, local_date)
      );

      CREATE TABLE body_measurements (
        id TEXT PRIMARY KEY NOT NULL,
        local_date TEXT NOT NULL UNIQUE,
        weight_g INTEGER NOT NULL CHECK (weight_g > 0)
      );

      CREATE TABLE settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        -- Bits 0 through 6 represent Monday through Sunday.
        workout_days_mask INTEGER NOT NULL DEFAULT 0 CHECK (workout_days_mask BETWEEN 0 AND 127),
        workout_time_local TEXT,
        habit_time_local TEXT,
        workout_reminders_enabled INTEGER NOT NULL DEFAULT 0 CHECK (workout_reminders_enabled IN (0, 1)),
        habit_reminders_enabled INTEGER NOT NULL DEFAULT 0 CHECK (habit_reminders_enabled IN (0, 1))
      );

      INSERT INTO settings (id) VALUES (1);
    `);

    await db.runAsync(
      'INSERT INTO habits (id, label) VALUES (?, ?), (?, ?)',
      ['protein', 'Białko', 'creatine', 'Kreatyna'],
    );
  },
  async (db) => {
    await db.execAsync(`
      ALTER TABLE exercises ADD COLUMN target_unit TEXT NOT NULL DEFAULT 'reps'
        CHECK (target_unit IN ('reps', 'seconds'));
      ALTER TABLE template_exercises RENAME COLUMN reps_min TO target_min;
      ALTER TABLE template_exercises RENAME COLUMN reps_max TO target_max;
    `);

    for (const template of starterWorkouts) {
      await db.runAsync('INSERT INTO workout_templates (id, name) VALUES (?, ?)', [
        template.id, template.name,
      ]);
      for (const [position, exercise] of template.exercises.entries()) {
        await db.runAsync('INSERT INTO exercises (id, name, target_unit) VALUES (?, ?, ?)', [
          exercise.id, exercise.name, exercise.unit ?? 'reps',
        ]);
        await db.runAsync(
          `INSERT INTO template_exercises
             (id, template_id, exercise_id, position, target_sets, target_min, target_max)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`${template.id}-${exercise.id}`, template.id, exercise.id, position, 2, exercise.min, exercise.max],
        );
      }
    }
  },
  async (db) => {
    await db.execAsync(`
      ALTER TABLE session_exercises RENAME COLUMN reps_min TO target_min;
      ALTER TABLE session_exercises RENAME COLUMN reps_max TO target_max;
      ALTER TABLE session_exercises ADD COLUMN target_unit TEXT NOT NULL DEFAULT 'reps'
        CHECK (target_unit IN ('reps', 'seconds'));
      UPDATE session_exercises
        SET target_unit = (SELECT target_unit FROM exercises WHERE id = session_exercises.exercise_id);
      ALTER TABLE workout_sets RENAME COLUMN reps TO result;

      CREATE INDEX completed_sessions_by_finish
        ON workout_sessions (finished_at_utc DESC, id DESC) WHERE status = 'completed';
      CREATE INDEX session_exercises_by_exercise
        ON session_exercises (exercise_id, session_id, position);
    `);
  },
  async (db) => {
    await db.runAsync('INSERT INTO habits (id, label) VALUES (?, ?)', ['vitamin-d', 'Witamina D']);
  },
  async (db) => {
    await db.execAsync('ALTER TABLE session_exercises ADD COLUMN note TEXT');
  },
];

export async function migrate(db: SQLiteDatabase): Promise<void> {
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (!version || version.user_version < 0 || version.user_version > migrations.length) {
    throw new Error('Nieobsługiwana wersja bazy danych.');
  }

  if (version.user_version === migrations.length) {
    return;
  }

  await db.withTransactionAsync(async () => {
    for (let index = version.user_version; index < migrations.length; index += 1) {
      await migrations[index](db);
      await db.execAsync(`PRAGMA user_version = ${index + 1}`);
    }
  });
}
