import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, ui } from './ui';

type AppStatusProps = {
  title: string;
  onRetry?: () => void;
};

export function AppStatus({ title, onRetry }: AppStatusProps) {
  return (
    <SafeAreaView style={ui.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        {!onRetry && <ActivityIndicator size="large" color={colors.accent} />}
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>
          {title}
        </Text>
        {onRetry && (
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <Text style={styles.buttonLabel}>Spróbuj ponownie</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  button: {
    minHeight: 48,
    borderRadius: 10,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: colors.accent,
  },
  pressed: { opacity: 0.8 },
  buttonLabel: { color: colors.surface, fontSize: 16, fontWeight: '700', textAlign: 'center' },
});
