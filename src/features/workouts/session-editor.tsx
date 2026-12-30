import { type ComponentRef, useRef, useState } from 'react';
import { Alert, Keyboard, type ScrollView, Text, View } from 'react-native';

import { sessions } from '../../db/database';
import { formatKilograms, nextSetNumber, parseSetValues, type SessionExercise, type SessionSummary, type SetValues } from '../../domain/sessions';
import { ActionButton, ActionError, NumericField, Screen, ui } from '../ui';
import { ExerciseNoteHeader, useExerciseNoteEditor } from './exercise-note-editor';
import { ExerciseDemo } from './exercise-demo';
import { referenceFor } from './exercise-photos';
import { elapsedMilliseconds, PlankStopwatch, type StopwatchState } from './plank-stopwatch';
import { useSessionAction } from './session-actions';
import { describeSet, resultUnit } from './session-display';

type SetSelection = { entryId: string; number: number };

type EditorProps = {
  session: SessionSummary & { exercises: SessionExercise[] };
  refresh: () => Promise<void> | undefined;
  onComplete: () => void;
  onDiscard: () => void;
};

export function SessionEditor({ session, refresh, onComplete, onDiscard }: EditorProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [pickedSet, setPickedSet] = useState<SetSelection>();
  const save = useSessionAction();
  const noteEditor = useExerciseNoteEditor(session.id, refresh);
  const close = useSessionAction();
  const busy = save.busy || noteEditor.busy || close.busy;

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
        <View style={ui.card}>
          <ExerciseNoteHeader key={entry.id} entry={entry} editor={noteEditor} busy={busy} large />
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
        </View>
      )}
      {session.exercises.map((exercise) => {
        const next = nextSetNumber(exercise);
        const editingSet = entry?.id === exercise.id && number !== undefined;
        return (
          <View key={exercise.id} style={ui.card}>
            {editingSet ? (
              <Text accessibilityRole="header" style={ui.label}>{exercise.exercise.name}</Text>
            ) : <ExerciseNoteHeader entry={exercise} editor={noteEditor} busy={busy} />}
            <PreviousWorkout entry={exercise} />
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
            {next !== undefined && !(editingSet && number === next) && (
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

function PreviousWorkout({ entry }: { entry: SessionExercise }) {
  const unit = resultUnit(entry.exercise);
  const summaries = entry.previousSets.map((set) => {
    const weight = `${formatKilograms(set.weightG)} kg`;
    return `seria ${set.number} – ${weight} (${set.result} ${unit})`;
  });

  return (
    <>
      {summaries.length > 0 && (
        <Text style={ui.muted}>
          <Text style={ui.label}>Ostatni trening</Text>{` · ${summaries.join(' · ')}`}
        </Text>
      )}
      {Boolean(entry.previousNote) && (
        <Text style={ui.body}>
          <Text style={ui.label}>Notatka z ostatniego treningu</Text>{`\n${entry.previousNote}`}
        </Text>
      )}
    </>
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

const resetStopwatch: StopwatchState = { elapsedMs: 0, startedAt: null };

function SetEditor({ entry, number, busy, error, onSave, onCancel }: SetEditorProps) {
  const { exercise } = entry;
  const reference = referenceFor(exercise);
  const saved = entry.recordedSets.find((set) => set.number === number);
  const previous = entry.previousSets.find((set) => set.number === number);
  const [weight, setWeight] = useState(saved ? formatKilograms(saved.weightG) : reference?.bodyWeight ? '0' : '');
  const [resultInput, setResultInput] = useState<string>();
  const [inputError, setInputError] = useState('');
  const [playingDemo, setPlayingDemo] = useState(false);
  const [stopwatch, setStopwatch] = useState(resetStopwatch);
  const timing = stopwatch.startedAt !== null;
  const measuredSeconds = Math.floor(stopwatch.elapsedMs / 1000);
  const result = resultInput ?? (measuredSeconds > 0 ? String(measuredSeconds) : saved ? String(saved.result) : '');
  const target = entry.min === entry.max ? `${entry.min}` : `${entry.min}–${entry.max}`;
  const weightLabel = reference ? (reference.bodyWeight ? 'Obciążenie (kg)' : 'Obciążenie (kg na hantel)')
    : 'Obciążenie (kg lub kg na hantel)';

  function toggleStopwatch() {
    const now = Date.now();
    if (stopwatch.startedAt === null) {
      Keyboard.dismiss();
      setStopwatch({ ...stopwatch, startedAt: now });
    } else {
      const elapsedMs = elapsedMilliseconds(stopwatch, now);
      setStopwatch({ elapsedMs, startedAt: null });
      if (elapsedMs >= 1000) {
        setResultInput(undefined);
        setInputError('');
      }
    }
  }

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
    <>
      <Text style={ui.body}>{`${saved ? 'Edycja serii' : 'Seria'} ${number} z ${entry.sets} · cel ${target} ${resultUnit(exercise)}`}</Text>
      <PreviousWorkout entry={entry} />
      <ExerciseDemo exercise={exercise} playing={playingDemo} onToggle={() => setPlayingDemo((current) => !current)} />
      {previous && (
        <ActionButton
          label="Użyj poprzedniego wyniku"
          variant="secondary"
          disabled={busy || timing}
          onPress={() => {
            setWeight(formatKilograms(previous.weightG));
            setResultInput(String(previous.result));
            setInputError('');
          }}
        />
      )}
      <NumericField label={weightLabel} value={weight} onChangeText={setWeight} inputMode="decimal" editable={!busy} />
      {exercise.id === 'plank' && exercise.unit === 'seconds' && (
        <PlankStopwatch
          stopwatch={stopwatch}
          disabled={busy}
          onToggle={toggleStopwatch}
          onReset={() => setStopwatch(resetStopwatch)}
        />
      )}
      <NumericField
        label={exercise.unit === 'seconds' ? 'Czas (sekundy)' : 'Powtórzenia'}
        value={result}
        onChangeText={setResultInput}
        inputMode="numeric"
        editable={!busy && !timing}
      />
      <ActionError message={inputError || error} />
      <ActionButton label="Zapisz serię" disabled={busy || timing} onPress={submit} />
      {onCancel && <ActionButton label="Zamknij edycję" variant="secondary" disabled={busy} onPress={onCancel} />}
    </>
  );
}
