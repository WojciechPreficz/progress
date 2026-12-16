import type { TemplateExercise } from './workouts.ts';

export type SetValues = { weightG: number; result: number };

export type WorkoutSet = SetValues & { number: number };

export type SessionExercise = TemplateExercise & {
  recordedSets: WorkoutSet[];
  previousSets: WorkoutSet[];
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
  const kilograms = weight.trim();
  if (!/^(?:\d+(?:[.,]\d{1,3})?|[.,]\d{1,3})$/.test(kilograms)) {
    return 'Podaj obciążenie w kg z maksymalnie trzema miejscami po przecinku.';
  }
  const [whole, fraction = ''] = kilograms.split(/[.,]/);
  const weightG = Number(whole + fraction.padEnd(3, '0'));
  if (!Number.isSafeInteger(weightG)) {
    return 'Podane obciążenie jest za duże.';
  }

  const count = Number(result.trim());
  if (!/^\d+$/.test(result.trim()) || !Number.isSafeInteger(count) || count <= 0) {
    return 'Podaj liczbę całkowitą większą od zera.';
  }
  return { weightG, result: count };
}

export function formatKilograms(weightG: number): string {
  const grams = weightG % 1000;
  const fraction = String(grams).padStart(3, '0').replace(/0+$/, '');
  return `${(weightG - grams) / 1000}${fraction ? `,${fraction}` : ''}`;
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
