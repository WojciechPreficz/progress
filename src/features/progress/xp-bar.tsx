import { StyleSheet, Text, View } from 'react-native';

import { XP_PER_LEVEL } from '../../domain/progress';
import { colors, ui } from '../ui';

type XpBarProps = {
  level: number;
  levelXp: number;
  xpToNextLevel: number;
};

export function XpBar({ level, levelXp, xpToNextLevel }: XpBarProps) {
  return (
    <View style={styles.group}>
      <View
        accessible
        accessibilityLabel="Postęp poziomu"
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: XP_PER_LEVEL, now: levelXp }}
        style={styles.track}
      >
        <View style={[styles.fill, { width: `${levelXp / XP_PER_LEVEL * 100}%` }]} />
      </View>
      <Text style={ui.muted} accessibilityLiveRegion="polite">
        {xpToNextLevel} XP do poziomu {level + 1}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.selected, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.accent },
});
