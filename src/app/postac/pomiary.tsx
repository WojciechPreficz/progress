import { useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';

import { measurements } from '../../db/database';
import { formatLocalDate, getLocalDate } from '../../domain/dates';
import { MeasurementValidationError, type BodyMeasurement } from '../../domain/measurements';
import { formatKilograms } from '../../domain/weight';
import { AppStatus } from '../../features/app-status';
import { MeasurementChart } from '../../features/measurements/measurement-chart';
import { ActionButton, ActionError, NumericField, Screen, ui } from '../../features/ui';
import { useSaveAction } from '../../features/use-save-action';
import { useWorkoutData } from '../../features/workouts/use-workout-data';

export default function MeasurementsRoute() {
  const { data, failed, refresh, retry } = useWorkoutData(measurements.list);
  const [editor, setEditor] = useState<{ measurement?: BodyMeasurement }>();

  if (failed) {
    return <AppStatus title="Nie udało się wczytać pomiarów" onRetry={retry} />;
  }
  if (!data) {
    return <AppStatus title="Wczytywanie pomiarów…" />;
  }
  if (editor) {
    return (
      <MeasurementForm
        key={editor.measurement?.id ?? 'new'}
        measurement={editor.measurement}
        history={data}
        onEdit={(measurement) => setEditor({ measurement })}
        onClose={() => setEditor(undefined)}
        onSaved={async () => {
          await refresh();
          setEditor(undefined);
        }}
      />
    );
  }

  const latest = data[0];
  return (
    <Screen>
      <View style={ui.card}>
        {latest ? (
          <>
            <Text accessibilityRole="header" style={ui.label}>Ostatni pomiar</Text>
            <Text style={ui.heading}>{formatKilograms(latest.weightG)} kg</Text>
            <Text style={ui.muted}>{formatLocalDate(latest.localDate)}</Text>
          </>
        ) : <Text style={ui.body}>Nie masz jeszcze pomiarów masy ciała.</Text>}
        <ActionButton label={latest ? 'Dodaj pomiar' : 'Dodaj pierwszy pomiar'} onPress={() => setEditor({})} />
      </View>
      <MeasurementChart measurements={data} />
      {latest && <Text accessibilityRole="header" style={ui.heading}>Historia pomiarów</Text>}
      {data.map((measurement) => (
        <View key={measurement.id} style={ui.card}>
          <Text style={ui.label}>{formatLocalDate(measurement.localDate)} · {formatKilograms(measurement.weightG)} kg</Text>
          <ActionButton
            label="Edytuj"
            accessibilityLabel={`Edytuj pomiar z ${formatLocalDate(measurement.localDate)}`}
            variant="secondary"
            onPress={() => setEditor({ measurement })}
          />
        </View>
      ))}
    </Screen>
  );
}

function MeasurementForm({ measurement, history, onEdit, onClose, onSaved }: {
  measurement?: BodyMeasurement;
  history: BodyMeasurement[];
  onEdit: (measurement: BodyMeasurement) => void;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [localDate, setLocalDate] = useState(() => measurement?.localDate ?? getLocalDate(new Date()));
  const [weight, setWeight] = useState(() => measurement ? formatKilograms(measurement.weightG) : '');
  const action = useSaveAction((error) => error instanceof MeasurementValidationError ? error.message : undefined);
  const conflict = history.find((entry) => entry.id !== measurement?.id && entry.localDate === localDate.trim());

  function remove(entry: BodyMeasurement) {
    Alert.alert('Usunąć pomiar?', `${formatLocalDate(entry.localDate)} · ${formatKilograms(entry.weightG)} kg`, [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Usuń', style: 'destructive', onPress: () => void action.run(async () => {
          await measurements.remove(entry.id);
          await onSaved();
        }, 'Nie udało się usunąć pomiaru.'),
      },
    ]);
  }

  return (
    <Screen>
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.heading}>{measurement ? 'Edytuj pomiar' : 'Dodaj pomiar'}</Text>
        <View style={ui.field}>
          <Text style={ui.label}>Data (RRRR-MM-DD)</Text>
          <TextInput
            accessibilityLabel="Data pomiaru w formacie rok, miesiąc, dzień"
            autoCorrect={false}
            editable={!action.busy}
            onChangeText={setLocalDate}
            selectTextOnFocus
            style={ui.input}
            value={localDate}
          />
        </View>
        <NumericField label="Masa ciała (kg)" inputMode="decimal" value={weight} onChangeText={setWeight} editable={!action.busy} />
        {conflict && (
          <ActionButton
            label={`Edytuj istniejący pomiar z ${formatLocalDate(conflict.localDate)}`}
            variant="secondary"
            disabled={action.busy}
            onPress={() => onEdit(conflict)}
          />
        )}
        <ActionError message={action.error} />
        <ActionButton
          label="Zapisz pomiar"
          disabled={action.busy}
          onPress={() => void action.run(async () => {
            await measurements.save({ id: measurement?.id, localDate, weight });
            await onSaved();
          }, 'Nie udało się zapisać pomiaru.')}
        />
        <ActionButton label="Anuluj" variant="secondary" disabled={action.busy} onPress={onClose} />
        {measurement && (
          <ActionButton label="Usuń pomiar" variant="danger" disabled={action.busy} onPress={() => remove(measurement)} />
        )}
      </View>
    </Screen>
  );
}
