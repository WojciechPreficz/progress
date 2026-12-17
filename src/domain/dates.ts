export function getLocalDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatLocalDate(date: string): string {
  return date.split('-').reverse().join('.');
}

export function getRecentLocalDates(date: Date, count: number): string[] {
  const day = new Date(date);
  day.setHours(12, 0, 0, 0);
  return Array.from({ length: count }, () => {
    const localDate = getLocalDate(day);
    day.setDate(day.getDate() - 1);
    return localDate;
  });
}

export function millisecondsUntilNextLocalDay(date: Date): number {
  const nextDay = new Date(date);
  nextDay.setHours(24, 0, 0, 0);
  return nextDay.getTime() - date.getTime();
}

export function getLocalWeekRange(date: Date | string): { start: string; end: string } {
  // Keep saved calendar dates stable even if the device time zone has changed.
  const localDate = typeof date === 'string' ? date : getLocalDate(date);
  const monday = new Date(`${localDate}T00:00:00Z`);
  const daysSinceMonday = (monday.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - daysSinceMonday);

  const sunday = new Date(monday);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  return { start: monday.toISOString().slice(0, 10), end: sunday.toISOString().slice(0, 10) };
}
