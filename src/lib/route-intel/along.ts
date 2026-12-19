/**
 * R1.35 "Along your route": fuel, food, ATMs and help (mechanic, puncture,
 * hospital) within the route corridor, from the sources the app already uses:
 * rider-added help points, Route intel's Mapbox fuel and ATM search, and the
 * OpenStreetMap queries behind Ride Mode's radar and Dhaba finder. Pure, so
 * it's tested; the fetching lives in useAlongRoute.
 */
import { haversineKm, withinCorridor } from "@/lib/geo/corridor";
import { findGaps, lineLengthKm, CORRIDOR_KM, type RouteService } from "@/lib/route-intel/scarcity";
import { STATUS_TEXT, type LatestReport } from "@/lib/fuelCash";
import { helpKind, type HelpPoint } from "@/lib/helpPoints";
import { snapCenter, type FoodPlace, type OsmPlace } from "@/lib/osm";
import type { LatLng } from "@/types";

export type AlongKind = "fuel" | "food" | "atm" | "help";

/** Chip order and labels. */
export const ALONG_KINDS: readonly { kind: AlongKind; label: string; plural: string }[] = [
  { kind: "fuel", label: "Fuel", plural: "fuel stations" },
  { kind: "food", label: "Food", plural: "places to eat" },
  { kind: "atm", label: "ATM", plural: "ATMs" },
  { kind: "help", label: "Help", plural: "mechanics, puncture shops and hospitals" },
];

/** Where a place came from, most trusted first. */
export type AlongSource = "verified" | "community" | "mapbox" | "osm";

const SOURCE_RANK: Record<AlongSource, number> = { verified: 0, community: 1, mapbox: 2, osm: 3 };

export const SOURCE_TEXT: Record<AlongSource, string> = {
  verified: "Verified by riders",
  community: "Added by a rider, not verified yet",
  mapbox: "From map data",
  osm: "From OpenStreetMap",
};

export interface AlongPlace {
  /** "hp:<uuid>", "osm:node/1", "mb:<id>": unique in one list. */
  key: string;
  kind: AlongKind;
  name: string;
  /** "Dhaba", "Bike mechanic", "Hospital"… null when the kind says it all. */
  detail: string | null;
  lat: number;
  lng: number;
  /** Km from the route start to the closest point on the route. */
  alongKm: number;
  /** Km off the route. */
  offKm: number;
  source: AlongSource;
  helpPointId: string | null;
  osmRef: string | null;
}

type Candidate = Omit<AlongPlace, "alongKm" | "offKm">;

/** A help point's kind, as the layer groups it. */
function helpAlongKind(kind: string): AlongKind | null {
  if (kind === "fuel" || kind === "atm") return kind;
  if (kind === "mechanic" || kind === "puncture" || kind === "towing" || kind === "hospital") return "help";
  return null;
}

/** OSM places from the radar query: fuel, ATMs, hospitals and repair shops. */
function osmAlongKind(kind: OsmPlace["kind"]): AlongKind {
  return kind === "fuel" || kind === "atm" ? kind : "help";
}

/** Two places of one kind this close are the same place. */
const SAME_PLACE_KM = 0.15;

/**
 * Search points along the route, every `spacingKm` of road, start and end
 * included, snapped to the osm-overpass grid and without repeats. With a search
 * radius above spacing / 2 plus the corridor and the snap, every point of the
 * corridor is inside at least one search.
 */
export function searchCenters(line: readonly LatLng[], spacingKm: number): LatLng[] {
  if (line.length === 0) return [];
  const out: LatLng[] = [];
  const seen = new Set<string>();
  const push = (p: LatLng) => {
    const s = snapCenter(p);
    const k = `${s.lat},${s.lng}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push(s);
  };
  push(line[0]);
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    acc += haversineKm(line[i - 1], line[i]);
    if (acc >= spacingKm) {
      push(line[i]);
      acc = 0;
    }
  }
  push(line[line.length - 1]);
  return out;
}

/** OSM radar search spacing: its radius is 40 km. */
export const RADAR_SPACING_KM = 60;
/** OSM food search spacing: its radius is 25 km. */
export const FOOD_SPACING_KM = 36;

export interface AlongSources {
  helpPoints?: readonly HelpPoint[];
  /** Route intel's Mapbox fuel and ATM results. */
  mapbox?: readonly RouteService[];
  osm?: readonly OsmPlace[];
  food?: readonly FoodPlace[];
}

/**
 * Everything within CORRIDOR_KM of the route, in route order. A place found by
 * more than one source is listed once, under the most trusted one (verified,
 * rider-added, Mapbox, OSM), so a rider's check wins over map data.
 */
export function placesAlong(line: LatLng[], src: AlongSources): AlongPlace[] {
  if (line.length < 2) return [];
  const candidates: Candidate[] = [];

  for (const p of src.helpPoints ?? []) {
    const kind = helpAlongKind(p.kind);
    if (!kind) continue;
    candidates.push({
      key: `hp:${p.id}`,
      kind,
      name: p.name,
      detail: kind === "help" ? helpKind(p.kind).label : null,
      lat: p.lat,
      lng: p.lng,
      source: p.verification === "verified" ? "verified" : "community",
      helpPointId: p.id,
      osmRef: null,
    });
  }
  for (const s of src.mapbox ?? []) {
    candidates.push({ key: `mb:${s.id}`, kind: s.kind, name: s.name, detail: null, lat: s.lat, lng: s.lng, source: "mapbox", helpPointId: null, osmRef: null });
  }
  for (const o of src.osm ?? []) {
    candidates.push({ key: `osm:${o.ref}`, kind: osmAlongKind(o.kind), name: o.name, detail: o.detail, lat: o.lat, lng: o.lng, source: "osm", helpPointId: null, osmRef: o.ref });
  }
  for (const f of src.food ?? []) {
    candidates.push({ key: `osm:${f.ref}`, kind: "food", name: f.name, detail: f.detail, lat: f.lat, lng: f.lng, source: "osm", helpPointId: null, osmRef: f.ref });
  }

  // Cheap box check first: projecting thousands of town restaurants onto a long route adds up.
  const box = lineBox(line, CORRIDOR_KM + 0.5);
  const near = candidates.filter((c) => c.lat >= box.s && c.lat <= box.n && c.lng >= box.w && c.lng <= box.e);

  const hits = withinCorridor(near, (c) => c, line, CORRIDOR_KM).map(({ item, alongKm, distanceKm }) => ({ ...item, alongKm, offKm: distanceKm }));

  // Most trusted first, so it's the one kept.
  hits.sort((a, b) => SOURCE_RANK[a.source] - SOURCE_RANK[b.source]);
  const kept: AlongPlace[] = [];
  const keys = new Set<string>();
  for (const h of hits) {
    if (keys.has(h.key)) continue;
    if (kept.some((k) => k.kind === h.kind && haversineKm(k, h) < SAME_PLACE_KM)) continue;
    keys.add(h.key);
    kept.push(h);
  }
  return kept.sort((a, b) => a.alongKm - b.alongKm);
}

function lineBox(line: readonly LatLng[], padKm: number) {
  let s = Infinity, n = -Infinity, w = Infinity, e = -Infinity;
  for (const p of line) {
    s = Math.min(s, p.lat); n = Math.max(n, p.lat);
    w = Math.min(w, p.lng); e = Math.max(e, p.lng);
  }
  const padLat = padKm / 110.574;
  const padLng = padKm / (111.32 * Math.cos((((s + n) / 2) * Math.PI) / 180));
  return { s: s - padLat, n: n + padLat, w: w - padLng, e: e + padLng };
}

/** "12 fuel stations within 2 km of your route" for the layer's status line. */
export function alongSummary(places: readonly AlongPlace[], kinds: ReadonlySet<AlongKind>): string {
  const parts = ALONG_KINDS.filter((k) => kinds.has(k.kind)).map((k) => {
    const n = places.filter((p) => p.kind === k.kind).length;
    return `${n} ${n === 1 ? singular(k.kind) : k.plural}`;
  });
  if (parts.length === 0) return "";
  return `${joinList(parts)} within ${CORRIDOR_KM} km of your route`;
}

function singular(kind: AlongKind): string {
  return kind === "fuel" ? "fuel station" : kind === "food" ? "place to eat" : kind === "atm" ? "ATM" : "help point";
}

function joinList(parts: string[]): string {
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** "km 42 of 310" for a pin's popup. */
export function kmIntoRoute(p: Pick<AlongPlace, "alongKm" | "offKm">, line: LatLng[]): string {
  const total = Math.round(lineLengthKm(line));
  const off = p.offKm >= 0.3 ? ` · ${p.offKm < 1 ? `${Math.round(p.offKm * 1000 / 50) * 50} m` : `${p.offKm.toFixed(1)} km`} off the road` : "";
  return `km ${Math.round(p.alongKm)} of ${total}${off}`;
}

/**
 * The pump before each long stretch without fuel (GAP_WARN_KM or more):
 * place key → km to the next fuel (or to the destination). Fed only with
 * sources that answered in full, so a stretch nobody could check never
 * shows up as "no fuel".
 */
export function lastFuelPumps(fuel: readonly AlongPlace[], line: LatLng[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const g of fuelGaps(fuel, line)) {
    if (!g.before) continue; // Starts at the trip start: no pump to point at.
    out.set(g.before.id, Math.max(out.get(g.before.id) ?? 0, g.lengthKm));
  }
  return out;
}

function fuelGaps(fuel: readonly AlongPlace[], line: LatLng[]) {
  const asServices: RouteService[] = fuel
    .filter((p) => p.kind === "fuel")
    .map((p) => ({ id: p.key, kind: "fuel", name: p.name, lat: p.lat, lng: p.lng, alongKm: p.alongKm, offKm: p.offKm, place: null }));
  return findGaps(asServices, "fuel", lineLengthKm(line));
}

/* ------------------------------------------------------------------ */
/* Ride Mode (R1.35d): the same gaps, from a trip saved for offline.  */

/** What a saved trip holds that the gaps need (a subset of RideData). */
export interface RideFuelSources {
  osm: readonly OsmPlace[];
  helpPoints: readonly HelpPoint[];
  mapbox?: readonly RouteService[] | null;
  missedCells: number;
  truncated: boolean;
}

export interface RideFuelGap {
  fromKm: number;
  toKm: number;
  lengthKm: number;
  /** The pump before the gap; null when it starts at the trip start. */
  before: LatLng | null;
  /** The first pump after it; null when it runs to the destination. */
  next: { name: string; lat: number; lng: number } | null;
}

/**
 * The trip's stretches of GAP_WARN_KM or more without fuel, or null when the
 * saved data isn't complete: every OSM stretch answered, Mapbox answered, and
 * the whole route saved. Each source misses pumps the other lists, so a gap
 * from partial data can be false, and a false "no fuel" is worse than none.
 */
export function rideFuelPlan(pack: RideFuelSources | null | undefined, line: LatLng[] | null | undefined): RideFuelGap[] | null {
  if (!pack || !line || line.length < 2 || pack.missedCells > 0 || pack.truncated || !pack.mapbox) return null;
  const fuel = placesAlong(line, { helpPoints: pack.helpPoints, mapbox: pack.mapbox, osm: pack.osm });
  return fuelGaps(fuel, line).map((g) => ({
    fromKm: g.fromKm,
    toKm: g.toKm,
    lengthKm: g.lengthKm,
    before: g.before ? { lat: g.before.lat, lng: g.before.lng } : null,
    next: g.after ? { name: g.after.name, lat: g.after.lat, lng: g.after.lng } : null,
  }));
}

/** Ride this far past the last pump and you're in the gap. */
const PAST_PUMP_KM = 1;

export type FuelWarning =
  /** The next pump ahead is the last one for `gapKm`. */
  | { type: "last"; gapKm: number }
  /** The rider is in a gap: `remainingKm` to the next pump (`next`), or to the destination when null. */
  | { type: "gap"; remainingKm: number; next: string | null };

/**
 * The fuel warning for a rider `alongHere` km into the trip, whose nearest
 * pump ahead is `nextPump` (null when none is known within reach).
 */
export function fuelWarning(gaps: readonly RideFuelGap[] | null, alongHere: number, nextPump: LatLng | null): FuelWarning | null {
  if (!gaps) return null;
  if (nextPump) {
    const g = gaps.find((x) => x.before && haversineKm(x.before, nextPump) < SAME_PLACE_KM);
    if (g) return { type: "last", gapKm: g.lengthKm };
  }
  const inside = gaps.find((g) => alongHere > g.fromKm + (g.before ? PAST_PUMP_KM : 0) && alongHere < g.toKm);
  if (inside) return { type: "gap", remainingKm: inside.toKm - alongHere, next: inside.next?.name ?? null };
  return null;
}

/** "Had fuel · 3 h ago" / "Out of cash or not working · 20 min ago", or null without a report. */
export function reportText(kind: AlongKind, latest: LatestReport | null | undefined, now = Date.now()): { text: string; ok: boolean } | null {
  if (!latest || (kind !== "fuel" && kind !== "atm")) return null;
  const mins = Math.max(0, Math.round((now - Date.parse(latest.at)) / 60_000));
  const ago = mins < 1 ? "just now" : mins < 60 ? `${mins} min ago` : `${Math.round(mins / 60)} h ago`;
  return { text: `${STATUS_TEXT[kind][latest.status].said} · ${ago}`, ok: latest.status === "available" };
}
