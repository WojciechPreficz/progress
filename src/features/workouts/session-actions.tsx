import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Text } from 'react-native';

import { sessions } from '../../db/database';
import { SessionValidationError } from '../../db/sessions';
import type { SessionSummary } from '../../domain/sessions';
import { ActionButton, colors } from '../ui';

export function useSessionAction() {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(operation: () => Promise<void>, fallback: string) {
    if (pending.current) {
      return;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await operation();
    } catch (problem) {
      if (problem instanceof SessionValidationError) {
        setError(problem.message);
      } else {
        console.error(fallback, problem);
        setError(fallback);
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { busy, error, run };
}

export function SessionError({ message }: { message: string }) {
  return message ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{message}</Text> : null;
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
      <SessionError message={action.error} />
      <ActionButton
        disabled={action.busy}
        label={action.busy ? 'Rozpoczynanie…' : 'Rozpocznij trening'}
        onPress={() => void action.run(async () => open(await sessions.start(templateId)), 'Nie udało się rozpocząć treningu.')}
      />
    </>
  );
}
