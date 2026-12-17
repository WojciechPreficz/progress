import { StyleSheet, Text, View } from 'react-native';

import { formatLocalDate } from '../../domain/dates';
import type { BodyMeasurement } from '../../domain/measurements';
import { formatKilograms } from '../../domain/weight';
import { colors, ui } from '../ui';

export function MeasurementChart({ measurements }: { measurements: BodyMeasurement[] }) {
  if (measurements.length < 2) {
    return null;
  }

  const points = measurements.map(({ localDate, weightG }) => ({ localDate, weightG, day: Date.parse(localDate) }));
  const newest = points[0];
  const oldest = points[points.length - 1];
  let min = newest.weightG;
  let max = newest.weightG;
  for (const { weightG } of points) {
    min = Math.min(min, weightG);
    max = Math.max(max, weightG);
  }
  const span = max - min;

  return (
    <View style={ui.card}>
      <Text accessibilityRole="header" style={ui.label}>Wykres masy ciała</Text>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Wykres ${points.length} pomiarów od ${formatLocalDate(oldest.localDate)} do ${formatLocalDate(newest.localDate)}. ` +
          `Zakres masy od ${formatKilograms(min)} do ${formatKilograms(max)} kg. Wartości są dostępne na liście pomiarów.`}
      >
        <View style={styles.chart} importantForAccessibility="no-hide-descendants">
          <View style={[styles.weightAxis, span === 0 && styles.flatWeightAxis]}>
            <Text style={ui.muted}>{formatKilograms(max)} kg</Text>
            {span > 0 && <Text style={ui.muted}>{formatKilograms(min)} kg</Text>}
          </View>
          <View style={styles.timeline}>
            <View style={styles.plot}>
              <View style={styles.grid} />
              {points.map(({ localDate, weightG, day }) => (
                <View
                  key={localDate}
                  style={[styles.dot, {
                    left: `${100 * (day - oldest.day) / (newest.day - oldest.day)}%`,
                    top: `${span === 0 ? 50 : 100 * (max - weightG) / span}%`,
                  }]}
                />
              ))}
            </View>
            <View style={styles.dates}>
              <Text style={ui.muted}>{formatLocalDate(oldest.localDate)}</Text>
              <Text style={[ui.muted, styles.lastDate]}>{formatLocalDate(newest.localDate)}</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', gap: 12 },
  weightAxis: { justifyContent: 'space-between', height: 128, maxWidth: '34%' },
  flatWeightAxis: { justifyContent: 'center' },
  timeline: { flex: 1, gap: 10 },
  plot: { height: 108, marginVertical: 10, marginHorizontal: 5 },
  grid: {
    ...StyleSheet.absoluteFill,
    borderColor: colors.outline,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    position: 'absolute', width: 9, height: 9, borderRadius: 5,
    marginLeft: -4.5, marginTop: -4.5, backgroundColor: colors.accent,
  },
  dates: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  lastDate: { flexShrink: 1, textAlign: 'right' },
});
