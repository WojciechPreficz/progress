import { useRouter } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';

import { progress } from '../../db/database';
import { formatLocalDate } from '../../domain/dates';
import { WEEKLY_WORKOUT_GOAL, type WeeklyProgress } from '../../domain/progress';
import { AppStatus } from '../../features/app-status';
import { XpBar } from '../../features/progress/xp-bar';
import { ActionButton, colors, Screen, ui } from '../../features/ui';
import { useWorkoutData } from '../../features/workouts/use-workout-data';

const avatarSheet = require('../../../assets/avatars/transformations.png');
const avatarSize = 96;
const avatarScale = avatarSize / 432;

// Positions of the square portraits within the sheet, above the printed captions.
const avatars = {
  1: { x: 41, y: 10, name: 'Strój startowy' },
  2: { x: 552, y: 10, name: 'Iskra' },
  4: { x: 1062, y: 10, name: 'Płomień' },
  6: { x: 41, y: 512, name: 'Błyskawica' },
  8: { x: 552, y: 512, name: 'Zaćmienie' },
  10: { x: 1062, y: 512, name: 'Korona Świtu' },
};

function loadProgress() {
  return progress.get(new Date());
}

function WeekSummary({ week, current = false }: { week: WeeklyProgress; current?: boolean }) {
  const dates = `${formatLocalDate(week.start)} – ${formatLocalDate(week.end)}`;
  return (
    <View style={styles.week}>
      <Text style={current ? ui.muted : ui.label}>{dates}</Text>
      <Text style={ui.body}>Treningi {week.workoutCount} / {WEEKLY_WORKOUT_GOAL} · {week.xp} XP</Text>
      {week.workoutCount >= WEEKLY_WORKOUT_GOAL && <Text style={styles.achieved}>Cel osiągnięty</Text>}
    </View>
  );
}

export default function CharacterScreen() {
  const router = useRouter();
  const { data, failed, retry } = useWorkoutData(loadProgress, true);
  if (failed) {
    return <AppStatus title="Nie udało się wczytać postaci" onRetry={retry} />;
  }
  if (!data) {
    return <AppStatus title="Wczytywanie postaci…" />;
  }

  const { character, currentWeek, history } = data;
  const avatar = avatars[character.avatarLevel];
  return (
    <Screen>
      <View style={ui.card}>
        <View style={styles.profile}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Awatar postaci: ${avatar.name}, od poziomu ${character.avatarLevel}`}
            style={styles.avatar}
          >
            <Image
              source={avatarSheet}
              resizeMode="stretch"
              style={[styles.avatarSheet, { left: -avatar.x * avatarScale, top: -avatar.y * avatarScale }]}
            />
          </View>
          <View style={styles.stats}>
            <Text accessibilityRole="header" style={ui.heading}>Poziom {character.level}</Text>
            <Text style={ui.body}>{character.xp} XP łącznie</Text>
          </View>
        </View>
        <XpBar {...character} />
      </View>
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.heading}>Cel w tym tygodniu</Text>
        <WeekSummary week={currentWeek} current />
      </View>
      <ActionButton
        label="Pomiary masy ciała"
        variant="secondary"
        onPress={() => router.navigate('/postac/pomiary')}
      />
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.heading}>Historia tygodni</Text>
        {history.length === 0 && <Text style={ui.muted}>Brak aktywności w poprzednich tygodniach.</Text>}
        {history.map((week) => (
          <View key={week.start} style={styles.historyRow}>
            <WeekSummary week={week} />
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: { width: avatarSize, height: avatarSize, borderRadius: 16, backgroundColor: colors.selected, overflow: 'hidden' },
  avatarSheet: { position: 'absolute', width: 1536 * avatarScale, height: 1024 * avatarScale },
  stats: { flex: 1, gap: 4 },
  week: { gap: 2 },
  achieved: { color: colors.accent, fontSize: 15, fontWeight: '700' },
  historyRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline, paddingTop: 12 },
});
