import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert, Text, View } from 'react-native';

import { sessions } from '../../../db/database';
import { formatLocalDate } from '../../../domain/dates';
import { AppStatus } from '../../../features/app-status';
import { ActionButton, ActionError, Screen, ui } from '../../../features/ui';
import { ExerciseNoteHeader, useExerciseNoteEditor } from '../../../features/workouts/exercise-note-editor';
import { useSessionAction } from '../../../features/workouts/session-actions';
import { describeSet } from '../../../features/workouts/session-display';
import { useWorkoutData } from '../../../features/workouts/use-workout-data';

export default function CompletedWorkoutRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CompletedWorkout key={id} id={id} />;
}

function CompletedWorkout({ id }: { id: string }) {
  const router = useRouter();
  const load = useCallback(() => sessions.getCompleted(id), [id]);
  const { data: session, failed, refresh, retry } = useWorkoutData(load);
  const action = useSessionAction();
  const noteEditor = useExerciseNoteEditor(id, refresh);
  const busy = action.busy || noteEditor.busy;

  function openHistory() {
    router.dismissTo('/trening/historia');
  }

  function deleteSession() {
    Alert.alert('Usunąć trening?', 'Usunięcie wpisu z historii przeliczy licznik treningów i zdobyte XP.', [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Usuń', style: 'destructive', onPress: () => void action.run(async () => {
          await sessions.deleteCompleted(id);
          openHistory();
        }, 'Nie udało się usunąć treningu.'),
      },
    ]);
  }

  if (failed) {
    return <AppStatus title="Nie udało się wczytać zapisu treningu" onRetry={retry} />;
  }
  if (session === undefined) {
    return <AppStatus title="Wczytywanie zapisu treningu…" />;
  }
  if (!session) {
    return (
      <Screen>
        <Text style={ui.body}>Ten zapis treningu jest niedostępny.</Text>
        <ActionButton label="Wróć do historii" onPress={openHistory} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: session.name }} />
      <Text style={ui.body}>{formatLocalDate(session.completedDate)}{session.isShort ? ' · Trening skrócony' : ''}</Text>
      {session.exercises.map((entry) => (
        <View key={entry.id} style={ui.card}>
          <ExerciseNoteHeader entry={entry} editor={noteEditor} busy={busy} />
          {entry.recordedSets.length === 0 && <Text style={ui.muted}>Bez zapisanych serii</Text>}
          {entry.recordedSets.map((set) => (
            <Text key={set.number} style={ui.body}>{`Seria ${set.number} · ${describeSet(set, entry.exercise)}`}</Text>
          ))}
          {entry.note && (
            <Text style={ui.body}><Text style={ui.label}>Notatka </Text>{entry.note}</Text>
          )}
        </View>
      ))}
      <ActionButton label="Historia treningów" variant="secondary" disabled={busy} onPress={openHistory} />
      <ActionError message={action.error} />
      <ActionButton label="Usuń wpis z historii" variant="danger" disabled={busy} onPress={deleteSession} />
    </Screen>
  );
}
