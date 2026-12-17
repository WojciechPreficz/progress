import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { sessions } from '../../../db/database';
import { formatLocalDate } from '../../../domain/dates';
import { AppStatus } from '../../../features/app-status';
import { Screen, ui } from '../../../features/ui';
import { describeSet } from '../../../features/workouts/session-display';
import { useWorkoutData } from '../../../features/workouts/use-workout-data';

export default function ExerciseHistoryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExerciseHistory key={id} id={id} />;
}

function ExerciseHistory({ id }: { id: string }) {
  const load = useCallback(() => sessions.getExerciseHistory(id), [id]);
  const { data, failed, retry } = useWorkoutData(load);
  if (failed) {
    return <AppStatus title="Nie udało się wczytać historii ćwiczenia" onRetry={retry} />;
  }
  if (data === undefined) {
    return <AppStatus title="Wczytywanie historii ćwiczenia…" />;
  }

  return (
    <Screen>
      {data && <Stack.Screen options={{ title: data.name }} />}
      {!data?.history.length && <Text style={ui.body}>Brak zapisanych wyników tego ćwiczenia.</Text>}
      {data?.history.map(({ id: sessionId, name, completedDate, isShort, entries }) => (
        <View key={sessionId} style={ui.card}>
          <Text accessibilityRole="header" style={ui.label}>{name}</Text>
          <Text style={ui.muted}>{formatLocalDate(completedDate)}{isShort ? ' · Trening skrócony' : ''}</Text>
          {entries.map(({ id: entryId, exercise, recordedSets }, index) => (
            <View key={entryId}>
              {entries.length > 1 || exercise.name !== data.name ? (
                <Text style={ui.label}>{exercise.name}{entries.length > 1 ? ` · pozycja ${index + 1}` : ''}</Text>
              ) : null}
              {recordedSets.map((set) => (
                <Text key={set.number} style={ui.body}>{`Seria ${set.number} · ${describeSet(set, exercise)}`}</Text>
              ))}
            </View>
          ))}
        </View>
      ))}
    </Screen>
  );
}
