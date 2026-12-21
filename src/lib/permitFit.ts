/**
 * Permit trip fit (R1.36): given a permit and the trip (days, riders), the fee
 * tier, the group total and whether the permit covers the whole trip. Uses only
 * the structured facts in PERMIT_DATA; anything the portal doesn't publish
 * stays unknown rather than guessed.
 */
import type { PermitInfo } from "@/data/permits";

export interface TripDetails {
  /** Trip start, YYYY-MM-DD. */
  from?: string;
  /** Trip length in days. */
  days?: number;
  /** People who each need a permit. */
  riders?: number;
  /** The saved trip these permits are for (T0.3), so tracking ties them to it. */
  tripId?: string;
}

export interface PermitFit {
  /** Fee per person for this trip length, when known. */
  each?: number;
  /** each × riders, when known. */
  total?: number;
  /** "Up to 3 days" / "4–14 days": the tier the trip falls in. */
  tier?: string;
  /** Set when the trip runs past what the permit covers. */
  tooShort?: { maxDays: number; text: string };
}

export const MAX_TRIP_DAYS = 90;
export const MAX_RIDERS = 30;

/**
 * A saved or planned trip's details for /permits (P11.8 B5d): start date,
 * days (end − start + 1, else the planned riding days) and riders. Only what's
 * set; an impossible range (end before start) leaves days out.
 */
export function tripDetailsFor(trip: {
  startDate?: string | null;
  endDate?: string | null;
  travelers?: number | null;
  plannedDays?: number;
  /** The saved trip's id; a Draft not yet saved has none. */
  id?: string | null;
}): TripDetails {
  const ymd = (v?: string | null) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : undefined);
  const from = ymd(trip.startDate);
  const to = ymd(trip.endDate);
  let days: number | undefined;
  if (from && to) {
    const span = Math.round((Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10)) - Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10))) / 86_400_000) + 1;
    if (span >= 1) days = span;
  }
  if (days === undefined && trip.plannedDays && trip.plannedDays > 0) days = trip.plannedDays;
  const out: TripDetails = {};
  if (from) out.from = from;
  if (days !== undefined) out.days = Math.min(days, MAX_TRIP_DAYS);
  if (trip.travelers && trip.travelers > 0) out.riders = Math.min(trip.travelers, MAX_RIDERS);
  if (trip.id && UUID.test(trip.id)) out.tripId = trip.id;
  return out;
}


const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const clampInt = (v: unknown, min: number, max: number): number | undefined => {
  const n = typeof v === "number" ? v : Number.parseInt(String(v ?? ""), 10);
  if (!Number.isFinite(n) || n < min) return undefined;
  return Math.min(Math.floor(n), max);
};

/** Read trip details back from the URL (`from`, `days`, `riders`, `trip`), dropping junk. */
export function readTripDetails(params: URLSearchParams): TripDetails {
  const from = params.get("from") ?? undefined;
  const tripId = params.get("trip") ?? "";
  const out: TripDetails = {
    from: from && /^\d{4}-\d{2}-\d{2}$/.test(from) && !Number.isNaN(Date.parse(from)) ? from : undefined,
    days: clampInt(params.get("days"), 1, MAX_TRIP_DAYS),
    riders: clampInt(params.get("riders"), 1, MAX_RIDERS),
  };
  if (UUID.test(tripId)) out.tripId = tripId;
  return out;
}

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** How this trip sits against one permit. Empty when the trip details don't change anything. */
export function permitFit(info: PermitInfo, trip: TripDetails): PermitFit {
  const riders = trip.riders ?? 1;
  const { days } = trip;
  const fit: PermitFit = {};

  if (days && info.maxDays && days > info.maxDays) {
    fit.tooShort = {
      maxDays: info.maxDays,
      text: `Your trip is ${days} days; this permit covers up to ${info.maxDays}.${info.longerTrip ? ` ${info.longerTrip}` : ""}`,
    };
    return fit;
  }

  const fees = info.fees;
  if (!fees?.length) return fit;
  // Without a trip length, a single flat fee is still known; tiered fees aren't.
  const idx = days ? fees.findIndex((f) => days <= f.upToDays) : fees.length === 1 ? 0 : -1;
  if (idx < 0) return fit;

  const f = fees[idx];
  fit.each = f.inr;
  fit.total = f.inr * riders;
  if (fees.length > 1) {
    const lo = idx === 0 ? 1 : fees[idx - 1].upToDays + 1;
    fit.tier = lo === 1 ? `Up to ${f.upToDays} days` : `${lo}–${f.upToDays} days`;
  }
  return fit;
}

/** The trip's known permit total, and whether some fees are only shown when you apply. */
export function tripPermitTotal(fits: PermitFit[]): { known: number; someUnknown: boolean } {
  return {
    known: fits.reduce((sum, f) => sum + (f.total ?? 0), 0),
    someUnknown: fits.some((f) => f.total === undefined),
  };
}

/**
 * How many of the trip's permits the rider has in hand (R1.38). Only states
 * that need a permit count; "sorted" means the tracker says "Got it".
 * `tracked` is 0 when none of them are being tracked yet.
 */
export function permitProgress(
  needs: { state: string; need: "permit" | "areas" | "none" }[],
  records: { state: string; status: string }[],
): { sorted: number; total: number; tracked: number } {
  const byState = new Map(records.map((r) => [r.state, r.status]));
  const toApply = needs.filter((n) => n.need !== "none");
  return {
    total: toApply.length,
    tracked: toApply.filter((n) => byState.has(n.state)).length,
    sorted: toApply.filter((n) => byState.get(n.state) === "received").length,
  };
}

export interface NextAction {
  state: string;
  text: string;
  tone: "warn" | "info" | "done";
}

/**
 * The one thing the trip panel should nudge next (R1.39), in trip order:
 * a permit that doesn't cover the trip, then the first permit not applied for,
 * then the first one applied for but not in hand. `done` once every permit is in hand.
 */
export function nextAction(
  items: { state: string; need: "permit" | "areas" | "none"; how?: string; tooShort?: string }[],
  records: { state: string; status: string }[],
): NextAction | null {
  const toApply = items.filter((i) => i.need !== "none");
  if (!toApply.length) return null;
  const short = toApply.find((i) => i.tooShort);
  if (short) return { state: short.state, text: short.tooShort!, tone: "warn" };
  const status = new Map(records.map((r) => [r.state, r.status]));
  const notApplied = toApply.find((i) => !["applied", "received"].includes(status.get(i.state) ?? ""));
  if (notApplied) return { state: notApplied.state, text: notApplied.how ?? "Apply on the official site.", tone: "info" };
  const waiting = toApply.find((i) => status.get(i.state) === "applied");
  if (waiting) return { state: waiting.state, text: "Applied. Tap “I've got it” when the permit comes through.", tone: "info" };
  return { state: "", text: "Every permit for this trip is in hand. Ride safe.", tone: "done" };
}
