import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { habits, progress, sessions, workouts } from '../db/database';
import { getLocalDate, getRecentLocalDates } from '../domain/dates';
import { WEEKLY_WORKOUT_GOAL } from '../domain/progress';
import { AppStatus } from '../features/app-status';
import { DailyHabits } from '../features/habits/daily-habits';
import { XpBar } from '../features/progress/xp-bar';
import { ActionButton, Screen, ui } from '../features/ui';
import { StartWorkout } from '../features/workouts/session-actions';
import { useWorkoutData } from '../features/workouts/use-workout-data';

async function loadToday() {
  const now = new Date();
  const dates = getRecentLocalDates(now, 7);
  const [templates, session, progressData, habitList, logs] = await Promise.all([
    workouts.listTemplates(),
    sessions.getActive(),
    progress.get(now),
    habits.list(),
    habits.listLogs(dates[dates.length - 1], dates[0]),
  ]);
  return {
    dates, session, logs,
    character: progressData.character,
    weekCount: progressData.currentWeek.workoutCount,
    templates: templates.filter((template) => !template.archivedAt),
    habits: habitList.filter((habit) => habit.isActive),
  };
}

export default function TodayScreen() {
  const router = useRouter();
  const { data, failed, refresh, retry } = useWorkoutData(loadToday, true);

  if (failed) {
    return <AppStatus title="Nie udało się wczytać ekranu Dzisiaj" onRetry={retry} />;
  }
  if (!data) {
    return <AppStatus title="Wczytywanie danych…" />;
  }

  const [today, ...pastDates] = data.dates;
  const { character, session, templates, weekCount } = data;
  let workoutAction;
  if (session || templates.length === 1) {
    workoutAction = <StartWorkout active={session} templateId={templates[0]?.id} />;
  } else if (templates.length > 1) {
    workoutAction = <ActionButton label="Rozpocznij trening" onPress={() => router.navigate('/trening')} />;
  } else {
    workoutAction = <ActionButton label="Ustaw plan" onPress={() => router.navigate('/ustawienia/plan', { withAnchor: true })} />;
  }

  async function setDone(habitId: string, date: string, done: boolean) {
    if (getLocalDate(new Date()) === today) {
      await habits.setDone(habitId, date, done);
    }
    await refresh();
  }

  return (
    <Screen>
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.heading}>Treningi w tym tygodniu</Text>
        <Text style={ui.body} accessibilityLiveRegion="polite">
          {weekCount} / {WEEKLY_WORKOUT_GOAL}{weekCount >= WEEKLY_WORKOUT_GOAL ? ' · Cel osiągnięty' : ''}
        </Text>
        {workoutAction}
      </View>
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.label}>Poziom {character.level} · {character.xp} XP</Text>
        <XpBar {...character} />
      </View>
      <DailyHabits
        key={today}
        today={today}
        pastDates={pastDates}
        habits={data.habits}
        logs={data.logs}
        onChange={setDone}
      />
    </Screen>
  );
}
