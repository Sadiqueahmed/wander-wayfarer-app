/**
 * Split one day of a day-by-day plan into two (Co-Pilot "split_day" action).
 * Items are divided in half; each half's summary is proportional to its share
 * of the day's distance (or item count when items carry no distances). The new
 * day and every later day move one day later.
 */
import type { DayPlan } from "@/types";

const DAY_MS = 86_400_000;

function shiftDate(date: string | undefined, days: number): string | undefined {
  if (!date) return date;
  const t = Date.parse(date);
  if (Number.isNaN(t)) return date;
  const shifted = new Date(t + days * DAY_MS);
  // Keep the original format: plain "YYYY-MM-DD" stays plain.
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? shifted.toISOString().slice(0, 10) : shifted.toISOString();
}

/**
 * @param dayNumber 1-based day to split
 * @returns the new plan, or null when the day doesn't exist or has fewer than 2 items
 */
export function splitDayPlan(days: DayPlan[], dayNumber: number): DayPlan[] | null {
  const i = dayNumber - 1;
  const day = days[i];
  if (!day || day.items.length < 2) return null;

  const cut = Math.ceil(day.items.length / 2);
  const first = day.items.slice(0, cut);
  const second = day.items.slice(cut);

  const km = (items: DayPlan["items"]) => items.reduce((s, it) => s + (it.distanceKm ?? 0), 0);
  const totalKm = km(day.items);
  const share = totalKm > 0 ? km(first) / totalKm : first.length / day.items.length;
  const part = (n: number, f: number) => Math.round(n * f * 10) / 10;

  const a: DayPlan = {
    ...day,
    items: first,
    summary: {
      distanceKm: part(day.summary.distanceKm, share),
      durationMin: Math.round(day.summary.durationMin * share),
      estimatedCost: Math.round(day.summary.estimatedCost * share),
    },
  };
  const b: DayPlan = {
    ...day,
    id: `${day.id}-split-${Date.now().toString(36)}`,
    date: shiftDate(day.date, 1),
    items: second,
    summary: {
      distanceKm: part(day.summary.distanceKm, 1 - share),
      durationMin: day.summary.durationMin - a.summary.durationMin,
      estimatedCost: day.summary.estimatedCost - a.summary.estimatedCost,
    },
  };
  const later = days.slice(i + 1).map((d) => ({ ...d, date: shiftDate(d.date, 1) }));
  return [...days.slice(0, i), a, b, ...later];
}
