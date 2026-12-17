import { Stack } from 'expo-router';

import { colors } from '../../features/ui';

export const unstable_settings = { initialRouteName: 'index' };

export default function SettingsLayout() {
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text }}>
      <Stack.Screen name="index" options={{ title: 'Ustawienia' }} />
      <Stack.Screen name="plan" options={{ title: 'Edytor planu' }} />
      <Stack.Screen name="przypomnienia" options={{ title: 'Przypomnienia' }} />
    </Stack>
  );
}
