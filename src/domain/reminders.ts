export const workoutDays = [
  { label: 'Poniedziałek', shortLabel: 'Pon', bit: 1, weekday: 2 },
  { label: 'Wtorek', shortLabel: 'Wt', bit: 2, weekday: 3 },
  { label: 'Środa', shortLabel: 'Śr', bit: 4, weekday: 4 },
  { label: 'Czwartek', shortLabel: 'Czw', bit: 8, weekday: 5 },
  { label: 'Piątek', shortLabel: 'Pt', bit: 16, weekday: 6 },
  { label: 'Sobota', shortLabel: 'Sob', bit: 32, weekday: 7 },
  { label: 'Niedziela', shortLabel: 'Ndz', bit: 64, weekday: 1 },
] as const;

export type ReminderSettings = {
  workoutDaysMask: number;
  workoutTime: string | null;
  habitTime: string | null;
  workoutEnabled: boolean;
  habitsEnabled: boolean;
};

export class ReminderSettingsError extends Error {}

export function validateReminderSettings(settings: ReminderSettings): void {
  const { workoutDaysMask, workoutTime, habitTime, workoutEnabled, habitsEnabled } = settings;
  if (!Number.isInteger(workoutDaysMask) || workoutDaysMask < 0 || workoutDaysMask > 127) {
    throw new ReminderSettingsError('Wybierz prawidłowe dni treningu.');
  }
  if (workoutEnabled && workoutDaysMask === 0) {
    throw new ReminderSettingsError('Wybierz co najmniej jeden dzień treningu.');
  }

  const timeFormat = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
  if ((workoutEnabled || workoutTime !== null) && !timeFormat.test(workoutTime ?? '')) {
    throw new ReminderSettingsError('Podaj godzinę treningu w formacie GG:MM.');
  }
  if ((habitsEnabled || habitTime !== null) && !timeFormat.test(habitTime ?? '')) {
    throw new ReminderSettingsError('Podaj godzinę nawyków w formacie GG:MM.');
  }
}

type ReminderTime = { hour: number; minute: number };

export type Reminder = ReminderTime & (
  | { kind: 'workout'; key: string; weekday: number }
  | { kind: 'habits'; key: string }
);

export type ReminderKind = Reminder['kind'];

function reminderTime(time: string): ReminderTime {
  const [hour, minute] = time.split(':').map(Number);
  return { hour, minute };
}

export function getReminderSchedule(settings: ReminderSettings): Reminder[] {
  validateReminderSettings(settings);
  const { workoutDaysMask, workoutTime, habitTime, workoutEnabled, habitsEnabled } = settings;
  const schedule: Reminder[] = [];

  if (workoutEnabled && workoutTime) {
    const time = reminderTime(workoutTime);
    for (const { bit, weekday } of workoutDays) {
      if (workoutDaysMask & bit) {
        schedule.push({ kind: 'workout', key: `workout:${weekday}:${workoutTime}`, weekday, ...time });
      }
    }
  }
  if (habitsEnabled && habitTime) {
    schedule.push({ kind: 'habits', key: `habits:${habitTime}`, ...reminderTime(habitTime) });
  }
  return schedule;
}

type ScheduledReminder = { key: string; identifier: string };

type ReminderScheduler = {
  list: () => Promise<ScheduledReminder[]>;
  cancel: (identifier: string) => Promise<void>;
  schedule: (reminder: Reminder) => Promise<unknown>;
};

export async function reconcileReminderSchedule(desired: Reminder[], scheduler: ReminderScheduler) {
  const missing = new Map(desired.map((reminder) => [reminder.key, reminder]));

  // Keep one current request per key. A retry reads the system again after any partial failure.
  for (const { key, identifier } of await scheduler.list()) {
    if (!missing.delete(key)) {
      await scheduler.cancel(identifier);
    }
  }
  for (const reminder of missing.values()) {
    await scheduler.schedule(reminder);
  }
}
