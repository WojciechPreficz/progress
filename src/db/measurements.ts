import { formatLocalDate } from '../domain/dates.ts';
import { MeasurementValidationError, parseMeasurement, type BodyMeasurement, type MeasurementDraft } from '../domain/measurements.ts';
import type { createDatabase } from './connection.ts';

export function createMeasurementRepository(database: ReturnType<typeof createDatabase>) {
  return {
    list: () => database.read((db) => db.getAllAsync<BodyMeasurement>(`
      SELECT id, local_date AS localDate, weight_g AS weightG
      FROM body_measurements ORDER BY local_date DESC
    `)),

    save: (draft: MeasurementDraft) => database.transaction(async (db) => {
      const { id, localDate, weightG } = parseMeasurement(draft, new Date());
      const existing = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM body_measurements WHERE local_date = ?', [localDate],
      );
      if (existing && existing.id !== id) {
        throw new MeasurementValidationError(`Pomiar z ${formatLocalDate(localDate)} już istnieje. Otwórz go do edycji.`);
      }

      if (id === undefined) {
        await db.runAsync(`
          INSERT INTO body_measurements (id, local_date, weight_g)
          VALUES (lower(hex(randomblob(16))), ?, ?)
        `, [localDate, weightG]);
      } else {
        const updated = await db.runAsync(
          'UPDATE body_measurements SET local_date = ?, weight_g = ? WHERE id = ?', [localDate, weightG, id],
        );
        if (!updated.changes) {
          throw new MeasurementValidationError('Ten pomiar jest niedostępny.');
        }
      }
    }),

    remove: (id: string) => database.transaction(async (db) => {
      await db.runAsync('DELETE FROM body_measurements WHERE id = ?', [id]);
    }),
  };
}
