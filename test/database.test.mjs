import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { createDatabase } from '../src/db/connection.ts';
import { createHabitRepository } from '../src/db/habits.ts';
import { createMeasurementRepository } from '../src/db/measurements.ts';
import { createProgressRepository } from '../src/db/progress.ts';
import { createReminderRepository } from '../src/db/reminders.ts';
import { createSessionRepository } from '../src/db/sessions.ts';
import { createWorkoutRepository } from '../src/db/workouts.ts';
import { getLocalDate, getRecentLocalDates } from '../src/domain/dates.ts';
import { parseMeasurement } from '../src/domain/measurements.ts';
import { formatKilograms, nextSetNumber, parseSetValues } from '../src/domain/sessions.ts';

function databaseFile(context) {
  const directory = mkdtempSync(join(tmpdir(), 'forma-rpg-sqlite-'));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'forma-rpg.db');
}

function openTestDatabase(file) {
  const db = new DatabaseSync(file, { enableForeignKeyConstraints: false });
  let closed = false;
  return {
    async getFirstAsync(sql, params = []) {
      return db.prepare(sql).get(...params) ?? null;
    },
    async getAllAsync(sql, params = []) {
      return db.prepare(sql).all(...params);
    },
    async runAsync(sql, params = []) {
      return db.prepare(sql).run(...params);
    },
    async execAsync(sql) {
      db.exec(sql);
    },
    async withTransactionAsync(operation) {
      db.exec('BEGIN');
      try {
        await operation();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    async closeAsync() {
      if (!closed) {
        db.close();
        closed = true;
      }
    },
  };
}

async function habitLabels(db) {
  const rows = await db.getAllAsync('SELECT id, label FROM habits ORDER BY id');
  return rows.map(({ id, label }) => [id, label]);
}

test('przypomnienia zapisują preferencje w istniejącej bazie i zachowują je po wyłączeniu', async (context) => {
  const file = databaseFile(context);
  const first = openTestDatabase(file);
  const configured = {
    workoutDaysMask: 65, workoutTime: '18:30', habitTime: '07:15',
    workoutEnabled: true, habitsEnabled: true,
  };
  try {
    const reminders = createReminderRepository(createDatabase(async () => first));
    assert.deepEqual(await reminders.get(), {
      workoutDaysMask: 0, workoutTime: null, habitTime: null, workoutEnabled: false, habitsEnabled: false,
    });
    await reminders.save(configured);
    await assert.rejects(reminders.save({ ...configured, workoutDaysMask: 0 }), /co najmniej jeden dzień/);
    await assert.rejects(reminders.save({ ...configured, habitTime: '24:00' }), /godzinę nawyków/);
    assert.deepEqual(await reminders.get(), configured);
  } finally {
    await first.closeAsync();
  }

  const reopened = openTestDatabase(file);
  try {
    const reminders = createReminderRepository(createDatabase(async () => reopened));
    assert.deepEqual(await reminders.get(), configured);
    const disabled = { ...configured, workoutEnabled: false };
    await reminders.save(disabled);
    assert.deepEqual(await reminders.get(), disabled);
    await reminders.save(configured);
    assert.deepEqual(await reminders.get(), configured);
  } finally {
    await reopened.closeAsync();
  }
});

test('pomiary walidują datę lokalną, rok przestępny i dokładność masy do grama', () => {
  const now = new Date(2024, 1, 29, 23, 45);
  assert.deepEqual(parseMeasurement({ localDate: '2024-02-29', weight: ' 81,125 ' }, now), {
    id: undefined, localDate: '2024-02-29', weightG: 81125,
  });
  assert.equal(parseMeasurement({ localDate: '2024-02-28', weight: '81.05' }, now).weightG, 81050);
  for (const localDate of ['0000-01-01', '2023-02-29', '2024-02-30', '2024-2-29']) {
    assert.throws(() => parseMeasurement({ localDate, weight: '80' }, now), /poprawną datę/);
  }
  assert.throws(() => parseMeasurement({ localDate: '2024-03-01', weight: '80' }, now), /wcześniejszą datę/);
  for (const weight of ['', '0', '-80', '80.0001', 'Infinity']) {
    assert.throws(() => parseMeasurement({ localDate: '2024-02-29', weight }, now), /dodatnią masę/);
  }
});

test('pomiary zachowują dane po restarcie i konflikcie dat, a korekty nie wpływają na XP', async (context) => {
  const file = databaseFile(context);
  const first = openTestDatabase(file);
  const now = new Date(2024, 1, 29, 12);
  let latest;
  let earlier;
  try {
    const database = createDatabase(async () => first);
    const measurements = createMeasurementRepository(database);
    const progress = createProgressRepository(database);
    const baseline = await progress.get(now);

    const writes = await Promise.allSettled([
      measurements.save({ localDate: '2024-02-27', weight: '81.5' }),
      measurements.save({ localDate: '2024-02-27', weight: '90' }),
    ]);
    assert.equal(writes[0].status, 'fulfilled');
    assert.equal(writes[1].status, 'rejected');
    assert.match(writes[1].reason.message, /27\.02\.2024 już istnieje/);
    await measurements.save({ localDate: '2024-02-24', weight: '81,125' });
    [latest, earlier] = await measurements.list();
    assert.deepEqual([latest.weightG, earlier.weightG], [81500, 81125]);

    await assert.rejects(measurements.save({ ...earlier, localDate: latest.localDate, weight: '90' }), /już istnieje/);
    assert.deepEqual(await measurements.list(), [latest, earlier]);
    await measurements.save({ id: earlier.id, localDate: '2024-02-28', weight: '81,05' });
    assert.deepEqual(await progress.get(now), baseline);
  } finally {
    await first.closeAsync();
  }

  const reopened = openTestDatabase(file);
  try {
    const database = createDatabase(async () => reopened);
    const measurements = createMeasurementRepository(database);
    const [corrected, previous] = await measurements.list();
    assert.deepEqual({ ...corrected }, { id: earlier.id, localDate: '2024-02-28', weightG: 81050 });
    assert.deepEqual(previous, latest);
    await measurements.remove(earlier.id);
    assert.deepEqual(await measurements.list(), [latest]);
    await assert.rejects(measurements.save({ ...earlier, weight: '80' }), /niedostępny/);
    assert.equal((await createProgressRepository(database).get(now)).character.xp, 0);
  } finally {
    await reopened.closeAsync();
  }
});

test('progres ćwiczenia łączy zapisane serie z różnych planów, uwzględnia skrócenie i zachowuje migawki', async (context) => {
  const connection = openTestDatabase(databaseFile(context));
  try {
    const database = createDatabase(async () => connection);
    const sessions = createSessionRepository(database);
    const workouts = createWorkoutRepository(database);
    const exercises = await workouts.listExercises();
    const plank = exercises.find(({ id }) => id === 'plank');
    const row = exercises.find(({ id }) => id === 'single-arm-row');
    const draft = { exercise: plank, sets: '2', min: '20', max: '45' };
    const a = await workouts.saveTemplate({ name: 'Plan A z deską', exercises: [draft, { ...draft, sets: '1' }] });
    const b = await workouts.saveTemplate({ name: 'Plan B z deską', exercises: [draft] });
    const other = await workouts.saveTemplate({ name: 'Plan z wiosłowaniem', exercises: [{ ...draft, exercise: row }] });

    const older = await sessions.start(a);
    const [first, second] = (await sessions.getInProgress(older)).exercises;
    await sessions.saveExerciseNote(older, first.id, 'Za łatwo');
    assert.equal((await sessions.getInProgress(older)).exercises[1].note, null);
    await sessions.saveSet(older, first.id, 2, { weightG: 0, result: 25 });
    await sessions.saveSet(older, first.id, 1, { weightG: 0, result: 30 });
    await sessions.saveSet(older, second.id, 1, { weightG: 0, result: 31 });
    await sessions.finish(older, false);

    const newer = await sessions.start(b);
    const [third] = (await sessions.getInProgress(newer)).exercises;
    await sessions.saveSet(newer, third.id, 1, { weightG: 2500, result: 40 });
    await sessions.finish(newer, true);

    const discarded = await sessions.start(other);
    const [fourth] = (await sessions.getInProgress(discarded)).exercises;
    await sessions.saveSet(discarded, fourth.id, 1, { weightG: 8000, result: 12 });
    await sessions.discard(discarded);
    await assert.rejects(sessions.saveExerciseNote(discarded, fourth.id, 'Odrzucony trening'), /nie jest dostępna/);
    const active = await sessions.start(a);
    const [fifth] = (await sessions.getInProgress(active)).exercises;
    assert.equal(fifth.note, null);
    await assert.rejects(sessions.saveExerciseNote(active, first.id, 'Inny trening'), /nie jest dostępna/);
    await sessions.saveSet(active, fifth.id, 1, { weightG: 0, result: 45 });

    await workouts.archiveTemplate(a);
    await workouts.saveTemplate({ id: b, name: 'Plan B po korekcie', exercises: [{ ...draft, exercise: row }] });
    await database.transaction(async (db) => {
      await db.runAsync("UPDATE exercises SET name = 'Deska' WHERE id = 'plank'");
      await db.runAsync('UPDATE workout_sessions SET completed_local_date = ? WHERE id = ?', ['2024-02-25', older]);
      await db.runAsync('UPDATE workout_sessions SET completed_local_date = ? WHERE id = ?', ['2024-02-28', newer]);
    });

    assert.deepEqual((await sessions.listRecordedExercises()).map(({ id, name }) => [id, name]), [['plank', 'Deska']]);
    const { history } = await sessions.getExerciseHistory('plank');
    assert.deepEqual(history.map(({ id, name, completedDate, isShort }) => [id, name, completedDate, isShort]), [
      [newer, 'Plan B z deską', '2024-02-28', 1], [older, 'Plan A z deską', '2024-02-25', 0],
    ]);
    assert.deepEqual(history.flatMap(({ entries }) => entries.map(({ exercise, recordedSets }) => [
      exercise.name, exercise.unit, recordedSets.map(({ number, weightG, result }) => [number, weightG, result]),
    ])), [
      ['Deska (plank)', 'seconds', [[1, 2500, 40]]],
      ['Deska (plank)', 'seconds', [[1, 0, 30], [2, 0, 25]]],
      ['Deska (plank)', 'seconds', [[1, 0, 31]]],
    ]);
    await sessions.deleteCompleted(newer);
    assert.deepEqual((await sessions.getExerciseHistory('plank')).history.map(({ id }) => id), [older]);
    await sessions.deleteCompleted(older);
    assert.deepEqual(await sessions.listRecordedExercises(), []);
  } finally {
    await connection.closeAsync();
  }
});

test('pierwszy start migruje bazę, drugi zachowuje zmienione dane i wszystkie nawyki', async (context) => {
  const file = databaseFile(context);
  const first = openTestDatabase(file);
  try {
    let opens = 0;
    const database = createDatabase(async () => {
      opens += 1;
      return first;
    });
    await Promise.all([database.ready(), database.ready()]);
    assert.equal(opens, 1);
    assert.deepEqual(await database.read(habitLabels), [
      ['creatine', 'Kreatyna'],
      ['protein', 'Białko'],
      ['vitamin-d', 'Witamina D'],
    ]);

    await database.transaction(async (db) => {
      await db.runAsync('UPDATE habits SET label = ? WHERE id = ?', ["Białko po treningu 'A'", 'protein']);
      await db.runAsync(
        'INSERT INTO habit_logs (id, habit_id, local_date) VALUES (?, ?, ?)',
        ['log-1', 'protein', '2026-12-15'],
      );
    });
  } finally {
    await first.closeAsync();
  }

  const second = openTestDatabase(file);
  try {
    const database = createDatabase(async () => second);
    await database.ready();
    assert.deepEqual(await database.read(habitLabels), [
      ['creatine', 'Kreatyna'],
      ['protein', "Białko po treningu 'A'"],
      ['vitamin-d', 'Witamina D'],
    ]);
    assert.equal((await database.read((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, 5);
    assert.equal((await database.read((db) => db.getFirstAsync('PRAGMA journal_mode'))).journal_mode, 'wal');
    assert.equal((await database.read((db) => db.getFirstAsync('PRAGMA foreign_keys'))).foreign_keys, 1);
    assert.equal(
      (await database.read((db) => db.getFirstAsync('SELECT local_date FROM habit_logs'))).local_date,
      '2026-12-15',
    );
  } finally {
    await second.closeAsync();
  }
});

test('migracja z wersji 3 dodaje aktywną Witaminę D i zachowuje ustawienia oraz wpisy nawyków', async (context) => {
  const file = databaseFile(context);
  const base = openTestDatabase(file);
  const date = '2026-12-15';
  try {
    const database = createDatabase(async () => base);
    const habits = createHabitRepository(database);
    await habits.setLabel('protein', 'Koktajl białkowy');
    await habits.setActive('creatine', false);
    await habits.setDone('protein', date, true);
    await habits.setDone('creatine', date, true);
    await base.execAsync(`
      ALTER TABLE session_exercises DROP COLUMN note;
      DELETE FROM habits WHERE id = 'vitamin-d';
      PRAGMA user_version = 3;
    `);
  } finally {
    await base.closeAsync();
  }

  const upgraded = openTestDatabase(file);
  try {
    const habits = createHabitRepository(createDatabase(async () => upgraded));
    assert.deepEqual(await habits.list(), [
      { id: 'protein', label: 'Koktajl białkowy', isActive: true },
      { id: 'creatine', label: 'Kreatyna', isActive: false },
      { id: 'vitamin-d', label: 'Witamina D', isActive: true },
    ]);
    assert.deepEqual((await habits.listLogs(date, date)).map(({ habitId }) => habitId).sort(), ['creatine', 'protein']);
  } finally {
    await upgraded.closeAsync();
  }
});

test('odhaczenia nie duplikują się, a cofnięcie dotyczy tylko wybranego nawyku i daty', async (context) => {
  const connection = openTestDatabase(databaseFile(context));
  try {
    const habits = createHabitRepository(createDatabase(async () => connection));
    const today = '2026-12-16';
    const yesterday = '2026-12-15';
    await Promise.all([
      habits.setDone('protein', today, true),
      habits.setDone('protein', today, true),
      habits.setDone('creatine', today, true),
      habits.setDone('vitamin-d', today, true),
      habits.setDone('protein', yesterday, true),
    ]);
    assert.equal((await habits.listLogs(today, today)).length, 3);
    await habits.setDone('protein', today, false);
    await habits.setDone('protein', today, false);
    await assert.rejects(habits.setDone('protein', '2026-02-30', true), /Nieprawidłowa data/);
    assert.deepEqual((await habits.listLogs(today, today)).map(({ habitId }) => habitId).sort(), ['creatine', 'vitamin-d']);
    assert.deepEqual((await habits.listLogs(yesterday, yesterday)).map((row) => ({ ...row })), [
      { habitId: 'protein', localDate: yesterday },
    ]);
    assert.deepEqual(await habits.listLogs('2026-12-17', '2026-12-17'), []);
  } finally {
    await connection.closeAsync();
  }
});

test('zmiana nazwy i ukrycie zachowują identyfikator oraz wpis nawyku po restarcie', async (context) => {
  const file = databaseFile(context);
  const first = openTestDatabase(file);
  const date = '2026-12-15';
  try {
    const habits = createHabitRepository(createDatabase(async () => first));
    await habits.setDone('protein', date, true);
    await assert.rejects(habits.setLabel('protein', '  '), /Nazwa nawyku jest wymagana/);
    await habits.setLabel('protein', "  Białko po treningu 'A'  ");
    await habits.setActive('protein', false);
  } finally {
    await first.closeAsync();
  }
  const reopened = openTestDatabase(file);
  try {
    const habits = createHabitRepository(createDatabase(async () => reopened));
    assert.deepEqual(await habits.list(), [
      { id: 'protein', label: "Białko po treningu 'A'", isActive: false },
      { id: 'creatine', label: 'Kreatyna', isActive: true },
      { id: 'vitamin-d', label: 'Witamina D', isActive: true },
    ]);
    await habits.setActive('protein', true);
    assert.equal((await habits.list()).find(({ id }) => id === 'protein').isActive, true);
    assert.deepEqual((await habits.listLogs(date, date)).map((row) => ({ ...row })), [
      { habitId: 'protein', localDate: date },
    ]);
  } finally {
    await reopened.closeAsync();
  }
});

test('licznik i XP zaliczają pełne i skrócone sesje, a korekty przeliczają postęp', async (context) => {
  const connection = openTestDatabase(databaseFile(context));
  try {
    const database = createDatabase(async () => connection);
    const sessions = createSessionRepository(database);
    const habits = createHabitRepository(database);
    const progress = createProgressRepository(database);
    await database.transaction(async (db) => {
      for (const [id, status, date, isShort] of [
        ['monday', 'completed', '2026-12-07', 0],
        ['sunday-short', 'completed', '2026-12-13', 1],
        ['discarded', 'discarded', null, 0],
        ['in-progress', 'in_progress', null, 0],
      ]) {
        await db.runAsync(`
          INSERT INTO workout_sessions (id, template_id, template_name_snapshot, started_at_utc,
            finished_at_utc, completed_local_date, status, is_short)
          VALUES (?, 'fbw-a', 'FBW A', '2026-12-07T10:00:00Z', ?, ?, ?, ?)
        `, [id, date && `${date}T11:00:00Z`, date, status, isShort]);
      }
    });

    const sunday = new Date(2026, 11, 13, 23, 59);
    const monday = new Date(2026, 11, 14);
    assert.equal(await sessions.countCompletedThisWeek(sunday), 2);
    assert.equal(await sessions.countCompletedThisWeek(monday), 0);

    const beforeHabits = await progress.get(sunday);
    assert.equal(beforeHabits.character.xp, 100);
    assert.equal(beforeHabits.character.avatarLevel, 2);
    assert.equal(beforeHabits.currentWeek.workoutCount, 2);

    const dates = getRecentLocalDates(sunday, 7);
    for (const date of dates) {
      await habits.setDone('protein', date, true);
      await habits.setDone('creatine', date, true);
    }
    assert.equal((await progress.get(sunday)).character.xp, 128);
    for (const date of dates) {
      await habits.setDone('vitamin-d', date, true);
    }
    await habits.setDone('vitamin-d', '2026-12-13', true);
    await habits.setActive('vitamin-d', false);
    assert.equal((await progress.get(sunday)).character.xp, 142);

    const nextWeek = await progress.get(monday);
    assert.equal(nextWeek.character.xp, 142);
    assert.equal(nextWeek.currentWeek.workoutCount, 0);
    assert.deepEqual(nextWeek.history, [{ start: '2026-12-07', end: '2026-12-13', workoutCount: 2, xp: 142 }]);

    await habits.setDone('vitamin-d', '2026-12-13', false);
    assert.equal((await progress.get(sunday)).character.xp, 140);
    await sessions.deleteCompleted('sunday-short');
    assert.equal(await sessions.countCompletedThisWeek(sunday), 1);
    const corrected = await progress.get(sunday);
    assert.equal(corrected.character.xp, 80);
    assert.equal(corrected.character.level, 1);
    assert.equal(corrected.character.avatarLevel, 1);
    assert.deepEqual(corrected.currentWeek, { start: '2026-12-07', end: '2026-12-13', workoutCount: 1, xp: 80 });
  } finally {
    await connection.closeAsync();
  }
});

test('migracje zachowują plan i zapis treningu z bazy v1 oraz dodają plany FBW', async (context) => {
  const file = databaseFile(context);
  const connection = openTestDatabase(file);
  try {
    await connection.execAsync(`
      CREATE TABLE workout_templates (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, archived_at TEXT);
      CREATE TABLE exercises (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, archived_at TEXT);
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
        status TEXT NOT NULL,
        is_short INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE session_exercises (
        id TEXT PRIMARY KEY NOT NULL,
        session_id TEXT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
        exercise_id TEXT NOT NULL REFERENCES exercises(id),
        exercise_name_snapshot TEXT NOT NULL,
        position INTEGER NOT NULL,
        target_sets INTEGER NOT NULL,
        reps_min INTEGER NOT NULL,
        reps_max INTEGER NOT NULL
      );
      CREATE TABLE workout_sets (
        id TEXT PRIMARY KEY NOT NULL,
        session_exercise_id TEXT NOT NULL REFERENCES session_exercises(id) ON DELETE CASCADE,
        set_no INTEGER NOT NULL,
        weight_g INTEGER NOT NULL,
        reps INTEGER NOT NULL
      );
      CREATE TABLE habits (
        id TEXT PRIMARY KEY NOT NULL,
        label TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
      );
      INSERT INTO habits (id, label) VALUES ('protein', 'Białko'), ('creatine', 'Kreatyna');
      INSERT INTO workout_templates (id, name) VALUES ('legacy', 'Mój plan');
      INSERT INTO exercises (id, name) VALUES ('legacy-exercise', 'Wspięcia');
      INSERT INTO template_exercises VALUES ('legacy-entry', 'legacy', 'legacy-exercise', 0, 3, 10, 14);
      INSERT INTO workout_sessions VALUES (
        'legacy-session', 'legacy', 'Dawny plan', '2026-12-15T17:00:00.000Z',
        '2026-12-15T17:30:00.000Z', '2026-12-15', 'completed', 1
      );
      INSERT INTO session_exercises VALUES ('legacy-session-entry', 'legacy-session', 'legacy-exercise', 'Dawne wspięcia', 0, 3, 10, 12);
      INSERT INTO workout_sets VALUES ('legacy-set', 'legacy-session-entry', 1, 1500, 11);
      PRAGMA user_version = 1;
    `);
    const database = createDatabase(async () => connection);
    const repository = createWorkoutRepository(database);
    const templates = await repository.listTemplates();
    assert.deepEqual(templates.map(({ name, exerciseCount }) => [name, exerciseCount]), [
      ['Mój plan', 1], ['Trening A', 6], ['Trening B', 7],
    ]);
    assert.deepEqual((await repository.getTemplate('legacy')).exercises, [{
      id: 'legacy-entry',
      exercise: { id: 'legacy-exercise', name: 'Wspięcia', unit: 'reps' },
      sets: 3, min: 10, max: 14,
    }]);
    const sessions = createSessionRepository(database);
    assert.deepEqual(await sessions.getCompleted('legacy-session'), {
      id: 'legacy-session', name: 'Dawny plan', completedDate: '2026-12-15', isShort: 1,
      exercises: [{
        id: 'legacy-session-entry', exercise: { id: 'legacy-exercise', name: 'Dawne wspięcia', unit: 'reps' },
        sets: 3, min: 10, max: 12, note: null, recordedSets: [{ number: 1, weightG: 1500, result: 11 }],
        previousSets: [], previousNote: null,
      }],
    });
    await sessions.saveExerciseNote('legacy-session', 'legacy-session-entry', 'Za łatwo');
    assert.equal((await sessions.getCompleted('legacy-session')).exercises[0].note, 'Za łatwo');

    const a = await repository.getTemplate('fbw-a');
    const b = await repository.getTemplate('fbw-b');
    assert.deepEqual(
      a.exercises.map(({ exercise, sets, min, max }) => [exercise.id, exercise.unit, sets, min, max]),
      [
        ['floor-press', 'reps', 2, 8, 12], ['goblet-squat', 'reps', 2, 10, 15],
        ['single-arm-row', 'reps', 2, 10, 12], ['romanian-deadlift', 'reps', 2, 10, 12],
        ['lateral-raise', 'reps', 2, 12, 20], ['biceps-curl', 'reps', 2, 10, 15],
      ],
    );
    assert.deepEqual(
      b.exercises.map(({ exercise, sets, min, max }) => [exercise.id, exercise.unit, sets, min, max]),
      [
        ['push-up', 'reps', 2, 8, 15], ['split-squat', 'reps', 2, 8, 12],
        ['two-arm-row', 'reps', 2, 10, 12], ['overhead-press', 'reps', 2, 8, 12],
        ['glute-bridge', 'reps', 2, 12, 15], ['triceps-extension', 'reps', 2, 10, 15],
        ['plank', 'seconds', 2, 20, 45],
      ],
    );
  } finally {
    await connection.closeAsync();
  }
});

test('sesja zachowuje serie i notatki po ponownym otwarciu, a wielokrotny zapis i zakończenie pozostają pojedyncze', async (context) => {
  const file = databaseFile(context);
  const first = openTestDatabase(file);
  let templateId;
  let sessionId;
  try {
    const database = createDatabase(async () => first);
    const templates = createWorkoutRepository(database);
    const sessions = createSessionRepository(database);
    templateId = await templates.saveTemplate({
      name: 'Trening z deską',
      exercises: [{ exercise: { name: 'Deska bokiem', unit: 'seconds' }, sets: '2', min: '20', max: '45' }],
    });

    await first.execAsync(`
      CREATE TRIGGER reject_snapshot BEFORE INSERT ON session_exercises
      BEGIN SELECT RAISE(ABORT, 'snapshot rejected'); END;
    `);
    await assert.rejects(sessions.start(templateId), /snapshot rejected/);
    assert.equal(await sessions.getActive(), null);
    await first.execAsync('DROP TRIGGER reject_snapshot');

    const ids = await Promise.all([sessions.start(templateId), sessions.start('fbw-a')]);
    sessionId = ids[0];
    assert.equal(ids[1], sessionId);
    assert.equal((await sessions.getActive()).id, sessionId);
    assert.deepEqual(await sessions.listCompleted(), []);
    await assert.rejects(sessions.finish(sessionId, true), /co najmniej jedną serię/);

    const [entry] = (await sessions.getInProgress(sessionId)).exercises;
    assert.equal(entry.note, null);
    await sessions.saveExerciseNote(sessionId, entry.id, 'Za łatwo');
    await sessions.saveExerciseNote(sessionId, entry.id, '  ');
    assert.equal((await sessions.getInProgress(sessionId)).exercises[0].note, null);
    await sessions.saveExerciseNote(sessionId, entry.id, '  Za łatwo\nNastępnym razem wydłuż czas.  ');
    assert.equal(nextSetNumber(entry), 1);
    await assert.rejects(sessions.saveSet(sessionId, entry.id, 3, { weightG: 0, result: 30 }), /nie jest dostępna/);
    await assert.rejects(sessions.saveSet(sessionId, entry.id, 1, { weightG: 0, result: 2.5 }), /Sprawdź dane/);
    await Promise.all([
      sessions.saveSet(sessionId, entry.id, 1, { weightG: 0, result: 25 }),
      sessions.saveSet(sessionId, entry.id, 1, { weightG: 0, result: 30 }),
    ]);
    await assert.rejects(sessions.finish(sessionId, false), /trening skrócony/);
  } finally {
    await first.closeAsync();
  }

  const reopened = openTestDatabase(file);
  try {
    const database = createDatabase(async () => reopened);
    const templates = createWorkoutRepository(database);
    const sessions = createSessionRepository(database);
    const progress = createProgressRepository(database);
    const [entry] = (await sessions.getInProgress(sessionId)).exercises;
    assert.equal(entry.exercise.unit, 'seconds');
    assert.equal(entry.note, 'Za łatwo\nNastępnym razem wydłuż czas.');
    assert.deepEqual(entry.recordedSets, [{ number: 1, weightG: 0, result: 30 }]);
    assert.equal(nextSetNumber(entry), 2);
    await sessions.saveSet(sessionId, entry.id, 2, { weightG: 0, result: 35 });
    const startDate = getLocalDate(new Date());
    assert.equal((await progress.get(new Date())).character.xp, 0);
    await Promise.all([sessions.finish(sessionId, false), sessions.finish(sessionId, false)]);
    assert.equal((await progress.get(new Date())).character.xp, 40);
    const [firstResult] = await sessions.listCompleted();
    assert.equal(firstResult.isShort, 0);
    assert.ok([startDate, getLocalDate(new Date())].includes(firstResult.completedDate));
    const finish = await database.read((db) => db.getFirstAsync(`
      SELECT COUNT(*) AS count, MAX(finished_at_utc) AS finishedAt FROM workout_sessions
    `));
    assert.equal(finish.count, 1);
    assert.equal(new Date(finish.finishedAt).toISOString(), finish.finishedAt);
    assert.equal(await sessions.getActive(), null);
    await assert.rejects(sessions.saveSet(sessionId, entry.id, 1, { weightG: 0, result: 31 }), /nie jest dostępna/);
    await sessions.discard(sessionId);

    const completed = await sessions.getCompleted(sessionId);
    assert.equal(completed.exercises[0].note, entry.note);
    await sessions.saveExerciseNote(sessionId, entry.id, 'Notatka poprawiona po treningu');
    const before = await sessions.getCompleted(sessionId);
    assert.deepEqual(before, {
      ...completed,
      exercises: [{ ...completed.exercises[0], note: 'Notatka poprawiona po treningu' }],
    });
    await templates.saveTemplate({
      id: templateId, name: 'Zmieniony plan',
      exercises: [{ exercise: entry.exercise, sets: '4', min: '40', max: '60' }],
    });
    await database.transaction((db) => db.runAsync(
      'UPDATE exercises SET name = ?, target_unit = ? WHERE id = ?', ['Nowa nazwa', 'reps', entry.exercise.id],
    ));
    await templates.archiveTemplate(templateId);
    assert.deepEqual(await sessions.getCompleted(sessionId), before);
    await assert.rejects(sessions.start(templateId), /niedostępny/);
    await sessions.deleteCompleted(sessionId);
    assert.deepEqual(await sessions.listCompleted(), []);
    assert.equal(await sessions.getCompleted(sessionId), null);
    assert.equal((await database.read((db) => db.getFirstAsync('SELECT COUNT(*) AS count FROM workout_sets'))).count, 0);
  } finally {
    await reopened.closeAsync();
  }
});

test('podpowiedzi zawierają zapisane serie i notatkę z ostatniego ukończonego treningu dla ćwiczenia', async (context) => {
  const connection = openTestDatabase(databaseFile(context));
  try {
    const database = createDatabase(async () => connection);
    const sessions = createSessionRepository(database);
    const templates = createWorkoutRepository(database);
    const original = await templates.getTemplate('fbw-a');
    const name = 'Wspólne ćwiczenie';
    const exercise = { exercise: original.exercises[0].exercise, sets: '2', min: '8', max: '12' };
    const otherExercise = { ...exercise, exercise: original.exercises[1].exercise };
    const template = await templates.saveTemplate({ name, exercises: [exercise, otherExercise] });

    const old = await sessions.start('fbw-a');
    const [oldEntry] = (await sessions.getInProgress(old)).exercises;
    await sessions.saveSet(old, oldEntry.id, 1, { weightG: 10000, result: 10 });
    await sessions.saveSet(old, oldEntry.id, 2, { weightG: 12000, result: 8 });
    await sessions.saveExerciseNote(old, oldEntry.id, 'Rozgrzewka z mniejszym ciężarem');
    await sessions.finish(old, true);
    assert.equal((await sessions.getCompleted(old)).isShort, 1);
    await database.transaction((db) => db.runAsync(`
      UPDATE workout_sessions SET finished_at_utc = ? WHERE id = ?
    `, [new Date(0).toISOString(), old]));

    const latest = await sessions.start(template);
    const [latestEntry, latestOtherEntry] = (await sessions.getInProgress(latest)).exercises;
    assert.deepEqual(latestEntry.previousSets, [
      { number: 1, weightG: 10000, result: 10 }, { number: 2, weightG: 12000, result: 8 },
    ]);
    assert.equal(latestEntry.previousNote, 'Rozgrzewka z mniejszym ciężarem');
    assert.equal(latestEntry.note, null);
    await sessions.saveSet(latest, latestEntry.id, 2, { weightG: 10500, result: 9 });
    await sessions.saveExerciseNote(latest, latestEntry.id, 'Zwolnij opuszczanie\nZachowaj ciężar');
    await sessions.saveExerciseNote(latest, latestOtherEntry.id, 'Sprawdź zakres ruchu');
    assert.equal(nextSetNumber((await sessions.getInProgress(latest)).exercises[0]), 1);
    await sessions.finish(latest, true);

    const discarded = await sessions.start('fbw-a');
    const [discardedEntry] = (await sessions.getInProgress(discarded)).exercises;
    await sessions.saveSet(discarded, discardedEntry.id, 1, { weightG: 1000, result: 3 });
    await sessions.saveExerciseNote(discarded, discardedEntry.id, 'Notatka z odrzuconego treningu');
    await sessions.deleteCompleted(discarded);
    assert.equal((await sessions.getActive()).id, discarded);
    await sessions.discard(discarded);
    await assert.rejects(sessions.finish(discarded, true), /nie jest już w toku/);
    assert.equal(await sessions.getCompleted(discarded), null);

    await templates.saveTemplate({ id: template, name, exercises: [{ ...exercise, sets: '1' }, otherExercise] });
    const next = await sessions.start(template);
    const [nextEntry, nextOtherEntry] = (await sessions.getInProgress(next)).exercises;
    assert.deepEqual(nextEntry.previousSets, [{ number: 2, weightG: 10500, result: 9 }]);
    assert.equal(nextEntry.previousNote, 'Zwolnij opuszczanie\nZachowaj ciężar');
    assert.equal(nextEntry.note, null);
    assert.deepEqual(nextOtherEntry.previousSets, []);
    assert.equal(nextOtherEntry.previousNote, 'Sprawdź zakres ruchu');
    await sessions.saveExerciseNote(latest, latestEntry.id, '');
    assert.equal((await sessions.getInProgress(next)).exercises[0].previousNote, null);
    await sessions.deleteCompleted(latest);
    const [updatedEntry] = (await sessions.getInProgress(next)).exercises;
    assert.deepEqual(updatedEntry.previousSets, latestEntry.previousSets);
    assert.equal(updatedEntry.previousNote, latestEntry.previousNote);
  } finally {
    await connection.closeAsync();
  }
});

test('obciążenie przyjmuje przecinek, kropkę i zero, a wynik pozostaje dodatnią liczbą całkowitą', () => {
  assert.deepEqual(parseSetValues(' 8,125 ', '12'), { weightG: 8125, result: 12 });
  assert.deepEqual(parseSetValues('0.035', '45'), { weightG: 35, result: 45 });
  assert.deepEqual(parseSetValues('0', '1'), { weightG: 0, result: 1 });
  assert.deepEqual(parseSetValues(',5', '2'), { weightG: 500, result: 2 });
  assert.equal(formatKilograms(10050), '10,05');
  assert.equal(formatKilograms(9007199254739999), '9007199254739,999');
  for (const weight of ['', '-1', '12,0001', '1e2', '9007199254741']) {
    assert.equal(typeof parseSetValues(weight, '1'), 'string');
  }
  for (const result of ['', '0', '-1', '1,5', '1e2', '9007199254740992']) {
    assert.equal(typeof parseSetValues('0', result), 'string');
  }
});

test('edytor zachowuje kolejność i wspólne ćwiczenia, wycofuje nieudany zapis i archiwizuje plan', async (context) => {
  const file = databaseFile(context);
  const connection = openTestDatabase(file);
  let customId;
  try {
    const repository = createWorkoutRepository(createDatabase(async () => connection));
    const original = await repository.getTemplate('fbw-a');
    const draft = {
      id: original.id,
      name: '  Mój trening A  ',
      exercises: original.exercises.map(({ id, exercise, sets, min, max }) => ({
        id, exercise, sets: String(sets), min: String(min), max: String(max),
      })).reverse(),
    };
    const reused = draft.exercises[0];
    await assert.rejects(repository.saveTemplate({ ...draft, name: ' ' }), /Podaj nazwę planu/);
    await assert.rejects(repository.saveTemplate({ ...draft, exercises: [] }), /co najmniej jedno ćwiczenie/);
    await assert.rejects(repository.saveTemplate({
      ...draft, exercises: [{ ...reused, exercise: { name: ' ', unit: 'reps' } }],
    }), /Podaj nazwę ćwiczenia/);
    await assert.rejects(repository.saveTemplate({
      ...draft, exercises: [{ ...reused, sets: '1.5' }],
    }), /dodatnie liczby całkowite/);
    await assert.rejects(repository.saveTemplate({
      ...draft, exercises: [{ ...reused, min: '20' }],
    }), /minimum musi być mniejsze lub równe maksimum/);
    await assert.rejects(repository.saveTemplate({
      ...draft, exercises: [reused, { ...reused, exercise: { ...reused.exercise, id: 'missing' } }],
    }), /Wybrane ćwiczenie jest niedostępne/);
    assert.deepEqual(await repository.getTemplate('fbw-a'), original);

    reused.sets = '3';
    await repository.saveTemplate(draft);
    customId = await repository.saveTemplate({
      name: 'Własny plan',
      exercises: [
        { exercise: reused.exercise, sets: '1', min: '8', max: '10' },
        { exercise: { name: 'Wspięcia', unit: 'reps' }, sets: '2', min: '10', max: '15' },
      ],
    });
    await repository.archiveTemplate('fbw-b');
  } finally {
    await connection.closeAsync();
  }

  const reopened = openTestDatabase(file);
  try {
    const repository = createWorkoutRepository(createDatabase(async () => reopened));
    const a = await repository.getTemplate('fbw-a');
    const custom = await repository.getTemplate(customId);
    assert.equal(a.name, 'Mój trening A');
    assert.deepEqual(a.exercises.map(({ exercise }) => exercise.id), [
      'biceps-curl', 'lateral-raise', 'romanian-deadlift', 'single-arm-row', 'goblet-squat', 'floor-press',
    ]);
    assert.equal(a.exercises[0].id, 'fbw-a-biceps-curl');
    assert.equal(a.exercises[0].sets, 3);
    assert.equal(a.exercises[0].exercise.id, custom.exercises[0].exercise.id);
    assert.equal(custom.exercises[1].exercise.name, 'Wspięcia');
    assert.equal(await repository.getTemplate('fbw-b'), null);
    assert.ok((await repository.listTemplates()).find(({ id }) => id === 'fbw-b').archivedAt);
    assert.equal((await repository.listExercises()).length, 14);
  } finally {
    await reopened.closeAsync();
  }
});

test('klucz obcy wycofuje całą transakcję, a oczekujące operacje działają po rollbacku', async (context) => {
  const connection = openTestDatabase(databaseFile(context));
  try {
    const database = createDatabase(async () => connection);
    const entered = Promise.withResolvers();
    const release = Promise.withResolvers();
    const failed = database.transaction(async (db) => {
      await db.runAsync('UPDATE habits SET label = ? WHERE id = ?', ['Tymczasowe', 'protein']);
      entered.resolve();
      await release.promise;
      await db.runAsync(
        'INSERT INTO habit_logs (id, habit_id, local_date) VALUES (?, ?, ?)',
        ['invalid', 'missing', '2026-12-15'],
      );
    });
    const failedAssertion = assert.rejects(failed, /FOREIGN KEY constraint failed/);

    await Promise.race([entered.promise, failed]);
    const read = database.read(habitLabels);
    const write = database.transaction((db) =>
      db.runAsync('UPDATE habits SET label = ? WHERE id = ?', ['Zapisane', 'protein']),
    );
    release.resolve();

    await failedAssertion;
    assert.deepEqual(await read, [['creatine', 'Kreatyna'], ['protein', 'Białko'], ['vitamin-d', 'Witamina D']]);
    await write;
    assert.deepEqual(await database.read(habitLabels), [
      ['creatine', 'Kreatyna'],
      ['protein', 'Zapisane'],
      ['vitamin-d', 'Witamina D'],
    ]);
  } finally {
    await connection.closeAsync();
  }
});

test('nieudana migracja zachowuje plik i wersję oraz blokuje odczyty aplikacji', async (context) => {
  const file = databaseFile(context);
  const existing = new DatabaseSync(file);
  try {
    existing.exec("CREATE TABLE settings (marker TEXT); INSERT INTO settings VALUES ('zachowany');");
    const database = createDatabase(async () => openTestDatabase(file));
    await assert.rejects(database.ready(), /table settings already exists/);
    await assert.rejects(database.read(habitLabels), /table settings already exists/);

    assert.equal(existing.prepare('PRAGMA user_version').get().user_version, 0);
    assert.equal(existing.prepare('SELECT marker FROM settings').get().marker, 'zachowany');
    assert.equal(existing.prepare("SELECT name FROM sqlite_schema WHERE name = 'habits'").get(), undefined);
  } finally {
    existing.close();
  }
});
