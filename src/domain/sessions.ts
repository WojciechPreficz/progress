import { parseKilograms } from './weight.ts';
import type { TemplateExercise } from './workouts.ts';

export { formatKilograms } from './weight.ts';

export type SetValues = { weightG: number; result: number };

export type WorkoutSet = SetValues & { number: number };

export type SessionExercise = TemplateExercise & {
  note: string | null;
  recordedSets: WorkoutSet[];
  previousSets: WorkoutSet[];
  previousNote: string | null;
};

export type SessionSummary = {
  id: string;
  name: string;
};

export type CompletedSessionSummary = SessionSummary & {
  completedDate: string;
  isShort: 0 | 1;
};

export function parseSetValues(weight: string, result: string): SetValues | string {
  const weightG = parseKilograms(weight);
  if (weightG === 'invalid') {
    return 'Podaj obciążenie w kg z maksymalnie trzema miejscami po przecinku.';
  }
  if (weightG === 'too-large') {
    return 'Podane obciążenie jest za duże.';
  }

  const count = Number(result.trim());
  if (!/^\d+$/.test(result.trim()) || !Number.isSafeInteger(count) || count <= 0) {
    return 'Podaj liczbę całkowitą większą od zera.';
  }
  return { weightG, result: count };
}

export function nextSetNumber(entry: SessionExercise): number | undefined {
  let number = 1;
  for (const set of entry.recordedSets) {
    if (set.number !== number) {
      break;
    }
    number += 1;
  }
  return number <= entry.sets ? number : undefined;
}
