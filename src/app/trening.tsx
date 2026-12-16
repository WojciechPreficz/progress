import { useState } from 'react';
import { Text } from 'react-native';

import { NumericField, Screen, ui } from '../features/ui';

export default function TrainingScreen() {
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');

  return (
    <Screen>
      <Text accessibilityRole="header" style={ui.heading}>Wprowadzanie serii</Text>
      <Text style={ui.body}>Zapis serii będzie dostępny po dodaniu sesji treningowych.</Text>
      <NumericField label="kg na hantel" inputMode="decimal" value={weight} onChangeText={setWeight} />
      <NumericField label="Powtórzenia" inputMode="numeric" value={reps} onChangeText={setReps} />
    </Screen>
  );
}
