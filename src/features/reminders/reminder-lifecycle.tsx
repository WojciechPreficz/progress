import * as Notifications from 'expo-notifications';
import { useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { getReminderDestination, syncReminders } from '../../platform/reminders';

export function ReminderLifecycle() {
  const router = useRouter();
  const navigationKey = useRootNavigationState()?.key;
  const lastHandled = useRef<string | null>(null);

  useEffect(() => {
    void syncReminders();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void syncReminders();
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!navigationKey) {
      return;
    }

    function openReminder(response: Notifications.NotificationResponse) {
      const destination = getReminderDestination(response);
      const { date, request } = response.notification;
      const responseKey = `${request.identifier}:${date}`;
      if (destination && lastHandled.current !== responseKey) {
        lastHandled.current = responseKey;
        router.navigate(destination);
        Notifications.clearLastNotificationResponse();
      }
    }

    const subscription = Notifications.addNotificationResponseReceivedListener(openReminder);
    const response = Notifications.getLastNotificationResponse();
    if (response) {
      openReminder(response);
    }
    return () => subscription.remove();
  }, [navigationKey, router]);

  return null;
}
