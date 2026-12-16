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

export function getLocalWeekRange(date: Date): { start: string; end: string } {
  const monday = new Date(date);
  const daysSinceMonday = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - daysSinceMonday);

  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  return { start: getLocalDate(monday), end: getLocalDate(sunday) };
}
