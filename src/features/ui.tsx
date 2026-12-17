import type { ComponentProps, PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type SwitchProps, type TextInputProps } from 'react-native';

export const colors = {
  background: '#F6F8F5',
  surface: '#FFFFFF',
  text: '#16231C',
  muted: '#4D5C53',
  accent: '#1C6247',
  selected: '#E1F0E7',
  outline: '#687C6F',
  danger: '#A12A28',
};

type ScreenProps = PropsWithChildren<Pick<ComponentProps<typeof ScrollView>, 'ref' | 'onLayout' | 'onKeyboardDidShow'>>;

export function Screen({ children, ...props }: ScreenProps) {
  return (
    <ScrollView
      {...props}
      keyboardShouldPersistTaps="handled"
      style={ui.screen}
      contentContainerStyle={ui.content}
    >
      {children}
    </ScrollView>
  );
}

export function ActionError({ message }: { message: string }) {
  return message ? <Text accessibilityLiveRegion="polite" style={ui.error}>{message}</Text> : null;
}

type NumericFieldProps = Pick<TextInputProps, 'value' | 'onChangeText' | 'editable'> & {
  label: string;
  inputMode: 'decimal' | 'numeric';
};

export function NumericField({ label, inputMode, value, onChangeText, editable }: NumericFieldProps) {
  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        editable={editable}
        inputMode={inputMode}
        onChangeText={onChangeText}
        selectTextOnFocus
        style={ui.input}
        value={value}
      />
    </View>
  );
}

type SettingSwitchProps = Pick<SwitchProps, 'value' | 'disabled' | 'onValueChange' | 'accessibilityLabel'> & {
  label: string;
};

export function SettingSwitch({ label, accessibilityLabel = label, ...props }: SettingSwitchProps) {
  return (
    <View style={ui.switchRow}>
      <Text style={[ui.label, ui.switchLabel]}>{label}</Text>
      <Switch accessibilityLabel={accessibilityLabel} trackColor={{ true: colors.accent }} {...props} />
    </View>
  );
}

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  accessibilityLabel?: string;
};

export function ActionButton({
  label, onPress, variant = 'primary', disabled = false, accessibilityLabel,
}: ActionButtonProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        ui.button,
        variant === 'primary' ? ui.primaryButton : ui.secondaryButton,
        (pressed || disabled) && ui.faded,
      ]}
    >
      <Text style={[
        ui.buttonLabel,
        variant === 'primary' && ui.primaryLabel,
        variant === 'danger' && ui.dangerLabel,
      ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 16 },
  heading: { color: colors.text, fontSize: 24, fontWeight: '700' },
  body: { color: colors.text, fontSize: 17, lineHeight: 24 },
  muted: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  error: { color: colors.danger },
  field: { gap: 8 },
  label: { color: colors.text, fontSize: 16, fontWeight: '600' },
  input: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 22,
  },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 12 },
  button: {
    minHeight: 48, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  primaryButton: { backgroundColor: colors.accent },
  secondaryButton: { backgroundColor: colors.selected },
  buttonLabel: { color: colors.accent, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  primaryLabel: { color: colors.surface },
  dangerLabel: { color: colors.danger },
  faded: { opacity: 0.55 },
  switchRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  switchLabel: { flex: 1 },
});
