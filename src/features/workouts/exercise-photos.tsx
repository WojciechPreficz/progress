import { Image, StyleSheet, type ImageSourcePropType } from 'react-native';

import type { Exercise } from '../../domain/workouts';
import { colors } from '../ui';

type ExerciseReference = {
  photo: ImageSourcePropType;
  equipment: string;
  targetSuffix?: string;
  bodyWeight?: boolean;
};

const exerciseReferences: Readonly<Partial<Record<string, ExerciseReference>>> = {
  'floor-press': {
    photo: require('../../../docs/plan-treningowy/zdjecia/a-01-wyciskanie-hantli-na-podlodze.jpg'),
    equipment: 'Orientacyjnie 8–10 kg na rękę',
  },
  'goblet-squat': {
    photo: require('../../../docs/plan-treningowy/zdjecia/a-02-przysiady-z-hantlem.jpg'),
    equipment: 'Orientacyjnie 10–12 kg',
  },
  'single-arm-row': {
    photo: require('../../../docs/plan-treningowy/zdjecia/a-03-wioslowanie-jednoracz.jpg'),
    equipment: 'Orientacyjnie 8–10 kg',
    targetSuffix: 'na stronę',
  },
  'romanian-deadlift': {
    photo: require('../../../docs/plan-treningowy/zdjecia/a-04-martwy-ciag-rumunski.jpg'),
    equipment: 'Orientacyjnie 8–10 kg na rękę',
  },
  'lateral-raise': {
    photo: require('../../../docs/plan-treningowy/zdjecia/a-05-unoszenie-hantli-bokiem.jpg'),
    equipment: 'Orientacyjnie 2–4 kg na rękę',
  },
  'biceps-curl': {
    photo: require('../../../docs/plan-treningowy/zdjecia/a-06-uginanie-ramion.jpg'),
    equipment: 'Orientacyjnie 4–6 kg na rękę',
  },
  'push-up': {
    photo: require('../../../docs/plan-treningowy/zdjecia/b-01-pompki-klasyczne.jpg'),
    equipment: 'Ciężar własnego ciała',
    bodyWeight: true,
  },
  'split-squat': {
    photo: require('../../../docs/plan-treningowy/zdjecia/b-02-przysiady-wykroczne.jpg'),
    equipment: 'Orientacyjnie 4–6 kg na rękę',
    targetSuffix: 'na nogę',
  },
  'two-arm-row': {
    photo: require('../../../docs/plan-treningowy/zdjecia/b-03-wioslowanie-dwoma-hantlami.jpg'),
    equipment: 'Orientacyjnie 8–10 kg na rękę',
  },
  'overhead-press': {
    photo: require('../../../docs/plan-treningowy/zdjecia/b-04-wyciskanie-hantli-nad-glowe.jpg'),
    equipment: 'Orientacyjnie 5–7 kg na rękę',
  },
  'glute-bridge': {
    photo: require('../../../docs/plan-treningowy/zdjecia/b-05-unoszenie-bioder.jpg'),
    equipment: 'Orientacyjnie 10–15 kg',
  },
  'triceps-extension': {
    photo: require('../../../docs/plan-treningowy/zdjecia/b-06-prostowanie-ramion.jpg'),
    equipment: 'Orientacyjnie 5–8 kg (jeden hantel)',
  },
  plank: {
    photo: require('../../../docs/plan-treningowy/zdjecia/b-07-deska.jpg'),
    equipment: 'Ciężar własnego ciała',
    bodyWeight: true,
  },
};

export function referenceFor(exercise: Exercise) {
  return exerciseReferences[exercise.id];
}

export function ExercisePhoto({ exercise, thumbnail = false }: { exercise: Exercise; thumbnail?: boolean }) {
  const reference = referenceFor(exercise);
  if (!reference) {
    return null;
  }
  const { width, height } = Image.resolveAssetSource(reference.photo) ?? {};
  const aspectRatio = width && height ? width / height : 1.55;
  return (
    <Image
      accessible={!thumbnail}
      accessibilityLabel={`Zdjęcie ćwiczenia: ${exercise.name}`}
      resizeMode="contain"
      source={reference.photo}
      style={thumbnail ? styles.thumbnail : [styles.photo, { aspectRatio }]}
    />
  );
}

const styles = StyleSheet.create({
  thumbnail: { width: 64, height: 64, borderRadius: 8, backgroundColor: colors.surface },
  // Override the bundled image's intrinsic height so aspectRatio can size it to the card.
  photo: { width: '100%', height: 'auto', borderRadius: 10, backgroundColor: colors.surface },
});
