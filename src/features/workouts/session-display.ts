import { formatKilograms, type SetValues } from '../../domain/sessions';
import type { Exercise } from '../../domain/workouts';
import { referenceFor } from './exercise-photos';

export function resultUnit(exercise: Exercise): string {
  const unit = exercise.unit === 'seconds' ? 's' : 'powt.';
  const suffix = referenceFor(exercise)?.targetSuffix;
  return suffix ? `${unit} ${suffix}` : unit;
}

export function describeSet(set: SetValues, exercise: Exercise): string {
  return `${formatKilograms(set.weightG)} kg · ${set.result} ${resultUnit(exercise)}`;
}

export function formatCompletionDate(date: string): string {
  return date.split('-').reverse().join('.');
}
