import { openDatabaseAsync } from 'expo-sqlite';

import { createDatabase } from './connection';
import { createHabitRepository } from './habits';
import { createMeasurementRepository } from './measurements';
import { createProgressRepository } from './progress';
import { createReminderRepository } from './reminders';
import { createSessionRepository } from './sessions';
import { createWorkoutRepository } from './workouts';

export const database = createDatabase(() => openDatabaseAsync('forma-rpg.db'));
export const workouts = createWorkoutRepository(database);
export const sessions = createSessionRepository(database);
export const habits = createHabitRepository(database);
export const progress = createProgressRepository(database);
export const measurements = createMeasurementRepository(database);
export const reminderSettings = createReminderRepository(database);
