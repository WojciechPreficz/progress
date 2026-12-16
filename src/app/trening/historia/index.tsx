import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { sessions } from '../../../db/database';
import { getLocalWeekRange } from '../../../domain/dates';
import { AppStatus } from '../../../features/app-status';
import { ActionButton, Screen, ui } from '../../../features/ui';
import { formatCompletionDate } from '../../../features/workouts/session-display';
import { useWorkoutData } from '../../../features/workouts/use-workout-data';

export default function WorkoutHistoryRoute() {
  const router = useRouter();
  const { data, failed, retry } = useWorkoutData(sessions.listCompleted);
  if (failed) {
    return <AppStatus title="Nie udało się wczytać historii" onRetry={retry} />;
  }
  if (!data) {
    return <AppStatus title="Wczytywanie historii…" />;
  }

  const { start, end } = getLocalWeekRange(new Date());
  const weekCount = data.filter(({ completedDate }) => completedDate >= start && completedDate <= end).length;
  return (
    <Screen>
      <Text style={ui.body}>Treningi w tym tygodniu {weekCount} / 2</Text>
      {data.length === 0 && <Text style={ui.muted}>Tu pojawią się ukończone treningi.</Text>}
      {data.map(({ id, name, completedDate, isShort }) => (
        <View key={id} style={ui.card}>
          <Text accessibilityRole="header" style={ui.label}>{name}</Text>
          <Text style={ui.muted}>{formatCompletionDate(completedDate)}{isShort ? ' · Trening skrócony' : ''}</Text>
          <ActionButton
            accessibilityLabel={`Zobacz zapis treningu ${name}, ${formatCompletionDate(completedDate)}`}
            label="Zobacz zapis treningu"
            variant="secondary"
            onPress={() => router.navigate({ pathname: '/trening/historia/[id]', params: { id } })}
          />
        </View>
      ))}
    </Screen>
  );
}
