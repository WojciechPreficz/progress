import { openDatabaseAsync } from 'expo-sqlite';

import { createDatabase } from './connection';
import { createHabitRepository } from './habits';
import { createSessionRepository } from './sessions';
import { createWorkoutRepository } from './workouts';

export const database = createDatabase(() => openDatabaseAsync('forma-rpg.db'));
export const workouts = createWorkoutRepository(database);
export const sessions = createSessionRepository(database);
export const habits = createHabitRepository(database);
