import { useRouter } from 'expo-router';
import { Text } from 'react-native';

import { sessions } from '../../../db/database';
import { AppStatus } from '../../../features/app-status';
import { ActionButton, Screen, ui } from '../../../features/ui';
import { useWorkoutData } from '../../../features/workouts/use-workout-data';

export default function ExerciseProgressRoute() {
  const router = useRouter();
  const { data: exercises, failed, retry } = useWorkoutData(sessions.listRecordedExercises);
  if (failed) {
    return <AppStatus title="Nie udało się wczytać ćwiczeń" onRetry={retry} />;
  }
  if (!exercises) {
    return <AppStatus title="Wczytywanie ćwiczeń…" />;
  }

  return (
    <Screen>
      {exercises.length === 0 && <Text style={ui.body}>Tu pojawią się ćwiczenia z zapisanymi seriami z ukończonych treningów.</Text>}
      {exercises.map(({ id, name }) => (
        <ActionButton
          key={id}
          label={name}
          variant="secondary"
          accessibilityLabel={`Zobacz historię ćwiczenia: ${name}`}
          onPress={() => router.navigate({ pathname: '/trening/progres/[id]', params: { id } })}
        />
      ))}
    </Screen>
  );
}
