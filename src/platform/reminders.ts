import {
  AndroidImportance,
  DEFAULT_ACTION_IDENTIFIER,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getNotificationChannelsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationRequest,
  type NotificationResponse,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { reminderSettings } from '../db/database';
import { getReminderSchedule, reconcileReminderSchedule, type Reminder, type ReminderKind } from '../domain/reminders';

const channels = {
  workout: { id: 'forma-rpg-workout', name: 'Trening', body: 'Czas na zaplanowany trening.' },
  habits: { id: 'forma-rpg-habits', name: 'Nawyki', body: 'Sprawdź dzisiejsze nawyki.' },
};

const reminderDataKey = 'formaRpgReminder';

function reminderKey(request: NotificationRequest) {
  const key = request.content.data?.[reminderDataKey];
  return typeof key === 'string' ? key : null;
}

export function getReminderDestination(response: NotificationResponse) {
  if (response.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER) {
    return null;
  }
  const key = reminderKey(response.notification.request);
  if (key?.startsWith('workout:')) {
    return '/trening';
  }
  return key?.startsWith('habits:') ? '/' : null;
}

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const scheduler = {
  async list() {
    const requests = await getAllScheduledNotificationsAsync();
    return requests.flatMap((request) => {
      const key = reminderKey(request);
      return key === null ? [] : [{ key, identifier: request.identifier }];
    });
  },
  cancel: cancelScheduledNotificationAsync,
  schedule(reminder: Reminder) {
    const { id: channelId, name, body } = channels[reminder.kind];
    const { hour, minute, key } = reminder;
    const time = { channelId, hour, minute };
    return scheduleNotificationAsync({
      content: { title: name, body, sound: 'default', data: { [reminderDataKey]: key } },
      trigger: reminder.kind === 'workout'
        ? { type: SchedulableTriggerInputTypes.WEEKLY, weekday: reminder.weekday, ...time }
        : { type: SchedulableTriggerInputTypes.DAILY, ...time },
    });
  },
};

async function getBlockedKinds(desired: Reminder[], mayRequestPermission: boolean) {
  const enabledKinds = new Set(desired.map(({ kind }) => kind));
  if (enabledKinds.size === 0) {
    return [];
  }

  const androidVersion = Platform.OS === 'android' ? Platform.Version : 0;
  const installed = new Map<string, AndroidImportance>();
  if (androidVersion >= 26) {
    for (const channel of await getNotificationChannelsAsync()) {
      installed.set(channel.id, channel.importance);
    }
    for (const { id, name } of Object.values(channels)) {
      if (!installed.has(id)) {
        const channel = await setNotificationChannelAsync(id, { name, importance: AndroidImportance.DEFAULT });
        if (!channel) {
          throw new Error(`Nie udało się utworzyć kanału ${name}.`);
        }
        installed.set(id, channel.importance);
      }
    }
  }

  let permission = await getPermissionsAsync();
  if (androidVersion >= 33 && !permission.granted && permission.canAskAgain && mayRequestPermission) {
    permission = await requestPermissionsAsync();
  }
  return [...enabledKinds].filter((kind) => permission.status !== 'granted'
    || installed.get(channels[kind].id) === AndroidImportance.NONE);
}

type ReminderStatus =
  | { state: 'loading' | 'error' }
  | { state: 'ready'; blocked: ReminderKind[] };

let status: ReminderStatus = { state: 'loading' };
let queue = Promise.resolve();
const listeners = new Set<() => void>();

export const reminderStatus = {
  get: () => status,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

export function syncReminders(mayRequestPermission = false) {
  queue = queue.then(async () => {
    try {
      const schedule = getReminderSchedule(await reminderSettings.get());
      const blocked = await getBlockedKinds(schedule, mayRequestPermission);
      await reconcileReminderSchedule(schedule.filter(({ kind }) => !blocked.includes(kind)), scheduler);
      status = { state: 'ready', blocked };
    } catch (error) {
      console.error('Nie udało się zsynchronizować przypomnień.', error);
      status = { state: 'error' };
    }
    listeners.forEach((listener) => listener());
  });
  return queue;
}
