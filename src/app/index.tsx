import { Text } from 'react-native';

import { Screen, ui } from '../features/ui';

export default function TodayScreen() {
  return (
    <Screen>
      <Text style={ui.body}>Nie dodano jeszcze planu treningowego.</Text>
    </Screen>
  );
}
