/**
 * The ride plan for a festival (Festivals F1): from a start city at a pace,
 * the day to leave, the day you reach the base town, and the festival's
 * first day. Km come from the route engine (Mapbox, cached on the phone);
 * days are km ÷ km a day, rounded up. You reach the day before the festival
 * starts, so there's a night's sleep before it.
 *
 * F3 adds the pace sheet (here or a city, km a day, rest day). Until then
 * everyone gets the default: Guwahati, 250 km a day, no rest day.
 */
import { guideForState } from "@/data/stateGuides";
import { permitsLink } from "@/data/permits";
import { daysBetween, eventLifecycle, todayIST } from "@/lib/events/lifecycle";
import type { NortheastEvent } from "@/types/event";

export interface StartCity {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface RidePace {
  from: StartCity;
  kmPerDay: number;
  restDay: boolean;
}

export const GUWAHATI: StartCity = { id: "guwahati", name: "Guwahati", lat: 26.1445, lng: 91.7362 };

export const DEFAULT_PACE: RidePace = { from: GUWAHATI, kmPerDay: 250, restDay: false };

/**
 * How many days before leaving to apply for an ILP. The portals approve
 * online, often the same day, but not always; four days leaves room for a
 * slow one and a re-upload.
 */
export const PERMIT_LEAD_DAYS = 4;

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** The festival to lead with: the soonest that hasn't started yet. */
export function nextUpFestival(events: readonly NortheastEvent[], now: Date = new Date()): NortheastEvent | null {
  return (
    [...events]
      .filter((e) => eventLifecycle(e, now) === "upcoming")
      .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.name.localeCompare(b.name))[0] ?? null
  );
}

/** Whole days from today (IST) to the festival's first day. */
export const daysUntil = (e: Pick<NortheastEvent, "start_date">, now: Date = new Date()) => daysBetween(todayIST(now), e.start_date);

export interface RidePlan {
  km: number;
  /** Riding days, plus the rest day when there is one. */
  days: number;
  /** "YYYY-MM-DD" */
  leave: string;
  reach: string;
  start: string;
  /** Leaving on time is no longer possible: leave is today and you reach after the festival has started. */
  late: boolean;
}

/**
 * The plan for `km` of riding at `pace`. When the right leave day has
 * passed, it starts today and says honestly when you'd reach.
 */
export function ridePlan(e: Pick<NortheastEvent, "start_date">, km: number, pace: RidePace = DEFAULT_PACE, now: Date = new Date()): RidePlan {
  const riding = Math.max(1, Math.ceil(km / pace.kmPerDay));
  const days = riding + (pace.restDay && riding > 1 ? 1 : 0);
  const reachOnTime = addDays(e.start_date, -1);
  const leaveOnTime = addDays(reachOnTime, -(days - 1));
  const today = todayIST(now);
  if (leaveOnTime >= today) return { km, days, leave: leaveOnTime, reach: reachOnTime, start: e.start_date, late: false };
  const reach = addDays(today, days - 1);
  return { km, days, leave: today, reach, start: e.start_date, late: reach >= e.start_date };
}

export interface PermitRow {
  /** "Arunachal ILP" */
  name: string;
  /** "YYYY-MM-DD", never before today. */
  applyBy: string;
  href: string;
}

const SHORT_STATE: Record<string, string> = { "Arunachal Pradesh": "Arunachal" };

/** The festival state's permit, if Indian riders need one to enter. */
export function permitRow(e: Pick<NortheastEvent, "state">, leave: string, now: Date = new Date()): PermitRow | null {
  const guide = guideForState(e.state);
  if (!guide || guide.permits.indians !== "ilp") return null;
  const today = todayIST(now);
  const by = addDays(leave, -PERMIT_LEAD_DAYS);
  return {
    name: `${SHORT_STATE[guide.state] ?? guide.state} ILP`,
    applyBy: by < today ? today : by,
    href: permitsLink([guide.state]),
  };
}

/** "26 Dec" */
export const shortDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/* ---- route km, kept on the phone ---------------------------------- */

export const FESTIVAL_KM_KEY = "ridgeloom-festival-km";

type SavedKm = Record<string, number>;

export const kmKey = (from: StartCity, e: Pick<NortheastEvent, "id">) => `${from.id}>${e.id}`;

export function readFestivalKm(key: string): number | null {
  try {
    const all = JSON.parse(localStorage.getItem(FESTIVAL_KM_KEY) ?? "{}") as SavedKm;
    const km = all[key];
    return typeof km === "number" && km > 0 ? km : null;
  } catch {
    return null;
  }
}

export function saveFestivalKm(key: string, km: number) {
  try {
    const all = JSON.parse(localStorage.getItem(FESTIVAL_KM_KEY) ?? "{}") as SavedKm;
    all[key] = km;
    localStorage.setItem(FESTIVAL_KM_KEY, JSON.stringify(all));
  } catch {
    /* storage full or off: the plan just asks the route engine again */
  }
}
