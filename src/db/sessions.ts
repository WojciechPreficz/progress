import type { SQLiteDatabase } from 'expo-sqlite';

import { getLocalDate, getLocalWeekRange } from '../domain/dates.ts';
import type { CompletedSessionSummary, SessionExercise, SessionSummary, SetValues, WorkoutSet } from '../domain/sessions.ts';
import type { TargetUnit } from '../domain/workouts.ts';
import type { createDatabase } from './connection.ts';

type ReadConnection = Pick<SQLiteDatabase, 'getFirstAsync' | 'getAllAsync'>;
type SetRow = WorkoutSet & { entryId: string };

const activeSessionQuery = `
  SELECT id, template_name_snapshot AS name FROM workout_sessions WHERE status = 'in_progress'
`;

const historyQuery = `
  SELECT id, template_name_snapshot AS name, completed_local_date AS completedDate, is_short AS isShort
  FROM workout_sessions WHERE status = 'completed'
`;

function groupSets(rows: SetRow[]) {
  const byExercise = new Map<string, WorkoutSet[]>();
  for (const { entryId, ...set } of rows) {
    const saved = byExercise.get(entryId);
    if (saved) {
      saved.push(set);
    } else {
      byExercise.set(entryId, [set]);
    }
  }
  return byExercise;
}

async function loadExercises(db: ReadConnection, sessionId: string, includePrevious: boolean): Promise<SessionExercise[]> {
  const rows = await db.getAllAsync<{
    id: string; exerciseId: string; name: string; unit: TargetUnit; sets: number; min: number; max: number;
  }>(`
    SELECT id, exercise_id AS exerciseId, exercise_name_snapshot AS name, target_unit AS unit,
      target_sets AS sets, target_min AS min, target_max AS max
    FROM session_exercises WHERE session_id = ? ORDER BY position
  `, [sessionId]);

  const recorded = groupSets(await db.getAllAsync<SetRow>(`
    SELECT e.id AS entryId, w.set_no AS number, w.weight_g AS weightG, w.result
    FROM session_exercises e JOIN workout_sets w ON w.session_exercise_id = e.id
    WHERE e.session_id = ? ORDER BY w.set_no
  `, [sessionId]));

  const previous = includePrevious ? groupSets(await db.getAllAsync<SetRow>(`
    SELECT e.id AS entryId, w.set_no AS number, w.weight_g AS weightG, w.result
    FROM session_exercises e
    JOIN session_exercises earlier ON earlier.id = (
      SELECT p.id FROM session_exercises p JOIN workout_sessions s ON s.id = p.session_id
      WHERE p.exercise_id = e.exercise_id AND s.status = 'completed'
        AND EXISTS (SELECT 1 FROM workout_sets WHERE session_exercise_id = p.id)
      ORDER BY s.finished_at_utc DESC, s.id DESC, p.position
      LIMIT 1
    ) AND earlier.target_unit = e.target_unit
    JOIN workout_sets w ON w.session_exercise_id = earlier.id AND w.set_no <= e.target_sets
    WHERE e.session_id = ? ORDER BY w.set_no
  `, [sessionId])) : undefined;

  return rows.map(({ exerciseId, name, unit, ...entry }) => ({
    ...entry,
    exercise: { id: exerciseId, name, unit },
    recordedSets: recorded.get(entry.id) ?? [],
    previousSets: previous?.get(entry.id) ?? [],
  }));
}

export class SessionValidationError extends Error {}

export function createSessionRepository(database: ReturnType<typeof createDatabase>) {
  return {
    getActive: () => database.read((db) => db.getFirstAsync<SessionSummary>(activeSessionQuery)),

    getInProgress: (id: string) => database.read(async (db) => {
      const session = await db.getFirstAsync<SessionSummary>(`${activeSessionQuery} AND id = ?`, [id]);
      return session && { ...session, exercises: await loadExercises(db, id, true) };
    }),

    listCompleted: () => database.read((db) => db.getAllAsync<CompletedSessionSummary>(`
      ${historyQuery} ORDER BY finished_at_utc DESC, id DESC
    `)),

    countCompletedThisWeek: (date: Date) => database.read(async (db) => {
      const { start, end } = getLocalWeekRange(date);
      const result = await db.getFirstAsync<{ count: number }>(`
        SELECT COUNT(*) AS count FROM workout_sessions
        WHERE status = 'completed' AND completed_local_date BETWEEN ? AND ?
      `, [start, end]);
      return result?.count ?? 0;
    }),

    getCompleted: (id: string) => database.read(async (db) => {
      const session = await db.getFirstAsync<CompletedSessionSummary>(`${historyQuery} AND id = ?`, [id]);
      return session && { ...session, exercises: await loadExercises(db, id, false) };
    }),

    start: (templateId: string) => database.transaction(async (db) => {
      const active = await db.getFirstAsync<SessionSummary>(activeSessionQuery);
      if (active) {
        return active.id;
      }

      const created = await db.getFirstAsync<{ id: string }>(`
        INSERT INTO workout_sessions (id, template_id, template_name_snapshot, started_at_utc, status)
        SELECT lower(hex(randomblob(16))), t.id, t.name, ?, 'in_progress'
        FROM workout_templates t WHERE t.id = ? AND t.archived_at IS NULL
          AND EXISTS (SELECT 1 FROM template_exercises WHERE template_id = t.id)
        RETURNING id
      `, [new Date().toISOString(), templateId]);
      if (!created) {
        throw new SessionValidationError('Ten plan treningowy jest niedostępny.');
      }

      await db.runAsync(`
        INSERT INTO session_exercises
          (id, session_id, exercise_id, exercise_name_snapshot, position, target_sets, target_min, target_max, target_unit)
        SELECT lower(hex(randomblob(16))), ?, x.id, x.name, e.position, e.target_sets, e.target_min, e.target_max, x.target_unit
        FROM template_exercises e JOIN exercises x ON x.id = e.exercise_id
        WHERE e.template_id = ?
      `, [created.id, templateId]);
      return created.id;
    }),

    saveSet: (sessionId: string, exerciseId: string, number: number, { weightG, result }: SetValues) =>
      database.transaction(async (db) => {
        if (![number, weightG, result].every(Number.isSafeInteger) || number < 1 || weightG < 0 || result < 1) {
          throw new SessionValidationError('Sprawdź dane serii i spróbuj ponownie.');
        }

        const saved = await db.runAsync(`
          INSERT INTO workout_sets (id, session_exercise_id, set_no, weight_g, result)
          SELECT lower(hex(randomblob(16))), e.id, ?, ?, ?
          FROM session_exercises e JOIN workout_sessions s ON s.id = e.session_id
          WHERE s.id = ? AND s.status = 'in_progress' AND e.id = ? AND ? <= e.target_sets
          ON CONFLICT (session_exercise_id, set_no) DO UPDATE SET weight_g = excluded.weight_g, result = excluded.result
        `, [number, weightG, result, sessionId, exerciseId, number]);
        if (!saved.changes) {
          throw new SessionValidationError('Ta seria nie jest dostępna do edycji.');
        }
      }),

    finish: (id: string, allowShort: boolean) => database.transaction(async (db) => {
      const session = await db.getFirstAsync<{
        status: 'in_progress' | 'completed' | 'discarded'; hasSets: 0 | 1; isShort: 0 | 1;
      }>(`
        SELECT s.status,
          EXISTS (
            SELECT 1 FROM session_exercises e JOIN workout_sets w ON w.session_exercise_id = e.id
            WHERE e.session_id = s.id
          ) AS hasSets,
          EXISTS (
            SELECT 1 FROM session_exercises e WHERE e.session_id = s.id AND e.target_sets > (
              SELECT COUNT(*) FROM workout_sets WHERE session_exercise_id = e.id AND set_no <= e.target_sets
            )
          ) AS isShort
        FROM workout_sessions s WHERE s.id = ?
      `, [id]);
      if (session?.status === 'completed') {
        return;
      }
      if (session?.status !== 'in_progress') {
        throw new SessionValidationError('Ten trening nie jest już w toku.');
      }
      if (!session.hasSets) {
        throw new SessionValidationError('Zapisz co najmniej jedną serię, aby zakończyć trening.');
      }
      if (session.isShort && !allowShort) {
        throw new SessionValidationError('Aby zapisać ten trening, wybierz „Zakończ jako trening skrócony”.');
      }

      const finished = new Date();
      await db.runAsync(`
        UPDATE workout_sessions SET status = 'completed', finished_at_utc = ?, completed_local_date = ?, is_short = ?
        WHERE id = ? AND status = 'in_progress'
      `, [finished.toISOString(), getLocalDate(finished), session.isShort, id]);
    }),

    discard: (id: string) => database.transaction(async (db) => {
      await db.runAsync("UPDATE workout_sessions SET status = 'discarded' WHERE id = ? AND status = 'in_progress'", [id]);
    }),

    deleteCompleted: (id: string) => database.transaction(async (db) => {
      await db.runAsync("DELETE FROM workout_sessions WHERE id = ? AND status = 'completed'", [id]);
    }),
  };
}
