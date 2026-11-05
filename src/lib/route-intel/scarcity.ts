/**
 * Last Fuel & Cash Scarcity Radar: fuel stations and ATMs along the route
 * (Mapbox place data) and the long stretches without them.
 *
 * Mountain roads in the Northeast can run 100+ km between pumps, and hill
 * ATMs are few and often empty, so the useful answer is "fill up / withdraw
 * here, because the next one is N km away".
 */
import type { LatLng } from "@/types";
import { withinCorridor } from "@/lib/geo/corridor";

export type ServiceKind = "fuel" | "atm";

export interface RouteService {
  id: string;
  kind: ServiceKind;
  name: string;
  lat: number;
  lng: number;
  /** Distance from the route start to the closest point on the route. */
  alongKm: number;
  /** Distance off the route. */
  offKm: number;
  /** Town or locality, when known. */
  place: string | null;
}

export interface ScarcityGap {
  kind: ServiceKind;
  fromKm: number;
  toKm: number;
  lengthKm: number;
  /** Last service before the gap; null when the gap starts at the trip start. */
  before: RouteService | null;
  /** First service after the gap; null when the gap runs to the destination. */
  after: RouteService | null;
  tone: "serious" | "warning";
}

/** Only count services this close to the road (a short detour). */
export const CORRIDOR_KM = 2;
/** Stretches at least this long without the service are flagged. */
export const GAP_WARN_KM: Record<ServiceKind, number> = { fuel: 80, atm: 80 };
/** …and at least this long are serious. */
export const GAP_SERIOUS_KM: Record<ServiceKind, number> = { fuel: 150, atm: 150 };

const SEARCH_URL = "https://api.mapbox.com/search/searchbox/v1/category";
/** Route length covered by each search box. Each search returns at most 25 places,
 *  so boxes stay well under the 80 km gap threshold even if a town fills one up. */
const CHUNK_KM = 40;
const CONCURRENCY = 6;

const KM_PER_DEG_LAT = 110.574;

function segKm(a: LatLng, b: LatLng): number {
  const kx = 111.32 * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot((b.lng - a.lng) * kx, (b.lat - a.lat) * KM_PER_DEG_LAT);
}

/** Total route length in km. */
export function lineLengthKm(line: LatLng[]): number {
  let km = 0;
  for (let i = 1; i < line.length; i++) km += segKm(line[i - 1], line[i]);
  return km;
}

export interface SearchBox {
  /** [west, south, east, north] */
  bbox: [number, number, number, number];
  center: LatLng;
}

/** Boxes covering the route in ~CHUNK_KM pieces, padded by the corridor width. */
export function routeBoxes(line: LatLng[], padKm = CORRIDOR_KM + 0.5): SearchBox[] {
  const boxes: SearchBox[] = [];
  let s = Infinity, w = Infinity, n = -Infinity, e = -Infinity;
  let acc = 0;
  const flush = () => {
    if (s === Infinity) return;
    const padLat = padKm / KM_PER_DEG_LAT;
    const padLng = padKm / (111.32 * Math.cos((((s + n) / 2) * Math.PI) / 180));
    const r = (v: number) => +v.toFixed(4);
    boxes.push({
      bbox: [r(w - padLng), r(s - padLat), r(e + padLng), r(n + padLat)],
      center: { lat: (s + n) / 2, lng: (w + e) / 2 },
    });
  };
  for (let i = 0; i < line.length; i++) {
    const p = line[i];
    s = Math.min(s, p.lat); n = Math.max(n, p.lat);
    w = Math.min(w, p.lng); e = Math.max(e, p.lng);
    if (i > 0) acc += segKm(line[i - 1], p);
    if (acc >= CHUNK_KM && i < line.length - 1) {
      flush();
      // The next box starts at this point, so boxes overlap and leave no holes.
      s = n = p.lat; w = e = p.lng;
      acc = 0;
    }
  }
  flush();
  return boxes;
}

type RawService = Omit<RouteService, "alongKm" | "offKm">;

interface CategoryFeature {
  geometry: { coordinates: [number, number] };
  properties: { mapbox_id: string; name?: string; place_formatted?: string; context?: { place?: { name?: string }; locality?: { name?: string } } };
}

export interface PlaceHit {
  id: string;
  name: string | null;
  /** Town or locality, when known. */
  place: string | null;
  lat: number;
  lng: number;
}

/** One Mapbox category search inside a route box (retried once). Shared with the scenic-stops search. */
export async function searchCategory(category: string, box: SearchBox, token: string, signal?: AbortSignal): Promise<PlaceHit[]> {
  const url = new URL(`${SEARCH_URL}/${category}`);
  url.searchParams.set("bbox", box.bbox.join(","));
  url.searchParams.set("proximity", `${box.center.lng},${box.center.lat}`);
  url.searchParams.set("limit", "25");
  url.searchParams.set("language", "en");
  url.searchParams.set("access_token", token);

  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`Place search failed (${res.status})`);
      const json = (await res.json()) as { features?: CategoryFeature[] };
      return (json.features ?? []).map((f) => ({
        id: f.properties.mapbox_id,
        name: f.properties.name?.trim() || null,
        place: f.properties.context?.place?.name ?? f.properties.context?.locality?.name ?? f.properties.place_formatted?.split(",")[0]?.trim() ?? null,
        lng: f.geometry.coordinates[0],
        lat: f.geometry.coordinates[1],
      }));
    } catch (err) {
      if (signal?.aborted) throw err;
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Place search failed");
}

/** Runs jobs with at most CONCURRENCY in flight; rejects if any job fails. */
export async function runLimited<T>(jobs: Array<() => Promise<T[]>>): Promise<T[]> {
  const found: T[] = [];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      found.push(...(await job()));
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));
  return found;
}

async function searchServices(kind: ServiceKind, box: SearchBox, token: string, signal?: AbortSignal): Promise<RawService[]> {
  const hits = await searchCategory(kind, box, token, signal);
  return hits.map((h) => ({ ...h, kind, name: h.name || (kind === "fuel" ? "Fuel station" : "ATM") }));
}

/**
 * Fuel stations and ATMs within CORRIDOR_KM of the route, in route order.
 * Throws if any part of the route couldn't be searched: a partial answer
 * would report gaps that aren't real.
 */
export async function fetchRouteServices(line: LatLng[], token: string, signal?: AbortSignal): Promise<RouteService[]> {
  const jobs = routeBoxes(line).flatMap((box) => (["fuel", "atm"] as const).map((kind) => () => searchServices(kind, box, token, signal)));
  const found = await runLimited(jobs);

  const unique = new Map<string, RawService>();
  for (const s of found) unique.set(s.id, s);
  return placeOnRoute([...unique.values()], line);
}

export function placeOnRoute(items: RawService[], line: LatLng[]): RouteService[] {
  return withinCorridor(items, (x) => ({ lat: x.lat, lng: x.lng }), line, CORRIDOR_KM).map(({ item, alongKm, distanceKm }) => ({
    ...item,
    alongKm,
    offKm: distanceKm,
  }));
}

/**
 * Stretches of at least GAP_WARN_KM without a service of `kind`, including
 * start → first and last → destination.
 */
export function findGaps(services: RouteService[], kind: ServiceKind, totalKm: number): ScarcityGap[] {
  const pts = services.filter((s) => s.kind === kind).sort((a, b) => a.alongKm - b.alongKm);
  const gaps: ScarcityGap[] = [];
  let prev: RouteService | null = null;
  let prevKm = 0;
  const check = (next: RouteService | null, nextKm: number) => {
    const len = nextKm - prevKm;
    if (len >= GAP_WARN_KM[kind]) {
      gaps.push({
        kind,
        fromKm: prevKm,
        toKm: nextKm,
        lengthKm: len,
        before: prev,
        after: next,
        tone: len >= GAP_SERIOUS_KM[kind] ? "serious" : "warning",
      });
    }
  };
  for (const p of pts) {
    check(p, p.alongKm);
    prev = p;
    prevKm = p.alongKm;
  }
  check(null, totalKm);
  return gaps;
}

export interface ScarcityResult {
  totalKm: number;
  fuelCount: number;
  atmCount: number;
  gaps: ScarcityGap[];
}

export function assessScarcity(services: RouteService[], line: LatLng[]): ScarcityResult {
  const totalKm = lineLengthKm(line);
  const gaps = [...findGaps(services, "fuel", totalKm), ...findGaps(services, "atm", totalKm)].sort(
    (a, b) => a.fromKm - b.fromKm || (a.kind === "fuel" ? -1 : 1),
  );
  return {
    totalKm,
    fuelCount: services.filter((s) => s.kind === "fuel").length,
    atmCount: services.filter((s) => s.kind === "atm").length,
    gaps,
  };
}

const km = (n: number) => `${Math.round(n).toLocaleString("en-IN")} km`;

/** Plain-language title and advice for a gap (shared by the panel and offline packs). */
export function describeGap(g: ScarcityGap): { title: string; detail: string } {
  const what = g.kind === "fuel" ? "fuel" : "ATM";
  const at = (s: RouteService) =>
    `${s.name}${s.place && !s.name.toLowerCase().includes(s.place.toLowerCase()) ? `, ${s.place}` : ""} (km ${Math.round(s.alongKm)})`;
  const title = `${km(g.lengthKm)} with no ${what} found · km ${Math.round(g.fromKm)}–${Math.round(g.toKm)}`;

  let detail: string;
  if (g.kind === "fuel") {
    if (!g.before) detail = `No fuel station listed from the start until ${g.after ? at(g.after) : "your destination"}. Start with a full tank.`;
    else if (!g.after) detail = `${at(g.before)} is the last fuel on the route, ${km(g.lengthKm)} before your destination. Fill up there, and plan fuel for the way back.`;
    else detail = `Fill up at ${at(g.before)}. The next fuel is ${at(g.after)}. Hill roads use more fuel than the distance suggests.`;
  } else {
    if (!g.before) detail = `No ATM listed from the start until ${g.after ? at(g.after) : "your destination"}. Carry cash from home.`;
    else if (!g.after) detail = `${at(g.before)} is the last ATM on the route. Withdraw enough there for the rest of the trip.`;
    else detail = `Withdraw cash at ${at(g.before)}. The next ATM is ${at(g.after)}.`;
    detail += " Homestays, permits and small pumps in the hills are often cash-only, and remote ATMs can run dry.";
  }
  return { title, detail };
}
