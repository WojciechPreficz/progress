import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { sessions, workouts } from '../../db/database';
import { AppStatus } from '../app-status';
import { ActionButton, Screen, ui } from '../ui';
import { StartWorkout } from './session-actions';
import { useWorkoutData } from './use-workout-data';

async function loadWorkouts() {
  return { templates: await workouts.listTemplates(), session: await sessions.getActive() };
}

export function WorkoutBrowser() {
  const router = useRouter();
  const { data, failed, retry } = useWorkoutData(loadWorkouts);
  if (failed) {
    return <AppStatus title="Nie udało się wczytać planów" onRetry={retry} />;
  }
  if (!data) {
    return <AppStatus title="Wczytywanie planów…" />;
  }

  const active = data.templates.filter((template) => !template.archivedAt);
  return (
    <Screen>
      <StartWorkout active={data.session} templateId={active.length === 1 ? active[0].id : undefined} />
      <ActionButton
        label="Historia treningów"
        variant="secondary"
        onPress={() => router.navigate('/trening/historia')}
      />
      <ActionButton
        label="Progres ćwiczeń"
        variant="secondary"
        onPress={() => router.navigate('/trening/progres')}
      />
      <Text accessibilityRole="header" style={ui.heading}>
        {active.length > 1 ? 'Wybierz trening' : 'Plan treningowy'}
      </Text>
      {active.map((template) => (
        <View key={template.id} style={ui.card}>
          <Text style={ui.label}>{template.name}</Text>
          <Text style={ui.muted}>Ćwiczenia w planie: {template.exerciseCount}</Text>
          <ActionButton
            accessibilityLabel={`Zobacz plan: ${template.name}`}
            label="Zobacz plan"
            onPress={() => router.navigate({ pathname: '/trening/[id]', params: { id: template.id } }, { withAnchor: true })}
          />
        </View>
      ))}
      {active.length === 0 && (
        <>
          <Text style={ui.body}>Dodaj plan, żeby wybrać trening.</Text>
          <ActionButton
            label="Dodaj plan"
            onPress={() => router.navigate('/ustawienia/plan', { withAnchor: true })}
          />
        </>
      )}
      <ActionButton
        label="Zarządzaj planami"
        variant="secondary"
        onPress={() => router.navigate('/ustawienia')}
      />
    </Screen>
  );
}
