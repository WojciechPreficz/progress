import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { sessions } from '../../db/database';
import type { SessionExercise } from '../../domain/sessions';
import { ActionButton, ActionError, colors, ui } from '../ui';
import { useSessionAction } from './session-actions';

type NoteEntry = Pick<SessionExercise, 'id' | 'exercise' | 'note'>;
type NoteDraft = { entryId: string; text: string; submitted?: boolean };

export function useExerciseNoteEditor(sessionId: string, refresh: () => Promise<void> | undefined) {
  const [draft, setDraft] = useState<NoteDraft>();
  const save = useSessionAction();

  function toggle(entry: NoteEntry) {
    setDraft((current) => current?.entryId === entry.id ? undefined : { entryId: entry.id, text: entry.note ?? '' });
  }

  function changeText(entryId: string, text: string) {
    setDraft((current) => current?.entryId === entryId ? { ...current, text } : current);
  }

  function submit() {
    if (!draft) {
      return;
    }
    setDraft({ ...draft, submitted: true });
    void save.run(async () => {
      await sessions.saveExerciseNote(sessionId, draft.entryId, draft.text);
      await refresh();
      setDraft(undefined);
    }, 'Nie udało się zapisać notatki. Spróbuj ponownie.');
  }

  return { draft, toggle, changeText, submit, busy: save.busy, error: draft?.submitted ? save.error : '' };
}

type ExerciseNoteHeaderProps = {
  entry: NoteEntry;
  editor: ReturnType<typeof useExerciseNoteEditor>;
  busy: boolean;
  large?: boolean;
};

export function ExerciseNoteHeader({ entry, editor, busy, large }: ExerciseNoteHeaderProps) {
  const draft = editor.draft?.entryId === entry.id ? editor.draft : undefined;
  const action = draft ? 'Zamknij' : entry.note ? 'Edytuj' : 'Dodaj';
  const name = entry.exercise.name;

  return (
    <>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[large ? ui.heading : ui.label, styles.title]}>{name}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${action} notatkę do ćwiczenia ${name}`}
          accessibilityState={{ disabled: busy, expanded: Boolean(draft) }}
          disabled={busy}
          hitSlop={8}
          onPress={() => editor.toggle(entry)}
          style={({ pressed }) => [
            styles.toggle, Boolean(entry.note) && ui.secondaryButton, (pressed || busy) && ui.faded,
          ]}
        >
          <Text style={styles.icon}>{draft ? '−' : '+'}</Text>
        </Pressable>
      </View>
      {draft && (
        <View style={ui.field}>
          <TextInput
            accessibilityLabel={`Notatka do ćwiczenia ${name}`}
            autoFocus
            editable={!busy}
            multiline
            onChangeText={(text) => editor.changeText(entry.id, text)}
            placeholder="Wpisz notatkę"
            placeholderTextColor={colors.muted}
            style={[ui.input, styles.input]}
            value={draft.text}
          />
          <ActionError message={editor.error} />
          <ActionButton label="Zapisz notatkę" variant="secondary" disabled={busy} onPress={editor.submit} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1 },
  toggle: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  icon: { color: colors.accent, fontSize: 22, fontWeight: '700' },
  input: { minHeight: 72, paddingVertical: 10, fontSize: 16, textAlignVertical: 'top' },
});
