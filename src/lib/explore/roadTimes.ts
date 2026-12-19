/**
 * Real road ride times for Explore (Explore step 1). A straight line × 1.35
 * at 30 km/h is fine for cafes near a town, but badly wrong across the hills
 * (from Guwahati it put Tawang at 7 h and Kaziranga at 7½ h; by road they're
 * ~14 h and ~5 h). So:
 * - From a hub town: Mapbox driving times, worked out once by
 *   scripts/explore-hub-times.mjs into src/data/hubRoadTimes.json. No request.
 * - From the rider: Mapbox's Matrix API, a few requests, kept on the phone
 *   for a week per ~5 km spot (works with no signal once seen).
 * - While that loads, or offline: the nearest town's road time plus the
 *   short hop to it.
 * - A place Mapbox can't reach by road, or added since the file was made:
 *   the straight-line estimate.
 */
import { MAPBOX_TOKEN, isMapboxConfigured } from "@/config/mapbox";
import { CAFE_HUBS, rideFrom, type RideFrom } from "@/lib/cafes";
import { haversineKm } from "@/lib/geo/corridor";
import hubTimes from "@/data/hubRoadTimes.json";
import type { RideOrigin } from "./ride";

type KmMinutes = [number, number];
type TimeTable = Record<string, KmMinutes>;

const HUB_TIMES = (hubTimes as unknown as { hubs: Record<string, TimeTable> }).hubs;

export interface RoadPlace {
  slug: string;
  lngLat: [number, number] | null;
}

const asRide = ([km, minutes]: KmMinutes, fromName: string): RideFrom => ({ fromName, km: Math.max(5, Math.round(km / 5) * 5), minutes });

/** The table for a hub town by name, or null for "you" or an unknown name. */
export const hubTable = (name: string): TimeTable | null => HUB_TIMES[name] ?? null;

/**
 * A ride lookup for a list: road times from `table` when it has the place,
 * else the straight-line estimate. `lead` is added in front (the hop from the
 * rider to the hub whose table this is).
 */
export function rideLookup(origin: RideOrigin, table: TimeTable | null, lead: KmMinutes = [0, 0]) {
  return (p: RoadPlace): RideFrom | null => {
    if (!p.lngLat) return null;
    const t = table?.[p.slug];
    if (t) return asRide([t[0] + lead[0], t[1] + lead[1]], origin.name);
    return rideFrom({ lng: p.lngLat[0], lat: p.lngLat[1] }, origin, origin.name);
  };
}

/** For a rider away from any hub before their own times arrive: the nearest hub's table plus the hop to it. */
export function nearestHubLead(origin: { lat: number; lng: number }) {
  const hub = CAFE_HUBS.reduce((best, h) => (haversineKm(h, origin) < haversineKm(best, origin) ? h : best));
  const hop = rideFrom(hub, origin);
  return { table: hubTable(hub.name), lead: [hop.km, hop.minutes] as KmMinutes };
}

// ---- The rider's own times (Matrix API), kept on the device. ----

const STORE_KEY = "tw-explore-road-times";
const KEEP_MS = 7 * 24 * 60 * 60_000;
const KEEP_SPOTS = 3;
/** Matrix takes 25 coordinates: the rider plus 24 places. */
const CHUNK = 24;

/** ~5 km cells, so a few streets' move reuses the same answer. */
export const spotKey = (o: { lat: number; lng: number }) => `${(Math.round(o.lat * 20) / 20).toFixed(2)},${(Math.round(o.lng * 20) / 20).toFixed(2)}`;

interface Stored {
  spot: string;
  at: number;
  times: TimeTable;
  /** Every place asked about, including ones Mapbox found no road to. */
  asked: string[];
}

function readStore(): Stored[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Saved times for this spot, if fresh and they cover every place. */
export function savedTimes(origin: { lat: number; lng: number }, places: RoadPlace[], now = Date.now()): TimeTable | null {
  const hit = readStore().find((s) => s.spot === spotKey(origin) && now - s.at < KEEP_MS);
  if (!hit) return null;
  const asked = new Set(hit.asked ?? []);
  return places.every((p) => !p.lngLat || asked.has(p.slug)) ? hit.times : null;
}

function saveTimes(origin: { lat: number; lng: number }, times: TimeTable, asked: string[]) {
  const spot = spotKey(origin);
  const next = [{ spot, at: Date.now(), times, asked }, ...readStore().filter((s) => s.spot !== spot)].slice(0, KEEP_SPOTS);
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    // Storage full: the times still show this visit.
  }
}

/**
 * The rider's road times to every place, from Mapbox. Places with no road
 * (Mapbox answers null) are left out, so they fall back to the estimate.
 */
export async function fetchRoadTimes(origin: { lat: number; lng: number }, places: RoadPlace[], signal?: AbortSignal): Promise<TimeTable> {
  if (!isMapboxConfigured) throw new Error("Mapbox is not configured");
  const mapped = places.filter((p): p is RoadPlace & { lngLat: [number, number] } => Boolean(p.lngLat));
  const times: TimeTable = {};
  for (let i = 0; i < mapped.length; i += CHUNK) {
    const chunk = mapped.slice(i, i + CHUNK);
    const coords = [[origin.lng, origin.lat], ...chunk.map((p) => p.lngLat)].map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(";");
    const res = await fetch(
      `https://api.mapbox.com/directions-matrix/v1/mapbox/driving/${coords}?sources=0&annotations=duration,distance&access_token=${MAPBOX_TOKEN}`,
      { signal },
    );
    const json = await res.json();
    if (json.code !== "Ok") throw new Error(`Matrix: ${json.code ?? res.status}`);
    chunk.forEach((p, j) => {
      const sec = json.durations?.[0]?.[j + 1];
      const m = json.distances?.[0]?.[j + 1];
      // Null: no road (an island). 0: both ends snapped to one spot. Either way the estimate stands in.
      if (sec && m) times[p.slug] = [Math.round(m / 1000), Math.round(sec / 60)];
    });
  }
  saveTimes(origin, times, mapped.map((p) => p.slug));
  return times;
}
