/**
 * Ride Mode (P7.5): what's ahead of a moving rider. Pure functions only, so
 * they work offline and are tested.
 *
 * "Ahead" depends on what we know:
 *  - route:   a saved trip's route line. Ahead = further along it, within a
 *             corridor either side, and the distance is measured along the road.
 *  - heading: no route (or the rider is well off it), but recent GPS fixes give
 *             a direction. Ahead = inside a cone around it, distance as the crow flies.
 *  - nearby:  not moving yet. Everything nearby counts.
 *
 * The rider's fixes stay in memory on the device; nothing here is stored or sent.
 */
import { haversineKm, projectOntoRoute } from "@/lib/geo/corridor";
import { CARRIERS, NETWORK_RADIUS_KM, NETWORK_REPORT_DAYS, SIGNALS, type Carrier, type NetworkReport, type Signal } from "@/lib/network";
import { snapCenter } from "@/lib/osm";
import type { LatLng } from "@/types";

export interface Fix {
  lat: number;
  lng: number;
  /** ms since epoch. */
  t: number;
  /** metres, from the GPS. */
  accuracy: number;
}

/** Fixes worse than this are ignored for direction. */
export const MAX_FIX_ACCURACY_M = 100;
/** Direction comes from movement over the last few minutes... */
export const HEADING_WINDOW_MS = 3 * 60_000;
/** ...and only once the rider has moved at least this far. */
export const HEADING_MIN_KM = 0.2;
/** Half-width of the "ahead" cone, in degrees. Hill roads wind. */
export const CONE_HALF_ANGLE = 50;
/** Anything this close counts, whatever its bearing: you're there. */
export const RIGHT_HERE_KM = 0.5;
/** On a route: how far either side of the line still counts as "on the way". */
export const ROUTE_CORRIDOR_KM = 3;
/** Further than this from the route, the rider has left it: use the heading. */
export const OFF_ROUTE_KM = 5;
/** On a route: a place just behind still counts (GPS and the line disagree a little). */
const BEHIND_SLACK_KM = 0.3;
/** Refresh "ahead" after this much movement (or a new OSM grid cell). */
export const REFRESH_KM = 1;
/** How far ahead to look. Past it, "nothing known" is the honest answer. */
export const AHEAD_MAX_KM = 60;

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** Initial bearing from a to b, 0–360 (0 = north). */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lng - a.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Smallest angle between two bearings, 0–180. */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Keeps the last few minutes of usable fixes, newest last. */
export function addFix(fixes: readonly Fix[], fix: Fix): Fix[] {
  if (fix.accuracy > MAX_FIX_ACCURACY_M) return [...fixes];
  return [...fixes, fix].filter((f) => fix.t - f.t <= HEADING_WINDOW_MS);
}

/**
 * Direction of travel: the bearing from the most recent fix that is at least
 * HEADING_MIN_KM back to the newest one. Null until the rider has moved.
 */
export function headingFromFixes(fixes: readonly Fix[]): number | null {
  if (fixes.length < 2) return null;
  const now = fixes[fixes.length - 1];
  for (let i = fixes.length - 2; i >= 0; i--) {
    if (haversineKm(fixes[i], now) >= HEADING_MIN_KM) return bearingDeg(fixes[i], now);
  }
  return null;
}

export type AheadMode = "route" | "heading" | "nearby";

export interface Frame {
  mode: AheadMode;
  here: LatLng;
  heading: number | null;
  /** Route mode only. */
  line: LatLng[] | null;
  alongHere: number;
}

/** Picks how to judge "ahead": the route if the rider is on it, else the heading, else nearby. */
export function makeFrame(here: LatLng, heading: number | null, line: LatLng[] | null): Frame {
  if (line && line.length >= 2) {
    const hit = projectOntoRoute(here, line);
    if (hit && hit.distanceKm <= OFF_ROUTE_KM) return { mode: "route", here, heading, line, alongHere: hit.alongKm };
  }
  return { mode: heading === null ? "nearby" : "heading", here, heading, line: null, alongHere: 0 };
}

/** How far ahead a place is, in km, or null if it isn't ahead (or is too far). */
export function aheadKm(frame: Frame, p: LatLng): number | null {
  let km: number | null;
  if (frame.mode === "route" && frame.line) {
    const hit = projectOntoRoute(p, frame.line);
    if (!hit || hit.distanceKm > ROUTE_CORRIDOR_KM) return null;
    const along = hit.alongKm - frame.alongHere;
    km = along < -BEHIND_SLACK_KM ? null : Math.max(0, along) + hit.distanceKm;
  } else {
    km = haversineKm(frame.here, p);
    if (frame.mode === "heading" && km > RIGHT_HERE_KM && angleDiff(bearingDeg(frame.here, p), frame.heading!) > CONE_HALF_ANGLE) {
      km = null;
    }
  }
  return km !== null && km <= AHEAD_MAX_KM ? km : null;
}

/** Places ahead, nearest first, with their distance. */
export function ahead<T extends LatLng>(frame: Frame, points: readonly T[]): Array<T & { km: number }> {
  const out: Array<T & { km: number }> = [];
  for (const p of points) {
    const km = aheadKm(frame, p);
    if (km !== null) out.push({ ...p, km });
  }
  return out.sort((a, b) => a.km - b.km);
}

export interface Anchor {
  here: LatLng;
  heading: number | null;
  cell: string;
}

const cellKey = (p: LatLng) => {
  const c = snapCenter(p);
  return `${c.lat},${c.lng}`;
};

export const makeAnchor = (here: LatLng, heading: number | null): Anchor => ({ here, heading, cell: cellKey(here) });

/**
 * Whether to recompute "ahead": after ~1 km, on entering a new OSM grid cell,
 * or when a direction first becomes known. Not on every fix.
 */
export function needsRefresh(anchor: Anchor | null, here: LatLng, heading: number | null): boolean {
  if (!anchor) return true;
  if (anchor.heading === null && heading !== null) return true;
  return haversineKm(anchor.here, here) >= REFRESH_KM || cellKey(here) !== anchor.cell;
}

/** "ahead on your route" / "ahead" / "nearby", for labels. */
export function aheadWord(mode: AheadMode): string {
  return mode === "route" ? "ahead on your route" : mode === "heading" ? "ahead" : "away";
}

/* ------------------------------------------------------------------ */
/*  Saving a trip for Ride Mode                                        */
/* ------------------------------------------------------------------ */

/** OSM is queried every this many km along a route (the query radius is 40 km, so cells overlap). */
export const ROUTE_SAMPLE_KM = 30;
/** Most OSM queries one save makes: ~750 km of road. Overpass is a shared free service. */
export const MAX_ROUTE_CELLS = 25;
/** Places kept for a saved trip: this close to the route. */
export const SAVE_CORRIDOR_KM = 5;

/** The snapped OSM grid points along a route, start and end included, in order, without repeats. */
export function routeCells(line: readonly LatLng[]): { cells: LatLng[]; truncated: boolean } {
  if (line.length === 0) return { cells: [], truncated: false };
  const picks: LatLng[] = [line[0]];
  let since = 0;
  for (let i = 1; i < line.length; i++) {
    since += haversineKm(line[i - 1], line[i]);
    if (since >= ROUTE_SAMPLE_KM) {
      picks.push(line[i]);
      since = 0;
    }
  }
  picks.push(line[line.length - 1]);
  const seen = new Set<string>();
  const cells: LatLng[] = [];
  for (const p of picks) {
    const c = snapCenter(p);
    const k = `${c.lat},${c.lng}`;
    if (!seen.has(k)) {
      seen.add(k);
      cells.push(c);
    }
  }
  return { cells: cells.slice(0, MAX_ROUTE_CELLS), truncated: cells.length > MAX_ROUTE_CELLS };
}

/** Keeps the places within `km` of the route. */
export function nearRoute<T extends LatLng>(points: readonly T[], line: LatLng[], km = SAVE_CORRIDOR_KM): T[] {
  if (line.length === 0) return [];
  return points.filter((p) => {
    const hit = projectOntoRoute(p, line);
    return hit !== null && hit.distanceKm <= km;
  });
}

/** A box around the route, padded, for fetching reports. */
export function routeBox(line: readonly LatLng[], padDeg = 0.05) {
  const lats = line.map((p) => p.lat);
  const lngs = line.map((p) => p.lng);
  return {
    minLat: Math.min(...lats) - padDeg,
    maxLat: Math.max(...lats) + padDeg,
    minLng: Math.min(...lngs) - padDeg,
    maxLng: Math.max(...lngs) + padDeg,
  };
}

/** Joins two lists, the first winning on the same key. */
export function unionBy<T>(a: readonly T[] | undefined, b: readonly T[] | undefined, key: (x: T) => string): T[] {
  const out = new Map<string, T>();
  for (const x of b ?? []) out.set(key(x), x);
  for (const x of a ?? []) out.set(key(x), x);
  return [...out.values()];
}

/* ------------------------------------------------------------------ */
/*  Signal ahead                                                       */
/* ------------------------------------------------------------------ */

export interface SignalSpot {
  /** Distance ahead of the nearest report in this stretch. */
  km: number;
  /** Newest report per carrier in this stretch. */
  carriers: Array<{ carrier: Carrier; label: string; signal: Signal; at: string }>;
  /** Any carrier reported no signal here. */
  dead: boolean;
}

/** Reports this close are "here", not ahead (the same radius as /road uses). */
const SIGNAL_HERE_KM = NETWORK_RADIUS_KM;
/** Reports within this span of each other are one stretch of road. */
const SIGNAL_SPOT_KM = 3;

/** The next few stretches ahead where riders reported signal, nearest first. */
export function signalAhead(frame: Frame, reports: readonly NetworkReport[], now = Date.now(), limit = 3): SignalSpot[] {
  const cutoff = now - NETWORK_REPORT_DAYS * 86_400_000;
  const known = reports.filter(
    (r) =>
      Date.parse(r.observed_at) > cutoff &&
      CARRIERS.some((c) => c.value === r.carrier) &&
      SIGNALS.some((s) => s.value === r.signal),
  );
  const list = ahead(frame, known).filter((r) => r.km > SIGNAL_HERE_KM);
  const spots: SignalSpot[] = [];
  let group: typeof list = [];
  const flush = () => {
    if (group.length === 0) return;
    const newest = new Map<string, (typeof list)[number]>();
    for (const r of group) {
      const prev = newest.get(r.carrier);
      if (!prev || Date.parse(prev.observed_at) < Date.parse(r.observed_at)) newest.set(r.carrier, r);
    }
    const carriers = CARRIERS.filter((c) => newest.has(c.value)).map((c) => {
      const r = newest.get(c.value)!;
      return { carrier: c.value, label: c.label, signal: r.signal as Signal, at: r.observed_at };
    });
    spots.push({ km: group[0].km, carriers, dead: carriers.some((c) => c.signal === "none") });
    group = [];
  };
  for (const r of list) {
    if (group.length > 0 && r.km - group[0].km > SIGNAL_SPOT_KM) flush();
    if (spots.length >= limit) break;
    group.push(r);
  }
  if (spots.length < limit) flush();
  return spots.slice(0, limit);
}
