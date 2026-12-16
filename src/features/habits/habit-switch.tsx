import { StyleSheet, Switch, Text, View, type SwitchProps } from 'react-native';

import { colors, ui } from '../ui';

type HabitSwitchProps = Pick<SwitchProps, 'value' | 'disabled' | 'onValueChange' | 'accessibilityLabel'> & {
  label: string;
};

export function HabitSwitch({ label, accessibilityLabel = label, ...props }: HabitSwitchProps) {
  return (
    <View style={styles.row}>
      <Text style={[ui.label, styles.label]}>{label}</Text>
      <Switch accessibilityLabel={accessibilityLabel} trackColor={{ true: colors.accent }} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { flex: 1 },
});
