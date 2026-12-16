import type { TargetUnit } from '../domain/workouts.ts';

type StarterExercise = {
  id: string;
  name: string;
  min: number;
  max: number;
  unit?: TargetUnit;
};

export const starterWorkouts: readonly {
  id: string;
  name: string;
  exercises: readonly StarterExercise[];
}[] = [
  {
    id: 'fbw-a',
    name: 'Trening A',
    exercises: [
      { id: 'floor-press', name: 'Wyciskanie hantli na podłodze', min: 8, max: 12 },
      { id: 'goblet-squat', name: 'Przysiady z hantlem przy klatce', min: 10, max: 15 },
      { id: 'single-arm-row', name: 'Wiosłowanie hantlem jednorącz', min: 10, max: 12 },
      { id: 'romanian-deadlift', name: 'Martwy ciąg rumuński', min: 10, max: 12 },
      { id: 'lateral-raise', name: 'Unoszenie hantli bokiem', min: 12, max: 20 },
      { id: 'biceps-curl', name: 'Uginanie ramion na biceps', min: 10, max: 15 },
    ],
  },
  {
    id: 'fbw-b',
    name: 'Trening B',
    exercises: [
      { id: 'push-up', name: 'Pompki klasyczne', min: 8, max: 15 },
      { id: 'split-squat', name: 'Przysiady wykroczne', min: 8, max: 12 },
      { id: 'two-arm-row', name: 'Wiosłowanie dwoma hantlami', min: 10, max: 12 },
      { id: 'overhead-press', name: 'Wyciskanie hantli nad głowę', min: 8, max: 12 },
      { id: 'glute-bridge', name: 'Unoszenie bioder z hantlem', min: 12, max: 15 },
      { id: 'triceps-extension', name: 'Prostowanie ramion z hantlem za głową', min: 10, max: 15 },
      { id: 'plank', name: 'Deska (plank)', min: 20, max: 45, unit: 'seconds' },
    ],
  },
];
