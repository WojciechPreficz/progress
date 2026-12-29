import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ActionButton, colors, ui } from '../ui';

export type StopwatchState = { elapsedMs: number; startedAt: number | null };

export function elapsedMilliseconds({ elapsedMs, startedAt }: StopwatchState, now: number) {
  return startedAt === null ? elapsedMs : elapsedMs + Math.max(0, now - startedAt);
}

type PlankStopwatchProps = {
  stopwatch: StopwatchState;
  disabled: boolean;
  onToggle: () => void;
  onReset: () => void;
};

export function PlankStopwatch({ stopwatch, disabled, onToggle, onReset }: PlankStopwatchProps) {
  const [now, setNow] = useState(0);
  const running = stopwatch.startedAt !== null;

  useEffect(() => {
    if (!running) return;
    // Measure against the start time so delayed ticks do not lose time.
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, [running]);

  const seconds = Math.floor(elapsedMilliseconds(stopwatch, now) / 1000);
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(seconds % 60).padStart(2, '0');
  const control = running ? 'Wstrzymaj' : stopwatch.elapsedMs > 0 ? 'Wznów' : 'Start';

  return (
    <View style={styles.stopwatch}>
      <View style={styles.readout}>
        <Text style={ui.label}>Stoper</Text>
        <Text style={styles.time} accessibilityLabel={`Czas stopera, ${seconds} sekund`}>
          {`${minutes}:${remainder}`}
        </Text>
      </View>
      <View style={styles.actions}>
        <View style={styles.action}>
          <ActionButton label={control} accessibilityLabel={`${control} stoper`} disabled={disabled} onPress={onToggle} />
        </View>
        <View style={styles.action}>
          <ActionButton
            label="Wyzeruj"
            accessibilityLabel="Wyzeruj stoper"
            variant="secondary"
            disabled={disabled || (!running && stopwatch.elapsedMs === 0)}
            onPress={onReset}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stopwatch: { gap: 8, padding: 12, borderWidth: 1, borderColor: colors.outline, borderRadius: 10 },
  readout: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  time: { color: colors.text, fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexBasis: 105, flexGrow: 1 },
});
