import { Stack } from 'expo-router';

import { colors } from '../../features/ui';

export const unstable_settings = { initialRouteName: 'index' };

export default function CharacterLayout() {
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text }}>
      <Stack.Screen name="index" options={{ title: 'Postać' }} />
      <Stack.Screen name="pomiary" options={{ title: 'Pomiary masy ciała' }} />
    </Stack>
  );
}
