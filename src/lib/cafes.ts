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

/** "Rider confirmed · 3 wk ago", or "Not confirmed by a rider yet". */
export function confirmedLine(lastConfirmedAt: string | null | undefined, now: Date = new Date()): string {
  if (!lastConfirmedAt) return "Not confirmed by a rider yet";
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

/** The row shows only with at least this many real cafes; fewer would look thin and dishonest. */
export const MIN_HOME_CAFES = 8;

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
export function rideFrom(cafe: { lat: number; lng: number }, origin?: { lat: number; lng: number } | null): RideFrom {
  let fromName = "you";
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
): HomeCafe<P>[] {
  const byId = new Map(details.map((d) => [d.destination_id, d]));
  const picked = places.flatMap((place): HomeCafe<P>[] => {
    const d = byId.get(place.id);
    if (!d || d.status !== "open" || isStale(d.last_confirmed_at, now)) return [];
    if (!place.lngLat || realImages(place.images).length === 0) return [];
    const [lng, lat] = place.lngLat;
    return [{ place, details: d, ride: rideFrom({ lat, lng }, origin) }];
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

/** "today", "5 days ago", "3 wk ago": the short form for ticket rows. */
export function confirmedShort(lastConfirmedAt: string | null | undefined, now: Date = new Date()): string | null {
  if (!lastConfirmedAt) return null;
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
