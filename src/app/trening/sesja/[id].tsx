import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Text } from 'react-native';

import { sessions } from '../../../db/database';
import { AppStatus } from '../../../features/app-status';
import { ActionButton, Screen, ui } from '../../../features/ui';
import { SessionEditor } from '../../../features/workouts/session-editor';
import { useWorkoutData } from '../../../features/workouts/use-workout-data';

export default function ActiveWorkoutRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ActiveWorkout key={id} id={id} />;
}

function ActiveWorkout({ id }: { id: string }) {
  const router = useRouter();
  const load = useCallback(() => sessions.getInProgress(id), [id]);
  const { data: session, failed, refresh, retry } = useWorkoutData(load);
  if (failed) {
    return <AppStatus title="Nie udało się wczytać treningu" onRetry={retry} />;
  }
  if (session === undefined) {
    return <AppStatus title="Wczytywanie treningu…" />;
  }
  if (!session) {
    return (
      <Screen>
        <Text style={ui.body}>Ten trening nie jest już w toku.</Text>
        <ActionButton label="Wróć do treningów" onPress={() => router.dismissTo('/trening')} />
      </Screen>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: session.name }} />
      <SessionEditor
        session={session}
        refresh={refresh}
        onComplete={() => router.replace({ pathname: '/trening/historia/[id]', params: { id } })}
        onDiscard={() => router.dismissTo('/trening')}
      />
    </>
  );
}
