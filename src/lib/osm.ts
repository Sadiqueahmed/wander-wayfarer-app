/**
 * Fuel stations and ATMs from OpenStreetMap (P7.4), fetched live from the
 * public Overpass API and never stored: the app only keeps a point's ref
 * (e.g. "node/123") when a rider reports on it. Shown with credit to
 * OpenStreetMap contributors and labelled unverified.
 *
 * Overpass is a shared free service (fair use: well under 10,000 requests a
 * day), so queries are snapped to a ~5 km grid and cached for hours.
 */

export type SupplyKind = "fuel" | "atm";

export interface OsmSupply {
  /** "node/123" or "way/456". */
  ref: string;
  kind: SupplyKind;
  name: string;
  lat: number;
  lng: number;
  open24h: boolean;
}

/**
 * The main public instance, then a listed public mirror (both answer CORS,
 * checked 2026-11-09). Only the snapped ~5 km grid point is sent, never the
 * rider's exact position.
 */
export const OSM_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";

/** How far around the search point to look. Fuel can be 50+ km apart in the hills. */
export const OSM_RADIUS_KM = 40;

/** Snap to a 0.05° grid (~5 km) so nearby riders share one cached query. */
export function snapCenter(p: { lat: number; lng: number }): { lat: number; lng: number } {
  const snap = (n: number) => Math.round(n * 20) / 20;
  return { lat: snap(p.lat), lng: snap(p.lng) };
}

export function overpassQuery(center: { lat: number; lng: number }, radiusKm = OSM_RADIUS_KM): string {
  const around = `(around:${Math.round(radiusKm * 1000)},${center.lat},${center.lng})`;
  return [
    "[out:json][timeout:25];",
    "(",
    `node["amenity"="fuel"]${around};`,
    `way["amenity"="fuel"]${around};`,
    `node["amenity"="atm"]${around};`,
    `node["amenity"="bank"]["atm"="yes"]${around};`,
    ");",
    "out center tags;",
  ].join("\n");
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const clean = (s: string | undefined) => s?.replace(/\s+/g, " ").trim() || undefined;

function supplyName(kind: SupplyKind, tags: Record<string, string>): string {
  const name = clean(tags.name);
  const brand = clean(tags.brand) ?? clean(tags.operator);
  if (kind === "fuel") return name ?? brand ?? "Fuel station";
  if (tags.amenity === "bank") return `${name ?? brand ?? "Bank"} ATM`;
  if (name) return name;
  return brand ? `${brand} ATM` : "ATM";
}

/** Overpass JSON to our points. Skips anything without a position or of another kind. */
export function parseOverpass(json: unknown): OsmSupply[] {
  const elements = (json as { elements?: OverpassElement[] } | null)?.elements;
  if (!Array.isArray(elements)) return [];
  const out: OsmSupply[] = [];
  const seen = new Set<string>();
  for (const el of elements) {
    if ((el.type !== "node" && el.type !== "way") || typeof el.id !== "number") continue;
    const tags = el.tags ?? {};
    const kind: SupplyKind | null =
      tags.amenity === "fuel" ? "fuel" : tags.amenity === "atm" || (tags.amenity === "bank" && tags.atm === "yes") ? "atm" : null;
    if (!kind) continue;
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    const ref = `${el.type}/${el.id}`;
    if (seen.has(ref)) continue;
    seen.add(ref);
    out.push({ ref, kind, name: supplyName(kind, tags), lat, lng, open24h: tags.opening_hours === "24/7" });
  }
  return out;
}

/** Live OSM fuel and ATMs around a point. Tries the next endpoint if one fails. */
export async function fetchOsmSupplies(center: { lat: number; lng: number }, signal?: AbortSignal): Promise<OsmSupply[]> {
  const body = new URLSearchParams({ data: overpassQuery(center) });
  let lastError: unknown = null;
  for (const url of OSM_ENDPOINTS) {
    try {
      const res = await fetch(url, { method: "POST", body, signal });
      if (!res.ok) throw new Error(`Overpass ${res.status}`);
      return parseOverpass(await res.json());
    } catch (e) {
      if (signal?.aborted) throw e;
      lastError = e;
    }
  }
  throw lastError ?? new Error("Overpass unavailable");
}
