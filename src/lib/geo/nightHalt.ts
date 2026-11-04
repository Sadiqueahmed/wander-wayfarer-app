/**
 * Inserts a night-halt waypoint at the right position in the trip: between the
 * stops it falls between along the calculated route, not just before the end.
 */
import type { LatLng, Waypoint } from "@/types";
import { projectOntoRoute } from "@/lib/geo/corridor";

/** Waypoint ids with this prefix are overnight stops added by TripWeave. */
export const NIGHT_HALT_PREFIX = "halt-";

export const isNightHalt = (w: { id: string }) => w.id.startsWith(NIGHT_HALT_PREFIX);

/** Same place if within ~100 m. */
const SAME_PLACE_KM = 0.1;

export function isSamePlace(a: LatLng, b: LatLng): boolean {
  const p = projectOntoRoute(a, [b]);
  return !!p && p.distanceKm <= SAME_PLACE_KM;
}

/**
 * Returns a new waypoint list with `halt` inserted in route order.
 * Returns `waypoints` unchanged if a stop already exists at that place.
 */
export function insertNightHalt(waypoints: Waypoint[], halt: Waypoint, routeLine: LatLng[] | undefined): Waypoint[] {
  if (waypoints.some((w) => isSamePlace(w, halt))) return waypoints;

  const endIdx = waypoints.findIndex((w) => w.type === "end");
  const fallbackIdx = endIdx === -1 ? waypoints.length : endIdx;
  const insertAt = (i: number) => [...waypoints.slice(0, i), halt, ...waypoints.slice(i)];

  if (!routeLine || routeLine.length < 2) return insertAt(fallbackIdx);

  const haltAlong = projectOntoRoute(halt, routeLine)?.alongKm ?? Infinity;

  // Insert before the first intermediate stop that lies further along the route.
  for (let i = 0; i < waypoints.length; i++) {
    const w = waypoints[i];
    if (w.type !== "waypoint" || (w.lat === 0 && w.lng === 0)) continue;
    const along = projectOntoRoute(w, routeLine)?.alongKm ?? -Infinity;
    if (along > haltAlong) return insertAt(i);
  }
  return insertAt(fallbackIdx);
}
