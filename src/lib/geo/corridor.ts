/**
 * Route-corridor helpers: how far a point is from a route polyline, and how far
 * along the route its closest point lies. Uses a local equirectangular
 * projection per segment, which is accurate to well under 1% at the
 * 10–25 km scales used for corridor searches.
 */
import type { LatLng } from "@/types";

const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LNG_EQ = 111.32;

export interface CorridorHit {
  /** Shortest distance from the point to the route, in km. */
  distanceKm: number;
  /** Distance from the route start to the closest point on the route, in km. */
  alongKm: number;
}

/** Projects `p` onto `line` and returns the closest distance and along-route position. */
export function projectOntoRoute(p: LatLng, line: LatLng[]): CorridorHit | null {
  if (line.length === 0) return null;
  if (line.length === 1) {
    return { distanceKm: haversineKm(p, line[0]), alongKm: 0 };
  }

  const kx = KM_PER_DEG_LNG_EQ * Math.cos((p.lat * Math.PI) / 180);
  const ky = KM_PER_DEG_LAT;

  let best: CorridorHit = { distanceKm: Infinity, alongKm: 0 };
  let cumulative = 0;

  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    // Local planar coordinates (km) relative to the point.
    const ax = (a.lng - p.lng) * kx;
    const ay = (a.lat - p.lat) * ky;
    const bx = (b.lng - p.lng) * kx;
    const by = (b.lat - p.lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const segLen2 = dx * dx + dy * dy;
    const segLen = Math.sqrt(segLen2);

    // Parameter of the closest point on segment AB to the origin (the point).
    const t = segLen2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / segLen2));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const d = Math.sqrt(cx * cx + cy * cy);

    if (d < best.distanceKm) {
      best = { distanceKm: d, alongKm: cumulative + t * segLen };
    }
    cumulative += segLen;
  }

  return best;
}

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/**
 * Items within `radiusKm` of the route, sorted by position along the route.
 * Items without coordinates are skipped.
 */
export function withinCorridor<T>(
  items: T[],
  getPoint: (item: T) => LatLng | null,
  line: LatLng[],
  radiusKm: number,
): Array<{ item: T } & CorridorHit> {
  const hits: Array<{ item: T } & CorridorHit> = [];
  for (const item of items) {
    const p = getPoint(item);
    if (!p) continue;
    const hit = projectOntoRoute(p, line);
    if (hit && hit.distanceKm <= radiusKm) hits.push({ item, ...hit });
  }
  return hits.sort((x, y) => x.alongKm - y.alongKm);
}
