import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Habit, HabitLog } from '../../db/habits';
import { formatLocalDate } from '../../domain/dates';
import { ActionError, colors, ui } from '../ui';
import { useSaveAction } from '../use-save-action';
import { HabitSwitch } from './habit-switch';

type DailyHabitsProps = {
  today: string;
  pastDates: string[];
  habits: Habit[];
  logs: HabitLog[];
  onChange: (habitId: string, localDate: string, done: boolean) => Promise<void>;
};

export function DailyHabits({ today, pastDates, habits, logs, onChange }: DailyHabitsProps) {
  const [expanded, setExpanded] = useState<string>();

  function isDone(habitId: string, date: string) {
    return logs.some((log) => log.habitId === habitId && log.localDate === date);
  }

  function showSwitches(date: string) {
    return habits.map(({ id, label }) => (
      <HabitLogSwitch
        key={id}
        label={label}
        date={date}
        done={isDone(id, date)}
        onChange={(done) => onChange(id, date, done)}
      />
    ));
  }

  return (
    <>
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.heading}>Nawyki</Text>
        <Text style={ui.muted}>{formatLocalDate(today)}</Text>
        {habits.length ? showSwitches(today) : <Text style={ui.body}>Włącz nawyk w Ustawieniach.</Text>}
      </View>
      {habits.length > 0 && (
        <View style={ui.card}>
          <Text accessibilityRole="header" style={ui.label}>Poprzednie 6 dni</Text>
          {pastDates.map((date) => {
            const count = habits.filter(({ id }) => isDone(id, date)).length;
            const isExpanded = expanded === date;
            return (
              <View key={date} style={styles.historyDay}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  accessibilityLabel={`${formatLocalDate(date)}, wykonano ${count} z ${habits.length} nawyków`}
                  onPress={() => setExpanded(isExpanded ? undefined : date)}
                  style={({ pressed }) => [styles.historyButton, pressed && ui.faded]}
                >
                  <Text style={ui.label}>{formatLocalDate(date)}</Text>
                  <Text style={ui.muted}>{count} / {habits.length}</Text>
                </Pressable>
                {isExpanded && showSwitches(date)}
              </View>
            );
          })}
        </View>
      )}
    </>
  );
}

function HabitLogSwitch({ label, date, done, onChange }: {
  label: string;
  date: string;
  done: boolean;
  onChange: (done: boolean) => Promise<void>;
}) {
  const action = useSaveAction();
  return (
    <View>
      <HabitSwitch
        label={label}
        accessibilityLabel={`${label}, ${formatLocalDate(date)}`}
        value={done}
        disabled={action.busy}
        onValueChange={(next) => void action.run(() => onChange(next), 'Nie udało się zapisać nawyku. Spróbuj ponownie.')}
      />
      <ActionError message={action.error} />
    </View>
  );
}

const styles = StyleSheet.create({
  historyDay: { gap: 4 },
  historyButton: {
    minHeight: 48, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.background,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
  },
});
