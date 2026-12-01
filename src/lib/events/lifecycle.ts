/**
 * Event lifecycle: upcoming → live_now → concluded, derived from an edition's
 * calendar dates in IST (events are local; "today" must be India's today).
 */
import type { EventLifecycle, NortheastEvent } from "@/types/event";

const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

/** Today's date in IST as "YYYY-MM-DD". */
export function todayIST(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Whole days from `a` to `b` (both "YYYY-MM-DD"). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

export function eventLifecycle(e: Pick<NortheastEvent, "start_date" | "end_date">, now: Date = new Date()): EventLifecycle {
  const today = todayIST(now);
  if (today < e.start_date) return "upcoming";
  if (today > e.end_date) return "concluded";
  return "live_now";
}

/** "Dec 1–10, 2026", "Nov 30 – Dec 2, 2026", "Feb 26, 2027". */
export function formatEventDates(e: Pick<NortheastEvent, "start_date" | "end_date">): string {
  const s = new Date(`${e.start_date}T00:00:00Z`);
  const t = new Date(`${e.end_date}T00:00:00Z`);
  const mon = (d: Date) => d.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
  const day = (d: Date) => d.getUTCDate();
  const year = t.getUTCFullYear();
  if (e.start_date === e.end_date) return `${mon(s)} ${day(s)}, ${year}`;
  if (s.getUTCMonth() === t.getUTCMonth() && s.getUTCFullYear() === t.getUTCFullYear()) {
    return `${mon(s)} ${day(s)}–${day(t)}, ${year}`;
  }
  // Across New Year both years show, or "Dec 30 – Jan 1, 2027" reads as Dec 2027.
  if (s.getUTCFullYear() !== year) return `${mon(s)} ${day(s)}, ${s.getUTCFullYear()} – ${mon(t)} ${day(t)}, ${year}`;
  return `${mon(s)} ${day(s)} – ${mon(t)} ${day(t)}, ${year}`;
}

/** Live events first, then the soonest upcoming; concluded editions are excluded. */
export function activeEvents(events: NortheastEvent[], now: Date = new Date()): NortheastEvent[] {
  return events
    .filter((e) => e.is_published && eventLifecycle(e, now) !== "concluded")
    .sort((a, b) => {
      const la = eventLifecycle(a, now) === "live_now" ? 0 : 1;
      const lb = eventLifecycle(b, now) === "live_now" ? 0 : 1;
      return la - lb || a.start_date.localeCompare(b.start_date);
    });
}

/** "Happening now", "Starts today", "Starts tomorrow", "In 12 days". */
export function festivalWhen(e: Pick<NortheastEvent, "start_date" | "end_date">, now: Date = new Date()): string {
  if (eventLifecycle(e, now) === "live_now") return "Happening now";
  const days = daysBetween(todayIST(now), e.start_date);
  if (days <= 0) return "Starts today";
  if (days === 1) return "Starts tomorrow";
  return `In ${days} days`;
}
