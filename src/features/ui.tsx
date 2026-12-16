import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export const colors = {
  background: '#F6F8F5',
  surface: '#FFFFFF',
  text: '#16231C',
  muted: '#4D5C53',
  accent: '#1C6247',
  selected: '#E1F0E7',
  outline: '#687C6F',
};

export function Screen({ children }: PropsWithChildren) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={ui.screen}
      contentContainerStyle={ui.content}
    >
      {children}
    </ScrollView>
  );
}

type NumericFieldProps = Pick<TextInputProps, 'value' | 'onChangeText'> & {
  label: string;
  inputMode: 'decimal' | 'numeric';
};

export function NumericField({ label, inputMode, value, onChangeText }: NumericFieldProps) {
  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        inputMode={inputMode}
        onChangeText={onChangeText}
        selectTextOnFocus
        style={ui.input}
        value={value}
      />
    </View>
  );
}

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 16 },
  heading: { color: colors.text, fontSize: 24, fontWeight: '700' },
  body: { color: colors.text, fontSize: 17, lineHeight: 24 },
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
});
