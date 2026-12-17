import { Stack } from 'expo-router';

import { colors } from '../../features/ui';

export const unstable_settings = { initialRouteName: 'index' };

export default function TrainingLayout() {
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text }}>
      <Stack.Screen name="index" options={{ title: 'Trening' }} />
      <Stack.Screen name="[id]" options={{ title: 'Plan treningowy' }} />
      <Stack.Screen name="sesja/[id]" options={{ title: 'Trening w toku' }} />
      <Stack.Screen name="historia/index" options={{ title: 'Historia treningów' }} />
      <Stack.Screen name="historia/[id]" options={{ title: 'Ukończony trening' }} />
      <Stack.Screen name="progres/index" options={{ title: 'Progres ćwiczeń' }} />
      <Stack.Screen name="progres/[id]" options={{ title: 'Historia ćwiczenia' }} />
    </Stack>
  );
}
