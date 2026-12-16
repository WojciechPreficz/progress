import { useRef, useState } from 'react';

export function useSaveAction(getErrorMessage?: (error: unknown) => string | undefined) {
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
      const message = getErrorMessage?.(problem);
      if (!message) {
        console.error(fallback, problem);
      }
      setError(message ?? fallback);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { busy, error, run };
}
