import { type ComponentRef, useRef, useState } from 'react';
import { Alert, Pressable, type ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { sessions } from '../../db/database';
import { formatKilograms, nextSetNumber, parseSetValues, type SessionExercise, type SessionSummary, type SetValues } from '../../domain/sessions';
import { ActionButton, ActionError, colors, NumericField, Screen, ui } from '../ui';
import { ExercisePhoto, referenceFor } from './exercise-photos';
import { useSessionAction } from './session-actions';
import { describeSet, resultUnit } from './session-display';

type SetSelection = { entryId: string; number: number };
type NoteDraft = { entryId: string; text: string; submitted?: boolean };

type EditorProps = {
  session: SessionSummary & { exercises: SessionExercise[] };
  refresh: () => Promise<void> | undefined;
  onComplete: () => void;
  onDiscard: () => void;
};

export function SessionEditor({ session, refresh, onComplete, onDiscard }: EditorProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [pickedSet, setPickedSet] = useState<SetSelection>();
  const [noteDraft, setNoteDraft] = useState<NoteDraft>();
  const save = useSessionAction();
  const saveNote = useSessionAction();
  const close = useSessionAction();
  const busy = save.busy || saveNote.busy || close.busy;

  const first = session.exercises.find((entry) => nextSetNumber(entry) !== undefined);
  const entry = pickedSet ? session.exercises.find(({ id }) => id === pickedSet.entryId) : first;
  const number = pickedSet?.number ?? (entry && nextSetNumber(entry));
  const recorded = session.exercises.reduce((total, exercise) => total + exercise.recordedSets.length, 0);
  const planned = session.exercises.reduce((total, exercise) => total + exercise.sets, 0);

  function chooseSet(selection?: SetSelection) {
    setPickedSet(selection);
    scroll.current?.scrollTo({ y: 0 });
  }

  function complete(allowShort: boolean) {
    void close.run(async () => {
      await sessions.finish(session.id, allowShort);
      onComplete();
    }, 'Nie udało się zakończyć treningu.');
  }

  function discard() {
    Alert.alert('Odrzucić trening?', 'Zapisane serie i notatki nie pojawią się w historii treningów.', [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Odrzuć', style: 'destructive', onPress: () => void close.run(async () => {
          await sessions.discard(session.id);
          onDiscard();
        }, 'Nie udało się odrzucić treningu.'),
      },
    ]);
  }

  return (
    <Screen ref={scroll}>
      <Text style={ui.body} accessibilityLiveRegion="polite">Zapisane serie {recorded} / {planned}</Text>
      {entry && number !== undefined && (
        <SetEditor
          key={`${entry.id}-${number}`}
          entry={entry}
          number={number}
          busy={busy}
          error={save.error}
          onSave={(values) => void save.run(async () => {
            await sessions.saveSet(session.id, entry.id, number, values);
            await refresh();
            chooseSet();
          }, 'Nie udało się zapisać serii. Spróbuj ponownie.')}
          onCancel={pickedSet ? () => chooseSet() : undefined}
        />
      )}
      {session.exercises.map((exercise) => {
        const next = nextSetNumber(exercise);
        const showingNext = entry?.id === exercise.id && number === next;
        const editingNote = noteDraft?.entryId === exercise.id ? noteDraft : undefined;
        const noteAction = editingNote ? 'Zamknij' : exercise.note ? 'Edytuj' : 'Dodaj';
        return (
          <View key={exercise.id} style={ui.card}>
            <View style={styles.exerciseHeader}>
              <Text accessibilityRole="header" style={[ui.label, styles.exerciseTitle]}>{exercise.exercise.name}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${noteAction} notatkę do ćwiczenia ${exercise.exercise.name}`}
                accessibilityState={{ disabled: busy, expanded: Boolean(editingNote) }}
                disabled={busy}
                hitSlop={8}
                onPress={() => setNoteDraft(editingNote ? undefined : { entryId: exercise.id, text: exercise.note ?? '' })}
                style={({ pressed }) => [
                  styles.noteToggle, Boolean(exercise.note) && ui.secondaryButton, (pressed || busy) && ui.faded,
                ]}
              >
                <Text style={styles.noteIcon}>{editingNote ? '−' : '+'}</Text>
              </Pressable>
            </View>
            {editingNote && (
              <View style={ui.field}>
                <TextInput
                  accessibilityLabel={`Notatka do ćwiczenia ${exercise.exercise.name}`}
                  autoFocus
                  editable={!busy}
                  multiline
                  onChangeText={(text) => setNoteDraft({ ...editingNote, text })}
                  placeholder="Wpisz notatkę"
                  placeholderTextColor={colors.muted}
                  style={[ui.input, styles.noteInput]}
                  value={editingNote.text}
                />
                <ActionError message={editingNote.submitted ? saveNote.error : ''} />
                <ActionButton
                  label="Zapisz notatkę"
                  variant="secondary"
                  disabled={busy}
                  onPress={() => {
                    setNoteDraft({ ...editingNote, submitted: true });
                    void saveNote.run(async () => {
                      await sessions.saveExerciseNote(session.id, exercise.id, editingNote.text);
                      await refresh();
                      setNoteDraft(undefined);
                    }, 'Nie udało się zapisać notatki. Spróbuj ponownie.');
                  }}
                />
              </View>
            )}
            <Text style={ui.muted}>Zapisane serie {exercise.recordedSets.length} / {exercise.sets}</Text>
            {exercise.recordedSets.map((set) => {
              const description = describeSet(set, exercise.exercise);
              return (
                <ActionButton
                  key={set.number}
                  accessibilityLabel={`Edytuj serię ${set.number}, ${exercise.exercise.name}, ${description}`}
                  label={`Edytuj serię ${set.number} · ${description}`}
                  variant="secondary"
                  disabled={busy}
                  onPress={() => chooseSet({ entryId: exercise.id, number: set.number })}
                />
              );
            })}
            {next !== undefined && !showingNext && (
              <ActionButton
                accessibilityLabel={`Otwórz serię ${next}, ${exercise.exercise.name}`}
                label={`Otwórz serię ${next}`}
                variant="secondary"
                disabled={busy}
                onPress={() => chooseSet({ entryId: exercise.id, number: next })}
              />
            )}
          </View>
        );
      })}
      {recorded === 0 && <Text style={ui.muted}>Zapisz co najmniej jedną serię, aby zakończyć trening.</Text>}
      <ActionError message={close.error} />
      <ActionButton
        disabled={busy || recorded === 0}
        label={recorded > 0 && recorded < planned ? 'Zakończ jako trening skrócony' : 'Zakończ trening'}
        onPress={() => complete(recorded < planned)}
      />
      <ActionButton label="Odrzuć trening" variant="danger" disabled={busy} onPress={discard} />
    </Screen>
  );
}

type SetEditorProps = {
  entry: SessionExercise;
  number: number;
  busy: boolean;
  error: string;
  onSave: (values: SetValues) => void;
  onCancel?: () => void;
};

function SetEditor({ entry, number, busy, error, onSave, onCancel }: SetEditorProps) {
  const { exercise } = entry;
  const reference = referenceFor(exercise);
  const saved = entry.recordedSets.find((set) => set.number === number);
  const previous = entry.previousSets.find((set) => set.number === number);
  const [weight, setWeight] = useState(saved ? formatKilograms(saved.weightG) : reference?.bodyWeight ? '0' : '');
  const [result, setResult] = useState(saved ? String(saved.result) : '');
  const [inputError, setInputError] = useState('');
  const target = entry.min === entry.max ? `${entry.min}` : `${entry.min}–${entry.max}`;
  const weightLabel = reference ? (reference.bodyWeight ? 'Obciążenie (kg)' : 'Obciążenie (kg na hantel)')
    : 'Obciążenie (kg lub kg na hantel)';

  function submit() {
    const values = parseSetValues(weight, result);
    if (typeof values === 'string') {
      setInputError(values);
      return;
    }
    setInputError('');
    onSave(values);
  }

  return (
    <View style={ui.card}>
      <Text accessibilityRole="header" style={ui.heading}>{exercise.name}</Text>
      <Text style={ui.body}>{`${saved ? 'Edycja serii' : 'Seria'} ${number} z ${entry.sets} · cel ${target} ${resultUnit(exercise)}`}</Text>
      <ExercisePhoto exercise={exercise} thumbnail />
      {previous && (
        <>
          <Text style={ui.muted}>Ostatni trening · {describeSet(previous, exercise)}</Text>
          <ActionButton
            label="Użyj poprzedniego wyniku"
            variant="secondary"
            disabled={busy}
            onPress={() => {
              setWeight(formatKilograms(previous.weightG));
              setResult(String(previous.result));
              setInputError('');
            }}
          />
        </>
      )}
      <NumericField label={weightLabel} value={weight} onChangeText={setWeight} inputMode="decimal" editable={!busy} />
      <NumericField
        label={exercise.unit === 'seconds' ? 'Czas (sekundy)' : 'Powtórzenia'}
        value={result}
        onChangeText={setResult}
        inputMode="numeric"
        editable={!busy}
      />
      <ActionError message={inputError || error} />
      <ActionButton label="Zapisz serię" disabled={busy} onPress={submit} />
      {onCancel && <ActionButton label="Zamknij edycję" variant="secondary" disabled={busy} onPress={onCancel} />}
    </View>
  );
}

const styles = StyleSheet.create({
  exerciseHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  exerciseTitle: { flex: 1 },
  noteToggle: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  noteIcon: { color: colors.accent, fontSize: 22, fontWeight: '700' },
  noteInput: { minHeight: 72, paddingVertical: 10, fontSize: 16, textAlignVertical: 'top' },
});
