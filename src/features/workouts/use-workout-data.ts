import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { millisecondsUntilNextLocalDay } from '../../domain/dates';

export function useWorkoutData<T>(load: () => Promise<T>, watchLocalDay = false) {
  const [state, setState] = useState<{ data?: T; failed?: boolean }>({});
  const refreshOnRetry = useRef<(() => Promise<void>) | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    let request = 0;
    let midnightTimer: ReturnType<typeof setTimeout> | undefined;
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
            console.error('Nie udało się odczytać danych.', error);
            setState((previous) => ({ data: previous.data, failed: true }));
          }
        },
      );
    }

    function scheduleMidnightRefresh() {
      clearTimeout(midnightTimer);
      if (watchLocalDay) {
        midnightTimer = setTimeout(() => {
          void refresh();
          scheduleMidnightRefresh();
        }, millisecondsUntilNextLocalDay(new Date()));
      }
    }

    refreshOnRetry.current = refresh;
    void refresh();
    scheduleMidnightRefresh();
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        void refresh();
        scheduleMidnightRefresh();
      }
    });
    return () => {
      active = false;
      refreshOnRetry.current = null;
      clearTimeout(midnightTimer);
      subscription.remove();
    };
  }, [load, watchLocalDay]));

  return {
    ...state,
    refresh: () => refreshOnRetry.current?.(),
    retry: () => {
      setState({});
      void refreshOnRetry.current?.();
    },
  };
}
