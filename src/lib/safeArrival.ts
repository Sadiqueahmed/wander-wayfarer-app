/**
 * Safe arrival (R1.57c): "I've arrived safe", the ride summary, the arrival
 * nudge near the destination, and "expected by" on the watch page.
 * Pure helpers (tested); storage is the phone's own, nothing extra goes to
 * the server (only the arrival itself: a place name and a time).
 */
import { haversineKm } from "@/lib/geo/corridor";
import type { LiveStop } from "@/lib/liveRide";
import type { Fix } from "@/lib/ride";

/** This close to the destination, Ride Mode asks "Arrived safe?". */
export const ARRIVE_NEAR_KM = 1;
/** Within this, the arrival is "at Shillong"; further, it has no place name. */
export const ARRIVE_PLACE_KM = 3;
/** Past "arrive by" by more than this, it's "running late". */
export const OVERDUE_GRACE_MIN = 30;

/** Where the ride is going: its destination, else the trip's last stop. */
export function arrivalTarget(ride: { destination: LiveStop | null; stops: LiveStop[] }): LiveStop | null {
  return ride.destination ?? ride.stops[ride.stops.length - 1] ?? null;
}

export const isNear = (fix: Pick<Fix, "lat" | "lng"> | null, target: LiveStop | null, km = ARRIVE_NEAR_KM) =>
  Boolean(fix && target && haversineKm(fix, target) <= km);

/** The place to say they arrived at: the destination when they're there, else none. */
export function arrivalPlace(fix: Pick<Fix, "lat" | "lng"> | null, target: LiveStop | null): string | null {
  return target && isNear(fix, target, ARRIVE_PLACE_KM) ? target.name : null;
}

/* ─── the ride log: km ridden, check-ins sent (this phone only) ─── */

export interface RideLog {
  rideId: string;
  km: number;
  last: { lat: number; lng: number; t: number } | null;
  checkins: number;
}

/** GPS this rough doesn't count toward km ridden. */
const LOG_ACCURACY_M = 50;
/** Steps under this are GPS wobble (standing at a dhaba). */
const LOG_MIN_STEP_KM = 0.03;
/** Faster than this between two fixes is a GPS jump, not riding. */
const LOG_MAX_KMH = 160;

const LOG_KEY = "tw-ride-log";

export function addToLog(log: RideLog, fix: Fix): RideLog {
  if (fix.accuracy > LOG_ACCURACY_M) return log;
  if (!log.last) return { ...log, last: { lat: fix.lat, lng: fix.lng, t: fix.t } };
  const step = haversineKm(log.last, fix);
  if (step < LOG_MIN_STEP_KM) return log;
  const hours = Math.max(1 / 3600, (fix.t - log.last.t) / 3_600_000);
  const next = { lat: fix.lat, lng: fix.lng, t: fix.t };
  // A jump: start again from here without counting it.
  if (step / hours > LOG_MAX_KMH) return { ...log, last: next };
  return { ...log, km: log.km + step, last: next };
}

const emptyLog = (rideId: string): RideLog => ({ rideId, km: 0, last: null, checkins: 0 });

export function readLog(rideId: string, store: Pick<Storage, "getItem"> = localStorage): RideLog {
  try {
    const v = JSON.parse(store.getItem(LOG_KEY) ?? "null") as RideLog | null;
    return v && v.rideId === rideId && typeof v.km === "number" ? v : emptyLog(rideId);
  } catch {
    return emptyLog(rideId);
  }
}

export function writeLog(log: RideLog, store: Pick<Storage, "setItem"> = localStorage) {
  try {
    store.setItem(LOG_KEY, JSON.stringify(log));
  } catch {
    /* storage full or blocked: the summary just has no km */
  }
}

/* ─── the summary after a ride ─── */

export interface RideSummary {
  rideId: string;
  title: string;
  /** "I've arrived safe" (true) or just ended / left (false). */
  arrived: boolean;
  place: string | null;
  startedAt: string;
  endedAt: string;
  km: number | null;
  checkins: number;
}

const SUMMARY_KEY = "tw-ride-summary";
/** A summary still shows this long after the ride (reopening the app the same evening). */
const SUMMARY_KEEP_MS = 12 * 3_600_000;

export function readSummary(now = Date.now(), store: Pick<Storage, "getItem"> = localStorage): RideSummary | null {
  try {
    const s = JSON.parse(store.getItem(SUMMARY_KEY) ?? "null") as RideSummary | null;
    if (!s || typeof s.endedAt !== "string" || now - Date.parse(s.endedAt) > SUMMARY_KEEP_MS) return null;
    return s;
  } catch {
    return null;
  }
}

export function writeSummary(s: RideSummary | null, store: Pick<Storage, "setItem" | "removeItem"> = localStorage) {
  try {
    if (s) store.setItem(SUMMARY_KEY, JSON.stringify(s));
    else store.removeItem(SUMMARY_KEY);
  } catch {
    /* blocked storage: the summary shows until the screen closes */
  }
}

/** "5h 20m" / "40 min", as the ride bar says it (startRide's ridingForText, not imported: the watch page uses this file). */
const hoursText = (min: number) => (min < 60 ? `${Math.floor(min)} min` : `${Math.floor(min / 60)}h ${String(Math.floor(min % 60)).padStart(2, "0")}m`);

const kmText = (km: number) => `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;

/** "5h 20m riding" (as the ride bar says it), "212 km", "3 check-ins". */
export function summaryFacts(s: RideSummary): string[] {
  const min = (Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 60_000;
  return [
    Number.isFinite(min) && min >= 1 ? `${hoursText(min)} riding` : null,
    s.km !== null && s.km >= 0.5 ? kmText(s.km) : null,
    s.checkins > 0 ? `${s.checkins} check-in${s.checkins === 1 ? "" : "s"}` : null,
  ].filter((x): x is string => Boolean(x));
}

export const summaryHeadline = (s: RideSummary) =>
  s.arrived ? (s.place ? `Arrived safe at ${s.place}` : "Arrived safe") : "Ride ended";

/** For a text or the share sheet home: "Arrived safe at Shillong after 5h 20m, 212 km (Ridgeloom)". */
export function arrivedMessage(s: RideSummary): string {
  const facts = summaryFacts(s).filter((f) => !f.includes("check-in")).map((f) => f.replace(" riding", ""));
  const after = facts.length ? ` after ${facts.join(", ")}` : "";
  return `${s.place ? `Arrived safe at ${s.place}` : "I've arrived safe"}${after}. (Ridgeloom)`;
}

export const arrivedSmsHref = (s: RideSummary) => `sms:?&body=${encodeURIComponent(arrivedMessage(s))}`;

/* ─── arrive by ─── */

/** Minutes past "arrive by", once that's more than the grace; else null. */
export function overdueMin(expectedAt: string | null | undefined, now = Date.now()): number | null {
  if (!expectedAt) return null;
  const late = (now - Date.parse(expectedAt)) / 60_000;
  return Number.isFinite(late) && late > OVERDUE_GRACE_MIN ? late : null;
}

/** "6:00 pm" (today) / "Sat 6:00 pm" (another day). */
export function clockLabel(iso: string, now = new Date()): string {
  const at = new Date(iso);
  const time = at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  return at.toDateString() === now.toDateString() ? time : `${at.toLocaleDateString("en-IN", { weekday: "short" })} ${time}`;
}

export const RUNNING_LATE = "Running late, all good";
