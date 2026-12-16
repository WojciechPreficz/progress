import { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';

import { workouts } from '../../db/database';
import { type Exercise, type TemplateDraft, type WorkoutTemplate, TemplateValidationError } from '../../domain/workouts';
import { ActionButton, colors, NumericField, Screen, ui } from '../ui';
import { ExercisePhoto } from './exercise-photos';

type DraftExercise = TemplateDraft['exercises'][number] & { key: string };
type EditorProps = {
  template: WorkoutTemplate | null;
  catalog: Exercise[];
  onDone: () => void;
};

export function TemplateEditor({ template, catalog, onDone }: EditorProps) {
  const [name, setName] = useState(template?.name ?? '');
  const [entries, setEntries] = useState<DraftExercise[]>(() =>
    template?.exercises.map(({ id, exercise, sets, min, max }) => ({
      id, key: id, exercise, sets: String(sets), min: String(min), max: String(max),
    })) ?? [],
  );
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const nextKey = useRef(0);
  const committing = useRef(false);

  function addExercise(exercise: DraftExercise['exercise']) {
    const key = `draft-${nextKey.current++}`;
    const [min, max] = exercise.unit === 'seconds' ? ['20', '45'] : ['8', '12'];
    setEntries((previous) => [...previous, { key, exercise, sets: '2', min, max }]);
    setPicking(false);
    setSearch('');
  }

  function updateEntry(key: string, update: Partial<DraftExercise>) {
    setEntries((previous) => previous.map((entry) => entry.key === key ? { ...entry, ...update } : entry));
  }

  function moveEntry(from: number, offset: number) {
    setEntries((previous) => {
      const to = from + offset;
      if (to < 0 || to >= previous.length) {
        return previous;
      }
      const next = [...previous];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  }

  async function commit(operation: () => Promise<unknown>, failureMessage: string) {
    if (committing.current) {
      return;
    }
    committing.current = true;
    setBusy(true);
    setError('');
    try {
      await operation();
      onDone();
    } catch (problem) {
      if (problem instanceof TemplateValidationError) {
        setError(problem.message);
      } else {
        console.error(failureMessage, problem);
        setError(failureMessage);
      }
    } finally {
      committing.current = false;
      setBusy(false);
    }
  }

  function archive(id: string) {
    Alert.alert('Archiwizować plan?', 'Zarchiwizowany plan zniknie z listy wyboru treningu.', [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Archiwizuj',
        style: 'destructive',
        onPress: () => void commit(() => workouts.archiveTemplate(id), 'Nie udało się zarchiwizować planu.'),
      },
    ]);
  }

  const filtered = catalog.filter((exercise) =>
    exercise.name.toLocaleLowerCase('pl-PL').includes(search.trim().toLocaleLowerCase('pl-PL')),
  );

  return (
    <Screen>
      <View style={ui.field}>
        <Text style={ui.label}>Nazwa planu</Text>
        <TextInput
          accessibilityLabel="Nazwa planu"
          editable={!busy}
          onChangeText={setName}
          style={styles.textInput}
          value={name}
        />
      </View>
      <Text accessibilityRole="header" style={ui.heading}>Ćwiczenia</Text>
      {entries.map((entry, index) => (
        <ExerciseEditorCard
          key={entry.key}
          entry={entry}
          busy={busy}
          first={index === 0}
          last={index === entries.length - 1}
          onUpdate={(update) => updateEntry(entry.key, update)}
          onMove={(offset) => moveEntry(index, offset)}
          onRemove={() => setEntries((previous) => previous.filter((item) => item.key !== entry.key))}
        />
      ))}
      <ActionButton
        label={picking ? 'Zamknij listę ćwiczeń' : 'Wybierz z listy ćwiczeń'}
        variant="secondary"
        disabled={busy}
        onPress={() => setPicking(!picking)}
      />
      {picking && (
        <View style={ui.card}>
          <TextInput
            accessibilityLabel="Szukaj ćwiczenia"
            editable={!busy}
            onChangeText={setSearch}
            placeholder="Szukaj ćwiczenia"
            placeholderTextColor={colors.muted}
            style={styles.textInput}
            value={search}
          />
          {filtered.length === 0 && <Text style={ui.muted}>Brak ćwiczeń na liście.</Text>}
          {filtered.map((exercise) => (
            <ActionButton
              key={exercise.id}
              label={exercise.name}
              variant="secondary"
              disabled={busy}
              onPress={() => addExercise(exercise)}
            />
          ))}
        </View>
      )}
      <ActionButton
        label="Dodaj własne ćwiczenie"
        variant="secondary"
        disabled={busy}
        onPress={() => addExercise({ name: '', unit: 'reps' })}
      />
      {error !== '' && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
      <ActionButton
        label={busy ? 'Zapisywanie…' : 'Zapisz plan'}
        disabled={busy}
        onPress={() => void commit(
          () => workouts.saveTemplate({ id: template?.id, name, exercises: entries }),
          'Nie udało się zapisać planu. Spróbuj ponownie.',
        )}
      />
      {template && (
        <ActionButton
          label="Archiwizuj plan"
          variant="danger"
          disabled={busy}
          onPress={() => archive(template.id)}
        />
      )}
    </Screen>
  );
}

type CardProps = {
  entry: DraftExercise;
  busy: boolean;
  first: boolean;
  last: boolean;
  onUpdate: (update: Partial<DraftExercise>) => void;
  onMove: (offset: number) => void;
  onRemove: () => void;
};

function ExerciseEditorCard({ entry, busy, first, last, onUpdate, onMove, onRemove }: CardProps) {
  const { exercise } = entry;
  const unit = exercise.unit === 'seconds' ? 's' : 'powt.';
  const label = exercise.name || 'nowe ćwiczenie';
  return (
    <View style={ui.card}>
      {'id' in exercise ? (
        <View style={styles.exerciseTitle}>
          <ExercisePhoto exercise={exercise} thumbnail />
          <Text accessibilityRole="header" style={[ui.label, styles.grow]}>{exercise.name}</Text>
        </View>
      ) : (
        <>
          <Text style={ui.label}>Nazwa ćwiczenia</Text>
          <TextInput
            accessibilityLabel="Nazwa ćwiczenia"
            editable={!busy}
            onChangeText={(name) => onUpdate({ exercise: { ...exercise, name } })}
            style={styles.textInput}
            value={exercise.name}
          />
          <ActionButton
            label={exercise.unit === 'seconds' ? 'Cel w sekundach · zmień' : 'Cel w powtórzeniach · zmień'}
            variant="secondary"
            disabled={busy}
            onPress={() => {
              const next = exercise.unit === 'seconds' ? 'reps' : 'seconds';
              onUpdate({ exercise: { ...exercise, unit: next }, min: '', max: '' });
            }}
          />
        </>
      )}
      <View style={styles.row}>
        {([
          ['sets', 'Serie'],
          ['min', `Min. ${unit}`],
          ['max', `Maks. ${unit}`],
        ] as const).map(([field, title]) => (
          <View key={field} style={styles.grow}>
            <NumericField
              editable={!busy}
              inputMode="numeric"
              label={title}
              value={entry[field]}
              onChangeText={(value) => onUpdate({ [field]: value })}
            />
          </View>
        ))}
      </View>
      <View style={styles.actions}>
        <ActionButton
          accessibilityLabel={`Przesuń w górę: ${label}`}
          disabled={busy || first}
          label="↑ Góra"
          onPress={() => onMove(-1)}
          variant="secondary"
        />
        <ActionButton
          accessibilityLabel={`Przesuń w dół: ${label}`}
          disabled={busy || last}
          label="↓ Dół"
          onPress={() => onMove(1)}
          variant="secondary"
        />
        <ActionButton
          accessibilityLabel={`Usuń: ${label}`}
          disabled={busy}
          label="Usuń"
          onPress={onRemove}
          variant="danger"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  exerciseTitle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  textInput: { ...ui.input, fontSize: 17 },
  error: { color: colors.danger, fontSize: 16 },
});
