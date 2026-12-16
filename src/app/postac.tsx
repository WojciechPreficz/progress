import { Text } from 'react-native';

import { Screen, ui } from '../features/ui';

export default function CharacterScreen() {
  return (
    <Screen>
      <Text style={ui.body}>Tutaj pojawią się poziom postaci i zdobyte XP.</Text>
    </Screen>
  );
}
