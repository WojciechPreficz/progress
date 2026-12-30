import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { sessions, workouts } from '../../db/database';
import { AppStatus } from '../../features/app-status';
import { ActionButton, Screen, ui } from '../../features/ui';
import { ExerciseDemo } from '../../features/workouts/exercise-demo';
import { referenceFor } from '../../features/workouts/exercise-photos';
import { StartWorkout } from '../../features/workouts/session-actions';
import { useWorkoutData } from '../../features/workouts/use-workout-data';

export default function WorkoutPreviewRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WorkoutPreview key={id} id={id} />;
}

function WorkoutPreview({ id }: { id: string }) {
  const router = useRouter();
  const [playingEntry, setPlayingEntry] = useState<string>();
  const load = useCallback(async () => ({ template: await workouts.getTemplate(id), session: await sessions.getActive() }), [id]);
  const { data, failed, retry } = useWorkoutData(load);

  if (failed) {
    return <AppStatus title="Nie udało się wczytać planu" onRetry={retry} />;
  }
  if (data === undefined) {
    return <AppStatus title="Wczytywanie planu…" />;
  }
  const { template, session } = data;
  if (!template) {
    return (
      <Screen>
        <Text style={ui.body}>Ten plan jest niedostępny.</Text>
        <ActionButton label="Wróć do planów" onPress={() => router.replace('/trening')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: template.name }} />
      <StartWorkout active={session} templateId={id} />
      {template.exercises.map(({ id: exerciseEntryId, exercise, sets, min, max }) => {
        const reference = referenceFor(exercise);
        const range = min === max ? String(min) : `${min}–${max}`;
        const target = exercise.unit === 'seconds' ? 's' : 'powt.';
        return (
          <View key={exerciseEntryId} style={ui.card}>
            <Text accessibilityRole="header" style={ui.label}>{exercise.name}</Text>
            <ExerciseDemo
              exercise={exercise}
              playing={playingEntry === exerciseEntryId}
              onToggle={() => setPlayingEntry((current) => current === exerciseEntryId ? undefined : exerciseEntryId)}
            />
            <Text style={ui.body}>
              {`Serie: ${sets} · ${range} ${target}${reference?.targetSuffix ? ` ${reference.targetSuffix}` : ''}`}
            </Text>
            {reference && <Text style={ui.muted}>{reference.equipment}</Text>}
          </View>
        );
      })}
      <ActionButton
        label="Edytuj plan"
        variant="secondary"
        onPress={() => router.navigate({ pathname: '/ustawienia/plan', params: { id } }, { withAnchor: true })}
      />
    </Screen>
  );
}
