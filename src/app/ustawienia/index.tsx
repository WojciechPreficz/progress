import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { habits, workouts } from '../../db/database';
import { AppStatus } from '../../features/app-status';
import { HabitSettings } from '../../features/habits/habit-settings';
import { ActionButton, Screen, ui } from '../../features/ui';
import { useWorkoutData } from '../../features/workouts/use-workout-data';

const loadSettings = () => Promise.all([workouts.listTemplates(), habits.list()]);

export default function SettingsScreen() {
  const router = useRouter();
  const { data, failed, refresh, retry } = useWorkoutData(loadSettings);

  if (failed) {
    return <AppStatus title="Nie udało się wczytać ustawień" onRetry={retry} />;
  }
  if (!data) {
    return <AppStatus title="Wczytywanie ustawień…" />;
  }

  const [templates, habitList] = data;
  const active = templates.filter((template) => !template.archivedAt);
  const archived = templates.filter((template) => template.archivedAt);

  return (
    <Screen>
      <Text accessibilityRole="header" style={ui.heading}>Plany treningowe</Text>
      {active.map((template) => (
        <View key={template.id} style={ui.card}>
          <Text style={ui.label}>{template.name}</Text>
          <Text style={ui.muted}>Ćwiczenia w planie: {template.exerciseCount}</Text>
          <ActionButton
            accessibilityLabel={`Edytuj plan: ${template.name}`}
            label="Edytuj"
            variant="secondary"
            onPress={() => router.push({ pathname: '/ustawienia/plan', params: { id: template.id } })}
          />
        </View>
      ))}
      <ActionButton label="Dodaj plan" onPress={() => router.push('/ustawienia/plan')} />
      {archived.length > 0 && (
        <View style={ui.card}>
          <Text accessibilityRole="header" style={ui.label}>Zarchiwizowane plany</Text>
          {archived.map((template) => <Text key={template.id} style={ui.muted}>{template.name}</Text>)}
        </View>
      )}
      <Text accessibilityRole="header" style={ui.heading}>Nawyki</Text>
      {habitList.map((habit) => <HabitSettings key={habit.id} habit={habit} refresh={refresh} />)}
      <ActionButton label="Przypomnienia" onPress={() => router.push('/ustawienia/przypomnienia')} />
    </Screen>
  );
}
