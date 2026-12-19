/**
 * R1.48: the road a ride's map draws. A ride's stored route is at most 400
 * points (the database's limit): enough for "ahead" and "off route", too few
 * to sit on the streets when zoomed into a town. So the phone plans the full
 * road once, through waypoints picked from the stored line where it bends,
 * checks the answer really is the same route, and keeps it on the device.
 * Only for drawing; everything else keeps using the stored line.
 */
import { haversineKm, projectOntoRoute } from "@/lib/geo/corridor";
import { simplifyLine, simplifyToMax } from "@/lib/geo/simplify";
import type { LatLng } from "@/types";

/** Mapbox Directions takes at most 25 points a request. */
export const MAX_WAYPOINTS = 25;
/** Waypoints across the whole route: two requests, one pinned point every ~15 km on a 700 km trip. */
export const ROUTE_WAYPOINTS = 49;
/** Every stored point must lie this close to the planned road. */
export const MATCH_KM = 1;
/** Detail kept in the drawn road: every bend over ~5 m. */
export const DRAW_TOLERANCE_KM = 0.005;

/** Waypoints along the stored line, where it bends, in requests of ≤ 25 that share their end points. */
export function waypointChunks(stored: readonly LatLng[], total = ROUTE_WAYPOINTS): LatLng[][] {
  if (stored.length < 2) return [];
  const pts = simplifyToMax(stored, total).map(({ lat, lng }) => ({ lat, lng }));
  const chunks: LatLng[][] = [];
  for (let i = 0; i < pts.length - 1; i += MAX_WAYPOINTS - 1) chunks.push(pts.slice(i, i + MAX_WAYPOINTS));
  return chunks;
}

/** The chunks' roads joined into one line, without repeating the shared points. */
export function joinRoads(parts: readonly LatLng[][]): LatLng[] {
  const out: LatLng[] = [];
  for (const part of parts) out.push(...(out.length > 0 ? part.slice(1) : part));
  return out;
}

/** Every sampled point of `a` lies within `km` of `b`. */
function within(a: readonly LatLng[], b: LatLng[], km: number, samples = 150): boolean {
  const step = Math.max(1, Math.floor(a.length / samples));
  for (let i = 0; i < a.length; i += step) {
    const hit = projectOntoRoute(a[i], b);
    if (!hit || hit.distanceKm > km) return false;
  }
  const last = projectOntoRoute(a[a.length - 1], b);
  return Boolean(last && last.distanceKm <= km);
}

/** Km along a line. */
function lengthKm(line: readonly LatLng[]): number {
  let km = 0;
  for (let i = 1; i < line.length; i++) km += haversineKm(line[i - 1], line[i]);
  return km;
}

/** The road may be this much longer than the stored line's straight chords (bends), plus a little. */
export const MAX_LONGER = 1.2;
export const MAX_LONGER_KM = 3;

/**
 * The planned road is the same route as the stored line. Every stored point
 * lies on the road (within MATCH_KM): a road that went another way misses
 * them. And the road isn't much longer than the stored line: a loop or a
 * detour between two stored points would be. Not "every road point near the
 * stored line": a stored line can have 8 km straight chords (owner's
 * Kaziranga ride) that a winding road bends 1.4 km away from.
 */
export function sameRoute(road: readonly LatLng[], stored: readonly LatLng[], km = MATCH_KM): boolean {
  if (road.length < 2 || stored.length < 2) return false;
  if (!within(stored, [...road], km)) return false;
  return lengthKm(road) <= lengthKm(stored) * MAX_LONGER + MAX_LONGER_KM;
}

/** The road to draw: detailed, trimmed to the bends that show on a map. */
export function drawableRoad(parts: readonly LatLng[][]): LatLng[] {
  return simplifyLine(joinRoads(parts), DRAW_TOLERANCE_KM).map(({ lat, lng }) => ({ lat, lng }));
}

/** A route's cache key: its points, rounded. */
export function routeKey(stored: readonly LatLng[]): string {
  let h = 0;
  const s = stored.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join(";");
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return `${stored.length}:${(h >>> 0).toString(36)}`;
}

/* The last few roads, kept on the device so the map still draws with no signal. */

const STORE_KEY = "tw-road-lines";
const KEEP = 3;

type Stored = Array<{ key: string; line: Array<[number, number]> }>;

function readAll(): Stored {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function readRoad(key: string): LatLng[] | null {
  const hit = readAll().find((r) => r.key === key);
  return hit ? hit.line.map(([lat, lng]) => ({ lat, lng })) : null;
}

export function saveRoad(key: string, line: readonly LatLng[]): void {
  const round = (n: number) => Math.round(n * 1e5) / 1e5;
  const entry = { key, line: line.map((p) => [round(p.lat), round(p.lng)] as [number, number]) };
  const next = [entry, ...readAll().filter((r) => r.key !== key)].slice(0, KEEP);
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    // Full or private mode: try with just this one, else draw it this time only.
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify([entry]));
    } catch {
      /* not kept */
    }
  }
}
