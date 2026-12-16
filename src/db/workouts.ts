import {
  type Exercise,
  type TargetUnit,
  type TemplateDraft,
  type TemplateSummary,
  type WorkoutTemplate,
  validateTemplate,
} from '../domain/workouts.ts';
import type { createDatabase } from './connection.ts';

type ExerciseRow = {
  id: string;
  exerciseId: string;
  name: string;
  unit: TargetUnit;
  sets: number;
  min: number;
  max: number;
};

export function createWorkoutRepository(database: ReturnType<typeof createDatabase>) {
  return {
    listTemplates: () => database.read((db) => db.getAllAsync<TemplateSummary>(`
      SELECT t.id, t.name, t.archived_at AS archivedAt, COUNT(e.id) AS exerciseCount
      FROM workout_templates t
      LEFT JOIN template_exercises e ON e.template_id = t.id
      GROUP BY t.id
      ORDER BY t.archived_at IS NOT NULL, t.name COLLATE NOCASE, t.id
    `)),

    listExercises: () => database.read((db) => db.getAllAsync<Exercise>(`
      SELECT id, name, target_unit AS unit FROM exercises
      WHERE archived_at IS NULL
      ORDER BY name COLLATE NOCASE, id
    `)),

    getTemplate: (id: string) => database.read(async (db): Promise<WorkoutTemplate | null> => {
      const template = await db.getFirstAsync<Pick<WorkoutTemplate, 'id' | 'name'>>(
        'SELECT id, name FROM workout_templates WHERE id = ? AND archived_at IS NULL', [id],
      );
      if (!template) {
        return null;
      }
      const rows = await db.getAllAsync<ExerciseRow>(`
        SELECT e.id, x.id AS exerciseId, x.name, x.target_unit AS unit,
          e.target_sets AS sets, e.target_min AS min, e.target_max AS max
        FROM template_exercises e JOIN exercises x ON x.id = e.exercise_id
        WHERE e.template_id = ?
        ORDER BY e.position
      `, [id]);
      return {
        ...template,
        exercises: rows.map(({ exerciseId, name, unit, ...entry }) => ({
          ...entry, exercise: { id: exerciseId, name, unit },
        })),
      };
    }),

    async saveTemplate(draft: TemplateDraft) {
      const template = validateTemplate(draft);
      return database.transaction(async (db) => {
        let { id } = template;
        if (id) {
          const result = await db.runAsync(
            'UPDATE workout_templates SET name = ? WHERE id = ? AND archived_at IS NULL',
            [template.name, id],
          );
          if (result.changes === 0) {
            throw new Error('Plan treningowy jest niedostępny.');
          }
          await db.runAsync('DELETE FROM template_exercises WHERE template_id = ?', [id]);
        } else {
          const inserted = await db.getFirstAsync<{ id: string }>(
            'INSERT INTO workout_templates (id, name) VALUES (lower(hex(randomblob(16))), ?) RETURNING id',
            [template.name],
          );
          if (!inserted) {
            throw new Error('Nie udało się utworzyć planu.');
          }
          id = inserted.id;
        }

        for (const [position, entry] of template.exercises.entries()) {
          const { exercise } = entry;
          const existing = 'id' in exercise
            ? await db.getFirstAsync<{ id: string }>(
              'SELECT id FROM exercises WHERE id = ? AND archived_at IS NULL', [exercise.id],
            )
            : await db.getFirstAsync<{ id: string }>(
              `INSERT INTO exercises (id, name, target_unit)
               VALUES (lower(hex(randomblob(16))), ?, ?) RETURNING id`,
              [exercise.name, exercise.unit],
            );
          if (!existing) {
            throw new Error('Wybrane ćwiczenie jest niedostępne.');
          }
          await db.runAsync(
            `INSERT INTO template_exercises
               (id, template_id, exercise_id, position, target_sets, target_min, target_max)
             VALUES (COALESCE(?, lower(hex(randomblob(16)))), ?, ?, ?, ?, ?, ?)`,
            [entry.id ?? null, id, existing.id, position, entry.sets, entry.min, entry.max],
          );
        }
        return id;
      });
    },

    archiveTemplate: (id: string) => database.transaction(async (db) => {
      await db.runAsync(
        'UPDATE workout_templates SET archived_at = ? WHERE id = ? AND archived_at IS NULL',
        [new Date().toISOString(), id],
      );
    }),
  };
}
