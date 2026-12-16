import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { listHabits } from '../db/database';
import { AppStatus } from '../features/app-status';
import { Screen, ui } from '../features/ui';

export default function SettingsScreen() {
  const [habits, setHabits] = useState<Awaited<ReturnType<typeof listHabits>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void listHabits().then(
      (rows) => {
        if (active) {
          setHabits(rows);
        }
      },
      (error: unknown) => {
        if (active) {
          console.error('Nie udało się odczytać nawyków.', error);
          setFailed(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  if (failed) {
    return (
      <AppStatus
        title="Nie udało się odczytać nawyków"
        onRetry={() => {
          setFailed(false);
          setAttempt((previous) => previous + 1);
        }}
      />
    );
  }

  if (!habits) {
    return <AppStatus title="Wczytywanie nawyków…" />;
  }

  return (
    <Screen>
      <Text accessibilityRole="header" style={ui.heading}>Nawyki</Text>
      {habits.map((habit) => <Text key={habit.id} style={ui.body}>{habit.label}</Text>)}
    </Screen>
  );
}
