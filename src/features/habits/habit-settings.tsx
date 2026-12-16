import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { habits } from '../../db/database';
import type { Habit } from '../../db/habits';
import { ActionButton, ActionError, ui } from '../ui';
import { useSaveAction } from '../use-save-action';
import { HabitSwitch } from './habit-switch';

export function HabitSettings({ habit, refresh }: { habit: Habit; refresh: () => Promise<void> | undefined }) {
  const [draft, setDraft] = useState<string>();
  const action = useSaveAction();
  const label = draft ?? habit.label;
  const trimmed = label.trim();

  function saveLabel() {
    void action.run(async () => {
      await habits.setLabel(habit.id, trimmed);
      await refresh();
      setDraft(undefined);
    }, 'Nie udało się zapisać nazwy nawyku. Spróbuj ponownie.');
  }

  function setActive(active: boolean) {
    void action.run(async () => {
      await habits.setActive(habit.id, active);
      await refresh();
    }, 'Nie udało się zmienić widoczności nawyku. Spróbuj ponownie.');
  }

  return (
    <View style={ui.card}>
      <View style={ui.field}>
        <Text style={ui.label}>Nazwa nawyku</Text>
        <TextInput
          accessibilityLabel={`Nazwa nawyku ${habit.label}`}
          style={[ui.input, ui.body]}
          value={label}
          onChangeText={setDraft}
          editable={!action.busy}
        />
      </View>
      <ActionError message={action.error || (!trimmed ? 'Wpisz nazwę nawyku.' : '')} />
      <ActionButton
        label="Zapisz nazwę"
        accessibilityLabel={`Zapisz nazwę nawyku ${habit.label}`}
        variant="secondary"
        onPress={saveLabel}
        disabled={action.busy || !trimmed || trimmed === habit.label}
      />
      <HabitSwitch
        label="Pokazuj w Dzisiaj"
        accessibilityLabel={`Pokazuj nawyk ${habit.label} w Dzisiaj`}
        value={habit.isActive}
        disabled={action.busy}
        onValueChange={setActive}
      />
    </View>
  );
}
