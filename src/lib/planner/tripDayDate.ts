/**
 * A trip day's calendar date. The trip's start date wins: Plan stamps each
 * day's own date once (from the start date, or today when there is none) and
 * the stamp goes stale when the rider changes the dates. A day's own date is
 * only used when the trip has no start date.
 */
import type { DayPlan } from '@/types';

const ISO = /^(\d{4})-(\d{2})-(\d{2})/;

/** "YYYY-MM-DD" for day `i` (0-based), or null when neither the trip nor the day has a date. */
export function tripDayIso(day: Pick<DayPlan, 'date'> | null | undefined, i: number, startDate?: string | null): string | null {
  const start = ISO.exec(startDate ?? '');
  if (start) {
    const d = new Date(Date.UTC(Number(start[1]), Number(start[2]) - 1, Number(start[3]) + i));
    return d.toISOString().slice(0, 10);
  }
  const own = ISO.exec(day?.date ?? '');
  return own ? `${own[1]}-${own[2]}-${own[3]}` : null;
}

/**
 * The days with their dates set from the trip's start date. Returns the same
 * array when every date already matches (so a React state set is a no-op).
 */
export function restampDays<T extends Pick<DayPlan, 'date'>>(days: T[], startDate?: string | null): T[] {
  if (!ISO.test(startDate ?? '')) return days;
  let changed = false;
  const next = days.map((day, i) => {
    const date = tripDayIso(day, i, startDate)!;
    if (day.date === date) return day;
    changed = true;
    return { ...day, date };
  });
  return changed ? next : days;
}
