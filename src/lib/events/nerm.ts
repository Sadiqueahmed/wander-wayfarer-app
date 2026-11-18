/**
 * NERM season: when the year's riders' meet (northeast_events.kind =
 * "riders_meet") gets the banner on Home, Community, Ride and the calendar.
 *   countdown: from 45 days before it starts
 *   live:      while it's on
 *   recap:     up to 5 days after it ends ("Rode NERM? Share your ride")
 * Outside that window nothing shows. Dates are compared in IST.
 */
import type { NortheastEvent } from "@/types/event";
import { daysBetween, todayIST } from "@/lib/events/lifecycle";

export const NERM_LEAD_DAYS = 45;
export const NERM_RECAP_DAYS = 5;

export type NermPhase = "countdown" | "live" | "recap";

export interface NermSeason {
  event: NortheastEvent;
  phase: NermPhase;
  /** Days until it starts (countdown only; 0 = starts today... never, since today is then "live"). */
  daysToStart: number;
  /** 1-based day of the meet while live. */
  day: number;
  totalDays: number;
}

export const isRidersMeet = (e: Pick<NortheastEvent, "kind">): boolean => e.kind === "riders_meet";

/** The riders' meet in season today, if any; the soonest one when two overlap. */
export function nermSeason(events: NortheastEvent[], now: Date = new Date()): NermSeason | null {
  const today = todayIST(now);
  const candidates = events
    .filter((e) => e.is_published && isRidersMeet(e))
    .map((e) => {
      const toStart = daysBetween(today, e.start_date);
      const sinceEnd = daysBetween(e.end_date, today);
      const totalDays = daysBetween(e.start_date, e.end_date) + 1;
      if (toStart > NERM_LEAD_DAYS || sinceEnd > NERM_RECAP_DAYS) return null;
      if (toStart > 0) return { event: e, phase: "countdown" as const, daysToStart: toStart, day: 0, totalDays };
      if (sinceEnd <= 0) return { event: e, phase: "live" as const, daysToStart: 0, day: 1 - toStart, totalDays };
      return { event: e, phase: "recap" as const, daysToStart: 0, day: 0, totalDays };
    })
    .filter((s): s is NermSeason => s !== null)
    .sort((a, b) => a.event.start_date.localeCompare(b.event.start_date));
  return candidates[0] ?? null;
}

/** The meet to send /nerm to: the one in season, else the next one, else the latest. */
export function currentRidersMeet(events: NortheastEvent[], now: Date = new Date()): NortheastEvent | null {
  const meets = events.filter((e) => e.is_published && isRidersMeet(e)).sort((a, b) => a.start_date.localeCompare(b.start_date));
  if (meets.length === 0) return null;
  const season = nermSeason(meets, now);
  if (season) return season.event;
  const today = todayIST(now);
  return meets.find((e) => e.end_date >= today) ?? meets[meets.length - 1];
}

/** "Starts in 2 days", "Starts tomorrow", "Live now · Day 2 of 3", "Rode NERM? Share your ride". */
export function nermPhaseLine(s: NermSeason): string {
  if (s.phase === "live") return s.totalDays > 1 ? `Live now · Day ${s.day} of ${s.totalDays}` : "Live now";
  if (s.phase === "recap") return "Rode NERM? Share your ride";
  return s.daysToStart === 1 ? "Starts tomorrow" : `Starts in ${s.daysToStart} days`;
}

/** Time left until the meet starts (IST midnight), for the countdown tiles. Zero once it has started. */
export function countdownTo(startDate: string, now: Date = new Date()): { days: number; hours: number; minutes: number } {
  const start = Date.parse(`${startDate}T00:00:00+05:30`);
  const ms = Math.max(0, start - now.getTime());
  const minutes = Math.floor(ms / 60_000);
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
}
