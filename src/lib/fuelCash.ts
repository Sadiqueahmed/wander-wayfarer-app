/**
 * Fuel & Cash radar (P7.4): the nearest fuel stations and ATMs to a point,
 * from rider-added help points (P7.3) and live OpenStreetMap data, with the
 * latest "had fuel" / "ATM empty" report from riders.
 */
import { haversineKm } from "@/lib/geo/corridor";
import type { HelpPoint } from "@/lib/helpPoints";
import type { OsmPlace, SupplyKind } from "@/lib/osm";
import type { RouteService } from "@/lib/route-intel/scarcity";

export type { SupplyKind };
export type SupplyStatus = "available" | "out";
export type SupplySource = "verified" | "community" | "mapbox" | "osm";

export interface SupplyReport {
  help_point_id: string | null;
  osm_ref: string | null;
  kind: string;
  status: string;
  observed_at: string;
}

export const SUPPLY_REPORT_COLUMNS = "help_point_id, osm_ref, kind, status, observed_at";

/** A report counts for this long. Fuel runs out and ATMs refill within a day. */
export const SUPPLY_REPORT_HOURS = 24;

/** Only look this far. Past it, "nothing known nearby" is the honest answer. */
export const RADAR_MAX_KM = 60;

/** An OSM point this close to a rider-added one of the same kind is the same place. */
const SAME_PLACE_KM = 0.15;

export interface RadarPoint {
  /** "hp:<uuid>", "mb:<id>" or "osm:node/123". */
  key: string;
  kind: SupplyKind;
  name: string;
  area: string | null;
  lat: number;
  lng: number;
  open24h: boolean;
  source: SupplySource;
  helpPointId: string | null;
  osmRef: string | null;
}

export interface LatestReport {
  status: SupplyStatus;
  at: string;
}

export interface RadarHit extends RadarPoint {
  km: number;
  latest: LatestReport | null;
}

const SOURCE_RANK: Record<SupplySource, number> = { verified: 0, community: 1, mapbox: 2, osm: 3 };

export const reportKey = (r: Pick<SupplyReport, "help_point_id" | "osm_ref">) =>
  r.help_point_id ? `hp:${r.help_point_id}` : `osm:${r.osm_ref}`;

/**
 * Rider-added fuel and ATMs, then Mapbox's (R1.35d, from a saved trip), then
 * OSM's, each without copies of a place a more trusted source already lists.
 */
export function mergeSupplies(helpPoints: readonly HelpPoint[], osm: readonly OsmPlace[], mapbox: readonly RouteService[] = []): RadarPoint[] {
  const riders: RadarPoint[] = helpPoints
    .filter((p): p is HelpPoint & { kind: SupplyKind } => p.kind === "fuel" || p.kind === "atm")
    .map((p) => ({
      key: `hp:${p.id}`,
      kind: p.kind,
      name: p.name,
      area: [p.area, p.state].filter(Boolean).join(", ") || null,
      lat: p.lat,
      lng: p.lng,
      open24h: p.open_24h,
      source: p.verification === "verified" ? "verified" : "community",
      helpPointId: p.id,
      osmRef: null,
    }));
  const fromMapbox: RadarPoint[] = mapbox
    .filter((m) => !riders.some((r) => r.kind === m.kind && haversineKm(r, m) < SAME_PLACE_KM))
    .map((m) => ({
      key: `mb:${m.id}`,
      kind: m.kind,
      name: m.name,
      area: m.place,
      lat: m.lat,
      lng: m.lng,
      open24h: false,
      source: "mapbox",
      helpPointId: null,
      osmRef: null,
    }));
  const known = [...riders, ...fromMapbox];
  const fromOsm: RadarPoint[] = osm
    .filter((o): o is OsmPlace & { kind: SupplyKind } => o.kind === "fuel" || o.kind === "atm")
    .filter((o) => !known.some((r) => r.kind === o.kind && haversineKm(r, o) < SAME_PLACE_KM))
    .map((o) => ({
      key: `osm:${o.ref}`,
      kind: o.kind,
      name: o.name,
      area: null,
      lat: o.lat,
      lng: o.lng,
      open24h: o.open24h,
      source: "osm",
      helpPointId: null,
      osmRef: o.ref,
    }));
  return [...known, ...fromOsm];
}

/** The newest report per place from the last 24 hours. */
export function latestReports(reports: readonly SupplyReport[], now = Date.now()): Map<string, LatestReport> {
  const cutoff = now - SUPPLY_REPORT_HOURS * 3_600_000;
  const latest = new Map<string, LatestReport>();
  for (const r of reports) {
    const at = Date.parse(r.observed_at);
    if (!(at > cutoff) || (r.status !== "available" && r.status !== "out")) continue;
    const key = reportKey(r);
    const prev = latest.get(key);
    if (!prev || Date.parse(prev.at) < at) latest.set(key, { status: r.status, at: r.observed_at });
  }
  return latest;
}

/**
 * The nearest `limit` points of one kind within RADAR_MAX_KM. Sorted by
 * distance in whole kilometres, then trust (verified, rider-added, OSM), so a
 * checked place wins over an OSM one about as close.
 */
export function nearest(
  points: readonly RadarPoint[],
  origin: { lat: number; lng: number },
  kind: SupplyKind,
  latest: Map<string, LatestReport>,
  limit = 3,
): RadarHit[] {
  return points
    .filter((p) => p.kind === kind)
    .map((p) => ({ ...p, km: haversineKm(origin, p), latest: latest.get(p.key) ?? null }))
    .filter((p) => p.km <= RADAR_MAX_KM)
    .sort(byKmThenTrust)
    .slice(0, limit);
}

/** Whole kilometres first, then trust (verified, rider-added, map data, OSM), then exact distance. */
export function byKmThenTrust(a: Pick<RadarHit, "km" | "source">, b: Pick<RadarHit, "km" | "source">): number {
  return Math.floor(a.km) - Math.floor(b.km) || SOURCE_RANK[a.source] - SOURCE_RANK[b.source] || a.km - b.km;
}

/** Labels for what riders report, by kind. */
export const STATUS_TEXT: Record<SupplyKind, Record<SupplyStatus, { button: string; said: string }>> = {
  fuel: {
    available: { button: "Had fuel", said: "Had fuel" },
    out: { button: "No fuel", said: "Out of fuel" },
  },
  atm: {
    available: { button: "Gave cash", said: "Gave cash" },
    out: { button: "No cash", said: "Out of cash or not working" },
  },
};
