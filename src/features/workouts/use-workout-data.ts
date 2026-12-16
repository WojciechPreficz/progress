import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

export function useWorkoutData<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; failed?: boolean }>({});
  const refreshOnRetry = useRef<(() => Promise<void>) | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    let request = 0;
    function refresh() {
      const current = ++request;
      return load().then(
        (data) => {
          if (active && current === request) {
            setState({ data });
          }
        },
        (error: unknown) => {
          if (active && current === request) {
            console.error('Nie udało się odczytać danych treningowych.', error);
            setState((previous) => ({ data: previous.data, failed: true }));
          }
        },
      );
    }

    refreshOnRetry.current = refresh;
    void refresh();
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        void refresh();
      }
    });
    return () => {
      active = false;
      refreshOnRetry.current = null;
      subscription.remove();
    };
  }, [load]));

  return {
    ...state,
    refresh: () => refreshOnRetry.current?.(),
    retry: () => {
      setState({});
      void refreshOnRetry.current?.();
    },
  };
}
