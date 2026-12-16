import { openDatabaseAsync } from 'expo-sqlite';

import { createDatabase } from './connection';

export const database = createDatabase(() => openDatabaseAsync('forma-rpg.db'));

export function listHabits() {
  return database.read((db) =>
    db.getAllAsync<{ id: string; label: string }>('SELECT id, label FROM habits ORDER BY id DESC'),
  );
}
