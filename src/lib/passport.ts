/**
 * The Passport (P8.2): which Northeast states and places you've been to.
 *
 * Stamps are worked out on the device from your own trips:
 * - a trip you marked as done stamps every state its stops are in;
 * - a known place within PLACE_RADIUS_KM of one of those stops gets a place stamp.
 *
 * GPS check-ins don't count yet: their locations are deleted when a ride ends,
 * as the privacy page promises.
 */
import type { NeStateCode } from "@/data/neStates";
import { makeInside } from "@/lib/geo/india";
import { haversineKm } from "@/lib/geo/corridor";

type Pt = { lat: number; lng: number };
type Ring = ReadonlyArray<readonly [number, number]>;

export const NE_STATES: { code: NeStateCode; name: string; slug: string }[] = [
  { code: "AR", name: "Arunachal Pradesh", slug: "arunachal-pradesh" },
  { code: "AS", name: "Assam", slug: "assam" },
  { code: "MN", name: "Manipur", slug: "manipur" },
  { code: "ML", name: "Meghalaya", slug: "meghalaya" },
  { code: "MZ", name: "Mizoram", slug: "mizoram" },
  { code: "NL", name: "Nagaland", slug: "nagaland" },
  { code: "SK", name: "Sikkim", slug: "sikkim" },
  { code: "TR", name: "Tripura", slug: "tripura" },
];

export const PLACE_RADIUS_KM = 1;

export type StateAt = (p: Pt) => NeStateCode | null;

export function makeStateAt(borders: Record<NeStateCode, ReadonlyArray<Ring>>): StateAt {
  const tests = (Object.keys(borders) as NeStateCode[]).map((code) => [code, makeInside(borders[code])] as const);
  return (p) => {
    for (const [code, inside] of tests) if (inside(p)) return code;
    return null;
  };
}

let stateAt: Promise<StateAt> | null = null;

/** Loads the state boundaries once (a separate chunk) and returns the lookup. */
export function loadStateAt(): Promise<StateAt> {
  stateAt ??= import("@/data/neStates")
    .then((m) => makeStateAt(m.NE_STATE_BORDERS))
    .catch((e) => {
      stateAt = null;
      throw e;
    });
  return stateAt;
}

export interface PassportTrip {
  id: string;
  title: string;
  status: string | null;
  end_date: string | null;
  updated_at: string;
  trip_data: unknown;
}

export interface PassportPlace {
  id: string;
  slug: string;
  name: string;
  /** [lng, lat] */
  lngLat: [number, number] | null;
}

export interface PlaceStamp {
  slug: string;
  name: string;
  date: string;
}

export interface StateStamp {
  code: NeStateCode;
  /** YYYY-MM-DD, the earliest visit. */
  date: string;
  trips: string[];
  places: PlaceStamp[];
}

export type Stamps = Partial<Record<NeStateCode, StateStamp>>;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const day = (iso: string) => iso.slice(0, 10);

/** The usable stops saved with a trip (trip_data.waypoints). */
export function tripPoints(trip: Pick<PassportTrip, "trip_data">): Pt[] {
  const wps = (trip.trip_data as { waypoints?: unknown } | null)?.waypoints;
  if (!Array.isArray(wps)) return [];
  return wps
    .filter((w): w is Pt => isNum(w?.lat) && isNum(w?.lng) && !(w.lat === 0 && w.lng === 0))
    .map((w) => ({ lat: w.lat, lng: w.lng }));
}

interface Visit extends Pt {
  date: string;
  trip: string;
  code: NeStateCode;
}

export function computeStamps({
  trips,
  places,
  stateAt,
}: {
  trips: PassportTrip[];
  places: PassportPlace[];
  stateAt: StateAt;
}): Stamps {
  const stamps: Stamps = {};
  const visits: Visit[] = [];
  for (const t of trips) {
    if (t.status !== "completed") continue;
    const date = day(t.end_date ?? t.updated_at);
    for (const p of tripPoints(t)) {
      const code = stateAt(p);
      if (!code) continue;
      visits.push({ ...p, date, trip: t.title, code });
      const s = (stamps[code] ??= { code, date, trips: [], places: [] });
      if (date < s.date) s.date = date;
      if (!s.trips.includes(t.title)) s.trips.push(t.title);
    }
  }

  // ~1 km is about 0.009° of latitude; a cheap box check before the real distance.
  const box = PLACE_RADIUS_KM / 100;
  for (const place of places) {
    if (!place.lngLat) continue;
    const pt = { lng: place.lngLat[0], lat: place.lngLat[1] };
    let best: Visit | null = null;
    for (const v of visits) {
      if (Math.abs(v.lat - pt.lat) > box || Math.abs(v.lng - pt.lng) > box * 1.2) continue;
      if (haversineKm(v, pt) > PLACE_RADIUS_KM) continue;
      if (!best || v.date < best.date) best = v;
    }
    if (best) stamps[best.code]!.places.push({ slug: place.slug, name: place.name, date: best.date });
  }
  for (const s of Object.values(stamps)) s!.places.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));

  return stamps;
}
