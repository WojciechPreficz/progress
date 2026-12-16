export type TargetUnit = 'reps' | 'seconds';

export type Exercise = {
  id: string;
  name: string;
  unit: TargetUnit;
};

export type TemplateSummary = {
  id: string;
  name: string;
  archivedAt: string | null;
  exerciseCount: number;
};

export type TemplateExercise = {
  id: string;
  exercise: Exercise;
  sets: number;
  min: number;
  max: number;
};

export type WorkoutTemplate = Pick<TemplateSummary, 'id' | 'name'> & {
  exercises: TemplateExercise[];
};

export type TemplateDraft = {
  id?: string;
  name: string;
  exercises: {
    id?: string;
    exercise: Exercise | Omit<Exercise, 'id'>;
    sets: string;
    min: string;
    max: string;
  }[];
};

function positiveInteger(value: string) {
  const parsed = Number(value.trim());
  return /^\d+$/.test(value.trim()) && Number.isSafeInteger(parsed) && parsed > 0;
}

export class TemplateValidationError extends Error {}

export function validateTemplate(draft: TemplateDraft) {
  const name = draft.name.trim();
  if (!name) {
    throw new TemplateValidationError('Podaj nazwę planu.');
  }
  if (draft.exercises.length === 0) {
    throw new TemplateValidationError('Dodaj co najmniej jedno ćwiczenie.');
  }

  const exercises = draft.exercises.map((entry, index) => {
    const exercise = { ...entry.exercise, name: entry.exercise.name.trim() };
    if (!exercise.name) {
      throw new TemplateValidationError(`Podaj nazwę ćwiczenia nr ${index + 1}.`);
    }
    if (![entry.sets, entry.min, entry.max].every(positiveInteger)) {
      throw new TemplateValidationError(`${exercise.name} – wpisz dodatnie liczby całkowite.`);
    }
    const min = Number(entry.min);
    const max = Number(entry.max);
    if (min > max) {
      throw new TemplateValidationError(`${exercise.name} – minimum musi być mniejsze lub równe maksimum.`);
    }
    return { id: entry.id, exercise, sets: Number(entry.sets), min, max };
  });

  return { id: draft.id, name, exercises };
}
