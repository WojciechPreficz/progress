import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Text } from 'react-native';

import { workouts } from '../../db/database';
import { AppStatus } from '../../features/app-status';
import { ActionButton, Screen, ui } from '../../features/ui';
import { TemplateEditor } from '../../features/workouts/template-editor';
import { useWorkoutData } from '../../features/workouts/use-workout-data';

export default function TemplateEditorRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <EditorLoader key={id ?? 'new'} id={id} />;
}

function EditorLoader({ id }: { id?: string }) {
  const router = useRouter();
  const load = useCallback(async () => ({
    template: id ? await workouts.getTemplate(id) : null,
    catalog: await workouts.listExercises(),
  }), [id]);
  const { data, failed, retry } = useWorkoutData(load);

  if (!data) {
    return failed
      ? <AppStatus title="Nie udało się otworzyć edytora planu" onRetry={retry} />
      : <AppStatus title="Wczytywanie edytora planu…" />;
  }
  if (id && !data.template) {
    return (
      <Screen>
        <Text style={ui.body}>Ten plan jest niedostępny.</Text>
        <ActionButton label="Wróć do planów" onPress={() => router.dismissTo('/ustawienia')} />
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: data.template ? 'Edytuj plan' : 'Nowy plan' }} />
      <TemplateEditor
        catalog={data.catalog}
        template={data.template}
        onDone={() => router.dismissTo('/ustawienia')}
      />
    </>
  );
}
