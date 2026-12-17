import { useHeaderHeight } from 'expo-router/react-navigation';
import { type ComponentRef, useRef, useState, useSyncExternalStore } from 'react';
import { Keyboard, KeyboardAvoidingView, Linking, Pressable, type ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { reminderSettings } from '../../db/database';
import { ReminderSettingsError, workoutDays, type ReminderSettings } from '../../domain/reminders';
import { AppStatus } from '../../features/app-status';
import { ActionButton, ActionError, colors, Screen, SettingSwitch, ui } from '../../features/ui';
import { useSaveAction } from '../../features/use-save-action';
import { useWorkoutData } from '../../features/workouts/use-workout-data';
import { reminderStatus, syncReminders } from '../../platform/reminders';

export default function RemindersScreen() {
  const headerHeight = useHeaderHeight();
  const { data, failed, retry } = useWorkoutData(reminderSettings.get);
  if (failed) {
    return <AppStatus title="Nie udało się wczytać przypomnień" onRetry={retry} />;
  }
  if (!data) {
    return <AppStatus title="Wczytywanie przypomnień…" />;
  }
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={ui.screen}>
      <ReminderForm initialSettings={data} />
    </KeyboardAvoidingView>
  );
}

function ReminderForm({ initialSettings }: { initialSettings: ReminderSettings }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [saved, setSaved] = useState(initialSettings);
  const [draft, setDraft] = useState(initialSettings);
  const [showSaved, setShowSaved] = useState(false);
  const status = useSyncExternalStore(reminderStatus.subscribe, reminderStatus.get);
  const { busy, error, run } = useSaveAction((problem) => (
    problem instanceof ReminderSettingsError ? problem.message : undefined
  ));

  function revealFocusedTime() {
    const scrollView = scroll.current;
    const viewport = scrollView?.getNativeScrollRef();
    const input = TextInput.State.currentlyFocusedInput();
    const keyboard = Keyboard.metrics();
    if (!scrollView || !viewport || !input || !keyboard || !viewport.contains(input)) {
      return;
    }

    const viewportBounds = viewport.getBoundingClientRect();
    const inputBounds = input.getBoundingClientRect();
    const margin = 12;
    const visibleBottom = Math.min(viewportBounds.bottom, keyboard.screenY);
    const bottomOverlap = inputBounds.bottom + margin - visibleBottom;
    const scrollBy = bottomOverlap > 0 ? bottomOverlap : Math.min(0, inputBounds.top - viewportBounds.top - margin);
    if (Math.abs(scrollBy) >= 1) {
      scrollView.scrollTo({ y: Math.max(0, viewport.scrollTop + scrollBy) });
    }
  }

  function change(values: Partial<ReminderSettings>) {
    setDraft((current) => ({ ...current, ...values }));
    setShowSaved(false);
  }

  async function save() {
    await reminderSettings.save(draft);
    const firstEnabled = !saved.workoutEnabled && !saved.habitsEnabled
      && (draft.workoutEnabled || draft.habitsEnabled);
    setSaved(draft);
    setShowSaved(true);
    await syncReminders(firstEnabled);
  }

  return (
    <Screen ref={scroll} onKeyboardDidShow={revealFocusedTime} onLayout={revealFocusedTime}>
      <Text style={ui.muted}>Godzina dostarczenia przypomnienia jest orientacyjna.</Text>
      <View style={ui.card}>
        <SettingSwitch label="Przypomnienia o treningu" value={draft.workoutEnabled} disabled={busy}
          onValueChange={(workoutEnabled) => change({ workoutEnabled })} />
        <Text style={ui.label}>Dni treningu</Text>
        <View style={styles.days}>
          {workoutDays.map(({ label, shortLabel, bit }) => {
            const checked = (draft.workoutDaysMask & bit) !== 0;
            return (
              <Pressable key={bit} accessibilityRole="checkbox" accessibilityLabel={label}
                accessibilityState={{ checked, disabled: busy }} disabled={busy}
                onPress={() => {
                  setDraft((current) => ({ ...current, workoutDaysMask: current.workoutDaysMask ^ bit }));
                  setShowSaved(false);
                }}
                style={({ pressed }) => [styles.day, checked && styles.selectedDay, (pressed || busy) && ui.faded]}>
                <Text style={[ui.buttonLabel, checked && ui.primaryLabel]}>{shortLabel}</Text>
              </Pressable>
            );
          })}
        </View>
        <TimeField label="Godzina treningu" time={draft.workoutTime} disabled={busy} onFocus={revealFocusedTime}
          onChange={(workoutTime) => change({ workoutTime })} />
      </View>
      <View style={ui.card}>
        <SettingSwitch label="Przypomnienia o nawykach" value={draft.habitsEnabled} disabled={busy}
          onValueChange={(habitsEnabled) => change({ habitsEnabled })} />
        <TimeField label="Codzienna godzina nawyków" time={draft.habitTime} disabled={busy} onFocus={revealFocusedTime}
          onChange={(habitTime) => change({ habitTime })} />
      </View>
      <ActionButton label="Zapisz przypomnienia" disabled={busy}
        onPress={() => void run(save, 'Nie udało się zapisać ustawień przypomnień.')} />
      <ActionError message={error} />
      {showSaved && <Text accessibilityLiveRegion="polite" style={ui.body}>Ustawienia zapisane.</Text>}
      {status.state === 'ready' && status.blocked.length > 0 && (
        <View style={ui.card}>
          <Text accessibilityLiveRegion="polite" style={ui.body}>
            Android blokuje powiadomienia{status.blocked.length === 2 ? ' o treningu i nawykach'
              : status.blocked[0] === 'workout' ? ' o treningu' : ' o nawykach'}.
          </Text>
          <ActionButton label="Otwórz ustawienia Androida" variant="secondary" disabled={busy}
            onPress={() => void run(Linking.openSettings, 'Nie udało się otworzyć ustawień Androida.')} />
        </View>
      )}
      {status.state === 'error' && (
        <View style={ui.card}>
          <ActionError message="Nie udało się ustawić powiadomień w Androidzie." />
          <ActionButton label="Ponów ustawianie powiadomień" variant="secondary" disabled={busy}
            onPress={() => void run(() => syncReminders(), 'Nie udało się ustawić powiadomień.')} />
        </View>
      )}
    </Screen>
  );
}

function TimeField({ label, time, disabled, onChange, onFocus }: {
  label: string;
  time: string | null;
  disabled: boolean;
  onChange: (time: string | null) => void;
  onFocus: () => void;
}) {
  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <TextInput accessibilityLabel={label} accessibilityHint="Format 24-godzinny, na przykład 18:30"
        autoCapitalize="none" autoCorrect={false} maxLength={5} editable={!disabled}
        onChangeText={(text) => onChange(text || null)} onFocus={onFocus} placeholder="GG:MM" placeholderTextColor={colors.muted}
        selectTextOnFocus style={ui.input} value={time ?? ''} />
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: { ...ui.button, ...ui.secondaryButton, minWidth: 48 },
  selectedDay: ui.primaryButton,
});
