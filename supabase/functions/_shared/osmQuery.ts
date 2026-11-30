/**
 * Overpass queries for Ride Mode's nearby places, shared by the website
 * (src/lib/osm.ts) and the osm-overpass edge function, so both always ask for
 * exactly the same thing. Plain TypeScript: no Deno or browser APIs.
 */

export type OsmQueryKind = "radar" | "food";

/** How far around the search point to look. Fuel can be 50+ km apart in the hills. */
export const OSM_RADIUS_KM = 40;
/** Closer than the radar: food is everywhere a road goes, and this keeps the answer small. */
export const FOOD_RADIUS_KM = 25;
/** The most places one food query returns (nearest aren't guaranteed, so the radius stays small). */
export const FOOD_MAX = 400;

/** Snap to a 0.05° grid (~5 km) so nearby riders share one cached query. */
export function snapCenter(p: { lat: number; lng: number }): { lat: number; lng: number } {
  const snap = (n: number) => Math.round(n * 20) / 20;
  return { lat: snap(p.lat), lng: snap(p.lng) };
}

/** Fuel, ATMs, hospitals/clinics and repair shops: one query for the radar and help points. */
export function overpassQuery(center: { lat: number; lng: number }, radiusKm = OSM_RADIUS_KM): string {
  const around = `(around:${Math.round(radiusKm * 1000)},${center.lat},${center.lng})`;
  return [
    "[out:json][timeout:15];",
    "(",
    `node["amenity"="fuel"]${around};`,
    `way["amenity"="fuel"]${around};`,
    `node["amenity"="atm"]${around};`,
    `node["amenity"="bank"]["atm"="yes"]${around};`,
    `node["amenity"~"^(hospital|clinic)$"]${around};`,
    `way["amenity"~"^(hospital|clinic)$"]${around};`,
    `node["shop"~"^(motorcycle_repair|car_repair|tyres)$"]${around};`,
    `way["shop"~"^(motorcycle_repair|car_repair|tyres)$"]${around};`,
    ");",
    "out center tags;",
  ].join("\n");
}

/** Dhabas, restaurants, cafés and tea stalls (R2.4). */
export function foodQuery(center: { lat: number; lng: number }, radiusKm = FOOD_RADIUS_KM): string {
  const around = `(around:${Math.round(radiusKm * 1000)},${center.lat},${center.lng})`;
  return [
    "[out:json][timeout:15];",
    "(",
    `node["amenity"~"^(restaurant|fast_food|cafe|food_court)$"]${around};`,
    `way["amenity"~"^(restaurant|fast_food|cafe|food_court)$"]${around};`,
    ");",
    `out center tags ${FOOD_MAX};`,
  ].join("\n");
}

export function queryFor(kind: OsmQueryKind, center: { lat: number; lng: number }): string {
  return kind === "food" ? foodQuery(center) : overpassQuery(center);
}

/** India's bounding box with a margin; the proxy refuses points outside it. */
export function inIndiaBox(p: { lat: number; lng: number }): boolean {
  return p.lat >= 6 && p.lat <= 37.5 && p.lng >= 68 && p.lng <= 97.5;
}
