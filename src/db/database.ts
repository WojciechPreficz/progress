import { openDatabaseAsync } from 'expo-sqlite';

import { createDatabase } from './connection';
import { createSessionRepository } from './sessions';
import { createWorkoutRepository } from './workouts';

export const database = createDatabase(() => openDatabaseAsync('forma-rpg.db'));
export const workouts = createWorkoutRepository(database);
export const sessions = createSessionRepository(database);

export function listHabits() {
  return database.read((db) =>
    db.getAllAsync<{ id: string; label: string }>('SELECT id, label FROM habits ORDER BY id DESC'),
  );
}
