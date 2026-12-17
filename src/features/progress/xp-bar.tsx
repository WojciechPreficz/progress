import { StyleSheet, Text, View } from 'react-native';

import { colors, ui } from '../ui';

type XpBarProps = {
  level: number;
  levelXp: number;
  xpToNextLevel: number;
};

export function XpBar({ level, levelXp, xpToNextLevel }: XpBarProps) {
  const levelUpCost = levelXp + xpToNextLevel;

  return (
    <View style={styles.group}>
      <View
        accessible
        accessibilityLabel="Postęp poziomu"
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: levelUpCost, now: levelXp }}
        style={styles.track}
      >
        <View style={[styles.fill, { width: `${levelXp / levelUpCost * 100}%` }]} />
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
