/**
 * Cafe stops (R1.45): a cafe is a kind of place. These pure helpers turn a
 * cafe_details row into the short lines riders read before riding out.
 * Honest rules: no ratings, menus or prices; every cafe says when a rider
 * last confirmed it's open, and one not confirmed for a year counts as stale.
 */
import type { Tables } from "@/integrations/supabase/types";
import { realImages } from "@/data/placePhotos";
import { haversineKm, withinCorridor } from "@/lib/geo/corridor";
import { isSamePlace } from "@/lib/geo/nightHalt";
import { hoursMinutes } from "@/lib/planner/ridingTime";

export type CafeDetails = Tables<"cafe_details">;
export type CafeStatus = "open" | "closed_for_now" | "closed_for_good";
export type CafeAnswer = CafeStatus;
export type CafeChange = "new_hours" | "no_bike_parking" | "road_bad";
export type BikeParking = "none" | "few" | "plenty";

export const CAFE_ANSWERS: { value: CafeAnswer; label: string; hint: string }[] = [
  { value: "open", label: "Yes, it's open", hint: "Riders will see \"Rider confirmed · today\"." },
  { value: "closed_for_now", label: "Closed for now", hint: "Hidden from Home until someone confirms it again." },
  { value: "closed_for_good", label: "Closed for good", hint: "We check it, then take it off." },
];

export const CAFE_CHANGES: { value: CafeChange; label: string }[] = [
  { value: "new_hours", label: "New hours" },
  { value: "no_bike_parking", label: "No bike parking" },
  { value: "road_bad", label: "Road is bad" },
];

/** A cafe nobody confirmed for this long drops off the Home row. */
export const CAFE_STALE_DAYS = 365;

const DAY_LABELS: Record<string, string> = {
  mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun",
};

/** "07:00:00" → "7 am", "16:30:00" → "4:30 pm". Null for anything unreadable. */
export function formatCafeTime(value: string | null | undefined): string | null {
  const m = value?.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const suffix = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return min === 0 ? `${h12} ${suffix}` : `${h12}:${String(min).padStart(2, "0")} ${suffix}`;
}

/** "7 am – 6 pm · closed Mon", "Opens 7 am", or null when nothing is known. */
export function cafeHoursLine(d: Pick<CafeDetails, "opens_at" | "closes_at" | "closed_day"> | null | undefined): string | null {
  if (!d) return null;
  const opens = formatCafeTime(d.opens_at);
  const closes = formatCafeTime(d.closes_at);
  const day = d.closed_day ? DAY_LABELS[d.closed_day] : null;
  const hours = opens && closes ? `${opens} – ${closes}` : opens ? `Opens ${opens}` : closes ? `Closes ${closes}` : null;
  const parts = [hours, day ? `closed ${day}` : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

export function bikeParkingLabel(value: string | null | undefined): string | null {
  switch (value) {
    case "plenty":
      return "Plenty of bike parking";
    case "few":
      return "Room for a few bikes";
    case "none":
      return "No bike parking";
    default:
      return null;
  }
}

const DAY_MS = 86_400_000;

/** Who last said a cafe is open: a rider ("Still open?") or our team (calls, recent posts). */
export type ConfirmedBy = "rider" | "team";

/** True when the last "open" came from our team, not a rider. A rider's answer takes over. */
export const isTeamChecked = (confirmedBy: string | null | undefined): boolean => confirmedBy === "team";

/** "Dec 2026" in IST: the month our team checked a cafe. */
export const checkedMonth = (iso: string): string =>
  new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));

/**
 * "Rider confirmed · 3 wk ago", "Checked by Ridgeloom · Dec 2026" when our
 * team checked it, or "Not confirmed by a rider yet".
 */
export function confirmedLine(
  lastConfirmedAt: string | null | undefined,
  now: Date = new Date(),
  confirmedBy?: string | null,
): string {
  if (!lastConfirmedAt) return "Not confirmed by a rider yet";
  if (isTeamChecked(confirmedBy)) return `Checked by Ridgeloom · ${checkedMonth(lastConfirmedAt)}`;
  const days = Math.floor((now.getTime() - new Date(lastConfirmedAt).getTime()) / DAY_MS);
  let when: string;
  if (days <= 0) when = "today";
  else if (days === 1) when = "yesterday";
  else if (days < 14) when = `${days} days ago`;
  else if (days < 60) when = `${Math.floor(days / 7)} wk ago`;
  else if (days < CAFE_STALE_DAYS) when = `${Math.floor(days / 30)} mo ago`;
  else when = "over a year ago";
  return `Rider confirmed · ${when}`;
}

/** Never confirmed, or not for a year: stays on Explore, drops off Home. */
export function isStale(lastConfirmedAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!lastConfirmedAt) return true;
  return now.getTime() - new Date(lastConfirmedAt).getTime() > CAFE_STALE_DAYS * DAY_MS;
}

/** The note riders see when a cafe isn't simply open. Null when it is. */
export function cafeStatusNote(status: string | null | undefined): string | null {
  if (status === "closed_for_now") return "A rider said it's closed for now. Check locally before you ride out.";
  if (status === "closed_for_good") return "This cafe has closed for good.";
  return null;
}

/* ─── Home "Cafe rides" row (R1.45c) ─── */

/** The row shows only with at least this many real cafes; fewer would look thin. 6 since 2026-12-18 (owner's call, batch 1 has 7). */
export const MIN_HOME_CAFES = 6;

/** Towns riders usually set out from. A rider without a known location gets the nearest one. */
export const CAFE_HUBS: { name: string; lat: number; lng: number }[] = [
  { name: "Guwahati", lat: 26.1445, lng: 91.7362 },
  { name: "Shillong", lat: 25.5788, lng: 91.8933 },
  { name: "Kohima", lat: 25.6751, lng: 94.1086 },
  { name: "Imphal", lat: 24.817, lng: 93.9368 },
  { name: "Aizawl", lat: 23.7271, lng: 92.7176 },
  { name: "Agartala", lat: 23.8315, lng: 91.2868 },
  { name: "Itanagar", lat: 27.0844, lng: 93.6053 },
  { name: "Gangtok", lat: 27.3389, lng: 88.6065 },
  { name: "Dibrugarh", lat: 27.4728, lng: 94.912 },
  { name: "Tezpur", lat: 26.6528, lng: 92.7926 },
];

/** Hill roads wind: road distance is about this much more than a straight line. */
export const ROAD_FACTOR = 1.35;
/** A relaxed riding average on Northeast hill roads, stops included. */
export const CAFE_RIDE_KMH = 30;

export interface RideFrom {
  /** "you" when measured from the rider's own location. */
  fromName: string;
  /** Road km, rounded to 5. */
  km: number;
  minutes: number;
}

/** Rough ride from the rider (when we already know where they are) or the nearest hub town. */
export function rideFrom(
  cafe: { lat: number; lng: number },
  origin?: { lat: number; lng: number } | null,
  originName = "you",
): RideFrom {
  let fromName = originName;
  let from = origin ?? null;
  if (!from) {
    const hub = CAFE_HUBS.reduce((best, h) => (haversineKm(h, cafe) < haversineKm(best, cafe) ? h : best));
    fromName = hub.name;
    from = hub;
  }
  const road = haversineKm(from, cafe) * ROAD_FACTOR;
  const km = Math.max(5, Math.round(road / 5) * 5);
  // Time from the shown km, so "5 km" never reads as a 5-minute ride.
  return { fromName, km, minutes: Math.round((km / CAFE_RIDE_KMH) * 60) };
}

/** "~1h 40m ride", "~25 min ride". */
export function rideTimeLabel(minutes: number): string {
  if (minutes < 60) return `~${Math.max(5, Math.round(minutes / 5) * 5)} min ride`;
  const rounded = Math.round(minutes / 5) * 5;
  const text = hoursMinutes(rounded);
  return `~${text.replace(/ 0m$/, "")} ride`;
}

/** "48 km from Shillong", "15 km from you". */
export const distanceLine = (r: RideFrom) => `${r.km} km from ${r.fromName}`;

export interface HomeCafePlace {
  id: string;
  name: string;
  images: string[] | null;
  lngLat: [number, number] | null;
}

export interface HomeCafe<P extends HomeCafePlace> {
  place: P;
  details: CafeDetails;
  ride: RideFrom;
}

/**
 * Cafes worth showing on Home: open, confirmed by a rider within a year, with
 * a real photo and a map location. With a known rider location the nearest
 * come first; otherwise the most recently confirmed.
 */
export function homeCafes<P extends HomeCafePlace>(
  places: P[],
  details: CafeDetails[],
  now: Date = new Date(),
  origin?: { lat: number; lng: number } | null,
  originName?: string,
): HomeCafe<P>[] {
  const byId = new Map(details.map((d) => [d.destination_id, d]));
  const picked = places.flatMap((place): HomeCafe<P>[] => {
    const d = byId.get(place.id);
    if (!d || d.status !== "open" || isStale(d.last_confirmed_at, now)) return [];
    if (!place.lngLat || realImages(place.images).length === 0) return [];
    const [lng, lat] = place.lngLat;
    return [{ place, details: d, ride: rideFrom({ lat, lng }, origin, originName) }];
  });
  return picked.sort((a, b) =>
    origin
      ? a.ride.minutes - b.ride.minutes
      : new Date(b.details.last_confirmed_at!).getTime() - new Date(a.details.last_confirmed_at!).getTime(),
  );
}

/** Thursday to Sunday in India it's about the weekend; other days, any day. */
export function cafeRowTitle(now: Date = new Date()): string {
  const day = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Asia/Kolkata" }).format(now);
  return ["Thu", "Fri", "Sat", "Sun"].includes(day) ? "Cafe rides this weekend" : "Worth the ride for a coffee";
}

/** The label on Home's featured cafe: about the weekend Thursday to Sunday (IST). */
export function cafePickLabel(now: Date = new Date()): string {
  return cafeRowTitle(now) === "Cafe rides this weekend" ? "This weekend's pick" : "Worth the ride";
}

/** "today", "5 days ago", "3 wk ago" (or "checked Dec 2026" for our team): the short form for ticket rows. */
export function confirmedShort(
  lastConfirmedAt: string | null | undefined,
  now: Date = new Date(),
  confirmedBy?: string | null,
): string | null {
  if (!lastConfirmedAt) return null;
  if (isTeamChecked(confirmedBy)) return `checked ${checkedMonth(lastConfirmedAt)}`;
  return confirmedLine(lastConfirmedAt, now).replace(/^Rider confirmed · /, "");
}

/** "1h 40m", "30m": a compact ride time for ticket rows, rounded to 5 minutes. */
export function rideTimeShort(minutes: number): string {
  const m = Math.max(5, Math.round(minutes / 5) * 5);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h}h ${rest}m` : `${h}h`;
}

/** "opens 7 am · bike parking": the two things a rider checks first. */
export function cafeCardLine(d: Pick<CafeDetails, "opens_at" | "bike_parking">): string {
  const opens = formatCafeTime(d.opens_at);
  const parking = d.bike_parking === "plenty" || d.bike_parking === "few" ? "bike parking" : null;
  return [opens ? `opens ${opens}` : null, parking].filter(Boolean).join(" · ");
}

/* ─── Planner hint (R1.45e) ─── */

/** A cafe this close to the route is worth a "Cafe stop" hint. */
export const CAFE_HINT_RADIUS_KM = 2;

/** There and back off the route, at hill-road pace, rounded up to 5 min (never under 5). */
export function cafeDetourMinutes(offRouteKm: number): number {
  const minutes = ((Math.max(0, offRouteKm) * 2 * ROAD_FACTOR) / CAFE_RIDE_KMH) * 60;
  return Math.max(5, Math.ceil(minutes / 5) * 5);
}

export interface RouteCafeHint<P extends HomeCafePlace> {
  place: P;
  details: CafeDetails;
  lat: number;
  lng: number;
  detourMinutes: number;
}

/**
 * The one cafe worth suggesting on this route: open, confirmed within a year,
 * within CAFE_HINT_RADIUS_KM of the line, not on the trip yet and not hidden
 * by the rider. Most recently confirmed wins; ties go to the one nearer the road.
 */
export function routeCafeHint<P extends HomeCafePlace>(
  places: P[],
  details: CafeDetails[],
  line: { lat: number; lng: number }[] | undefined,
  stops: { lat: number; lng: number }[],
  dismissed: ReadonlySet<string>,
  now: Date = new Date(),
): RouteCafeHint<P> | null {
  if (!line || line.length < 2) return null;
  const byId = new Map(details.map((d) => [d.destination_id, d]));
  const candidates = places.filter((p) => {
    const d = byId.get(p.id);
    return !!d && d.status === "open" && !isStale(d.last_confirmed_at, now) && !dismissed.has(p.id);
  });
  const hits = withinCorridor(
    candidates,
    (p) => (p.lngLat ? { lng: p.lngLat[0], lat: p.lngLat[1] } : null),
    line,
    CAFE_HINT_RADIUS_KM,
  ).filter(({ item }) => {
    const at = { lng: item.lngLat![0], lat: item.lngLat![1] };
    return !stops.some((s) => isSamePlace(s, at));
  });
  if (hits.length === 0) return null;
  const confirmedAt = (id: string) => new Date(byId.get(id)!.last_confirmed_at!).getTime();
  const best = [...hits].sort(
    (a, b) => confirmedAt(b.item.id) - confirmedAt(a.item.id) || a.distanceKm - b.distanceKm,
  )[0];
  return {
    place: best.item,
    details: byId.get(best.item.id)!,
    lng: best.item.lngLat![0],
    lat: best.item.lngLat![1],
    detourMinutes: cafeDetourMinutes(best.distanceKm),
  };
}

/* Hidden hints, kept on this device per trip. */
export const CAFE_HINT_DISMISSED_KEY = "tripweave-cafe-hint-dismissed";

/** A trip's key: its id once saved, otherwise its start and end (rounded), so a new trip starts fresh. */
export function cafeHintTripKey(tripId: string | null | undefined, stops: { lat: number; lng: number }[]): string {
  if (tripId) return tripId;
  const placed = stops.filter((s) => s.lat !== 0 || s.lng !== 0);
  if (placed.length < 2) return "draft";
  const r = (n: number) => n.toFixed(2);
  const a = placed[0];
  const b = placed[placed.length - 1];
  return `${r(a.lat)},${r(a.lng)}>${r(b.lat)},${r(b.lng)}`;
}

/** Ids of the cafes the rider hid for this trip. */
export function readCafeHintDismissed(tripKey: string): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(CAFE_HINT_DISMISSED_KEY) || "[]");
    if (!Array.isArray(v)) return new Set();
    const prefix = `${tripKey}|`;
    return new Set(
      v.filter((x): x is string => typeof x === "string" && x.startsWith(prefix)).map((x) => x.slice(prefix.length)),
    );
  } catch {
    return new Set();
  }
}

export function writeCafeHintDismissed(tripKey: string, cafeId: string): void {
  try {
    const v = JSON.parse(localStorage.getItem(CAFE_HINT_DISMISSED_KEY) || "[]");
    const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    const entry = `${tripKey}|${cafeId}`;
    if (!list.includes(entry)) list.push(entry);
    localStorage.setItem(CAFE_HINT_DISMISSED_KEY, JSON.stringify(list.slice(-200)));
  } catch {
    /* private window or blocked storage: it still hides for this visit */
  }
}

/* ─── Coffee rides page (R1.45i) ─── */

const IST_OFFSET_MS = 330 * 60_000;
const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const DAY_PLURAL: Record<string, string> = {
  mon: "Mondays", tue: "Tuesdays", wed: "Wednesdays", thu: "Thursdays", fri: "Fridays", sat: "Saturdays", sun: "Sundays",
};

/** Day of the week (0 = Sun) and minutes past midnight in India for an instant. India has no DST. */
function istClock(at: Date): { day: number; minutes: number } {
  const s = new Date(at.getTime() + IST_OFFSET_MS);
  return { day: s.getUTCDay(), minutes: s.getUTCHours() * 60 + s.getUTCMinutes() };
}

/** "07:30:00" → 450. Null when unreadable. */
function clockMinutes(value: string | null | undefined): number | null {
  const m = value?.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h > 23 || min > 59 ? null : h * 60 + min;
}

/** When the rider sets out. Morning rides leave at 7 am, the usual start for a coffee ride. */
export type LeaveChoice = "now" | "tomorrow" | "sat" | "sun";
export const LEAVE_CHOICES: LeaveChoice[] = ["now", "tomorrow", "sat", "sun"];
export const RIDE_START_MINUTES = 7 * 60;

export const isLeaveChoice = (v: string | null | undefined): v is LeaveChoice => LEAVE_CHOICES.includes(v as LeaveChoice);

/** The instant a leave choice means: now, or 7 am IST on tomorrow / the next Saturday / the next Sunday. */
export function leaveTime(choice: LeaveChoice, now: Date = new Date()): Date {
  if (choice === "now") return now;
  const { day, minutes } = istClock(now);
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  const midnight = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - IST_OFFSET_MS;
  let offset = 1;
  if (choice === "sat" || choice === "sun") {
    const target = choice === "sat" ? 6 : 0;
    offset = (target - day + 7) % 7;
    // Today, if it's that day and 7 am hasn't come yet; otherwise next week.
    if (offset === 0 && minutes >= RIDE_START_MINUTES) offset = 7;
  }
  return new Date(midnight + offset * DAY_MS + RIDE_START_MINUTES * 60_000);
}

/** "Now", "Tomorrow 7 am", "Sat 7 am", "Today 7 am". */
export function leaveLabel(choice: LeaveChoice, now: Date = new Date()): string {
  if (choice === "now") return "Now";
  const at = leaveTime(choice, now);
  const days = Math.round((istMidnight(at) - istMidnight(now)) / DAY_MS);
  const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : choice === "sat" ? "Sat" : "Sun";
  return `${day} 7 am`;
}

function istMidnight(at: Date): number {
  const s = new Date(at.getTime() + IST_OFFSET_MS);
  return Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate());
}

/** The choices worth showing: a Saturday that is also "tomorrow" is shown once. */
export function leaveOptions(now: Date = new Date()): { value: LeaveChoice; label: string }[] {
  const seen = new Set<number>();
  return LEAVE_CHOICES.flatMap((value) => {
    const t = value === "now" ? -1 : leaveTime(value, now).getTime();
    if (seen.has(t)) return [];
    seen.add(t);
    return [{ value, label: leaveLabel(value, now), t }];
  })
    .sort((a, b) => a.t - b.t)
    .map(({ value, label }) => ({ value, label }));
}

/** True when two choices mean the same moment (Saturday picked on a Friday is "Tomorrow 7 am"). */
export const sameLeave = (a: LeaveChoice, b: LeaveChoice, now: Date = new Date()) =>
  a === b || (a !== "now" && b !== "now" && leaveTime(a, now).getTime() === leaveTime(b, now).getTime());

/** "8:40 am" in India time. */
export function istTimeLabel(at: Date): string {
  const { minutes } = istClock(at);
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return formatCafeTime(`${hh}:${mm}`) ?? "";
}

export type ArrivalState = "open" | "opens_later" | "closed_day" | "closed_by_then" | "unknown";

export interface Arrival {
  arrive: Date;
  state: ArrivalState;
  /** "Open on arrival", "Opens 8 am", "Closed Sundays", "Closed by then", "Hours not known". */
  label: string;
}

/**
 * Will the cafe be open when the rider gets there? Apple and Airbnb answer
 * "open now", which is wrong for a two-hour ride: this checks the hours at the
 * arrival time (India time), from when the rider leaves plus the ride.
 */
export function openOnArrival(
  d: Pick<CafeDetails, "opens_at" | "closes_at" | "closed_day">,
  leave: Date,
  rideMinutes: number,
): Arrival {
  const arrive = new Date(leave.getTime() + Math.max(0, rideMinutes) * 60_000);
  const { day, minutes } = istClock(arrive);
  if (d.closed_day && d.closed_day === DAY_KEYS[day]) {
    return { arrive, state: "closed_day", label: `Closed ${DAY_PLURAL[d.closed_day]}` };
  }
  const opens = clockMinutes(d.opens_at);
  const closes = clockMinutes(d.closes_at);
  if (opens == null && closes == null) return { arrive, state: "unknown", label: "Hours not known" };
  if (opens != null && minutes < opens) {
    return { arrive, state: "opens_later", label: `Opens ${formatCafeTime(d.opens_at)}` };
  }
  // A closing time at or before opening (e.g. midnight) means "late"; don't call it closed.
  if (closes != null && closes > (opens ?? 0) && minutes >= closes) {
    return { arrive, state: "closed_by_then", label: "Closed by then" };
  }
  return { arrive, state: "open", label: "Open on arrival" };
}

/** Guides: ready-made collections, worked out from ride time and hours (no curation table yet). */
export type CafeGuideId = "breakfast" | "near" | "long";

export const CAFE_GUIDES: { id: CafeGuideId; title: string; blurb: string }[] = [
  { id: "breakfast", title: "Breakfast rides", blurb: "Open by 8 · under 2 hours away" },
  { id: "near", title: "Under an hour away", blurb: "A quick ride for a coffee" },
  { id: "long", title: "Worth the long ride", blurb: "2–5 hours · make a day of it" },
];

/** A guide shows only with at least this many cafes. */
export const MIN_GUIDE_CAFES = 2;

export const isCafeGuide = (v: string | null | undefined): v is CafeGuideId => CAFE_GUIDES.some((g) => g.id === v);

export function inCafeGuide(id: CafeGuideId, rideMinutes: number, d: Pick<CafeDetails, "opens_at">): boolean {
  if (id === "near") return rideMinutes <= 60;
  if (id === "long") return rideMinutes > 120 && rideMinutes <= 300;
  const opens = clockMinutes(d.opens_at);
  return rideMinutes <= 120 && opens != null && opens <= 8 * 60;
}

/** The ride a list shows by default when we don't know where the rider is: the hub with most cafes within 3 hours. */
export function busiestHub(cafes: { lat: number; lng: number }[]): (typeof CAFE_HUBS)[number] {
  let best = CAFE_HUBS[0];
  let bestCount = -1;
  for (const hub of CAFE_HUBS) {
    const count = cafes.filter((c) => rideFrom(c, hub, hub.name).minutes <= 180).length;
    if (count > bestCount) {
      best = hub;
      bestCount = count;
    }
  }
  return best;
}

export const hubSlug = (name: string) => name.toLowerCase();
export const hubBySlug = (slug: string | null | undefined) => CAFE_HUBS.find((h) => hubSlug(h.name) === slug) ?? null;

/* ─── Cafe page (R1.45j) ─── */

/**
 * Right now, for the cafe page's status chip: "Open till 6 pm", "Opens 8 am",
 * "Closed today", "Closed now · opens 8 am", or null when hours are unknown.
 */
export function openNowLabel(
  d: Pick<CafeDetails, "opens_at" | "closes_at" | "closed_day"> | null | undefined,
  now: Date = new Date(),
): { open: boolean; label: string } | null {
  if (!d) return null;
  const a = openOnArrival(d, now, 0);
  const opens = formatCafeTime(d.opens_at);
  const closes = formatCafeTime(d.closes_at);
  switch (a.state) {
    case "open":
      return { open: true, label: closes && clockMinutes(d.closes_at)! > (clockMinutes(d.opens_at) ?? 0) ? `Open till ${closes}` : "Open now" };
    case "opens_later":
      return { open: false, label: `Opens ${opens}` };
    case "closed_day":
      return { open: false, label: "Closed today" };
    case "closed_by_then":
      return { open: false, label: opens ? `Closed now · opens ${opens}` : "Closed now" };
    default:
      return null;
  }
}

/** "Tuesdays", or null. */
export const closedDayPlural = (day: string | null | undefined) => (day ? DAY_PLURAL[day] ?? null : null);

/** Cafes within this many km of another are "nearby" on its page. */
export const NEARBY_CAFE_KM = 40;

/** Other cafes near this one, nearest first, with the straight-line km rounded. */
export function nearbyCafes<P extends { id: string; lngLat: [number, number] | null }>(
  self: { id: string; lngLat: [number, number] | null },
  others: P[],
  limit = 4,
): { place: P; km: number }[] {
  if (!self.lngLat) return [];
  const [lng, lat] = self.lngLat;
  return others
    .flatMap((p) => {
      if (p.id === self.id || !p.lngLat) return [];
      const km = haversineKm({ lat, lng }, { lat: p.lngLat[1], lng: p.lngLat[0] }) * ROAD_FACTOR;
      return km <= NEARBY_CAFE_KM ? [{ place: p, km: Math.max(1, Math.round(km)) }] : [];
    })
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}
