import { useRouter } from 'expo-router';

import { sessions } from '../../db/database';
import { SessionValidationError } from '../../db/sessions';
import type { SessionSummary } from '../../domain/sessions';
import { ActionButton, ActionError } from '../ui';
import { useSaveAction } from '../use-save-action';

export function useSessionAction() {
  return useSaveAction((error) => error instanceof SessionValidationError ? error.message : undefined);
}

export function StartWorkout({ active, templateId }: { active: SessionSummary | null; templateId?: string }) {
  const router = useRouter();
  const action = useSessionAction();

  function open(id: string) {
    router.navigate({ pathname: '/trening/sesja/[id]', params: { id } }, { withAnchor: true });
  }

  if (active) {
    return <ActionButton label="Wznów trening" onPress={() => open(active.id)} />;
  }
  if (!templateId) {
    return null;
  }
  return (
    <>
      <ActionError message={action.error} />
      <ActionButton
        disabled={action.busy}
        label={action.busy ? 'Rozpoczynanie…' : 'Rozpocznij trening'}
        onPress={() => void action.run(async () => open(await sessions.start(templateId)), 'Nie udało się rozpocząć treningu.')}
      />
    </>
  );
}
