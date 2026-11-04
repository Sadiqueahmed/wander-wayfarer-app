/**
 * Multi-route comparison: per-option metrics and relative "why take this" /
 * "why avoid" reasons. Reasons only appear when the difference is meaningful.
 */
import type { RouteData } from "@/types";
import { NORTHEAST_GAZETTEER } from "@/lib/mapbox/northeast-gazetteer";
import { haversineKm, withinCorridor } from "@/lib/geo/corridor";
import type { ProfilePoint } from "./elevation";
import { maxSustainedGrade, SNOW_ELEV_M, STEEP_GRADE } from "./vehicle";

const ON_ROUTE_KM = 3;
const MIN_TIME_MIN = 15;
const MIN_DIST_KM = 10;
const MIN_PEAK_M = 300;
const MIN_CLIMB_M = 500;
/** Peaks closer than this are the same summit (e.g. both routes cross Sela). */
const SAME_SUMMIT_KM = 10;
const WINTER_MONTHS = new Set([11, 12, 1, 2, 3]);

export interface RouteMetrics {
  distanceKm: number;
  /** Hill-adjusted driving time, minutes. */
  durationMin: number;
  roads: string;
  /** Notable passes and towns the route goes through, in route order. */
  via: string[];
  peakM: number | null;
  /** Where the highest point is, to tell a shared summit from different ones. */
  peakAt: { lat: number; lng: number } | null;
  peakName: string | null;
  climbM: number | null;
  maxGrade: number | null;
}

export interface RouteVerdict {
  metrics: RouteMetrics;
  /** What sets this route apart: places only it passes, else roads only it uses. */
  distinctVia: string[];
  pros: string[];
  cons: string[];
}

/** Places (or, failing that, highways) unique to each route among the options. */
export function distinctVia(metrics: RouteMetrics[]): string[][] {
  const roadsOf = (m: RouteMetrics) => m.roads.split(",").map((r) => r.trim()).filter(Boolean);
  return metrics.map((m, i) => {
    const others = metrics.filter((_, j) => j !== i);
    const places = m.via.filter((v) => !others.some((o) => o.via.includes(v)));
    if (places.length > 0) return places;
    return roadsOf(m).filter((r) => !others.some((o) => roadsOf(o).includes(r)));
  });
}

const fmtM = (m: number) => `${Math.round(m).toLocaleString("en-IN")} m`;
const fmtDur = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m} min`;
};

export function routeMetrics(route: RouteData, durationFactor: number, profile?: ProfilePoint[]): RouteMetrics {
  const line = route.coordinates ?? [];
  const notable = NORTHEAST_GAZETTEER.filter((g) => g.type === "pass" || g.type === "town");
  const hits = line.length >= 2 ? withinCorridor(notable, (g) => ({ lat: g.lat, lng: g.lng }), line, ON_ROUTE_KM) : [];
  // Passes first (they define a mountain route), then towns; keep route order within each.
  const via = [...hits.filter((h) => h.item.type === "pass"), ...hits.filter((h) => h.item.type !== "pass")]
    .slice(0, 6)
    .sort((a, b) => a.alongKm - b.alongKm)
    .map((h) => h.item.name);

  let peakM: number | null = null;
  let peakAt: { lat: number; lng: number } | null = null;
  let peakName: string | null = null;
  let climbM: number | null = null;
  let maxGrade: number | null = null;
  if (profile && profile.length >= 2) {
    const peak = profile.reduce((a, b) => (b.elevM > a.elevM ? b : a));
    peakM = peak.elevM;
    peakAt = { lat: peak.lat, lng: peak.lng };
    const passNear = hits.find((h) => h.item.type === "pass" && Math.abs(h.alongKm - peak.alongKm) < 15);
    peakName = passNear?.item.name ?? null;
    climbM = 0;
    for (let i = 1; i < profile.length; i++) climbM += Math.max(0, profile[i].elevM - profile[i - 1].elevM);
    maxGrade = maxSustainedGrade(profile);
  }

  return {
    distanceKm: route.distance ?? 0,
    durationMin: (route.duration ?? 0) * durationFactor,
    roads: route.summary ?? "",
    via,
    peakM,
    peakAt,
    peakName,
    climbM,
    maxGrade,
  };
}

/** Margin between this value and the best (or worst) of the others. */
function margin(values: number[], i: number, dir: "min" | "max"): number {
  const others = values.filter((_, j) => j !== i);
  if (others.length === 0) return 0;
  return dir === "min" ? Math.min(...others) - values[i] : values[i] - Math.max(...others);
}

export function compareRoutes(metrics: RouteMetrics[], months: number[]): RouteVerdict[] {
  const winter = months.some((m) => WINTER_MONTHS.has(m));
  const dur = metrics.map((m) => m.durationMin);
  const dist = metrics.map((m) => m.distanceKm);
  const haveElev = metrics.every((m) => m.peakM != null && m.climbM != null && m.maxGrade != null);
  const peak = metrics.map((m) => m.peakM ?? 0);
  const climb = metrics.map((m) => m.climbM ?? 0);
  const grade = metrics.map((m) => m.maxGrade ?? 0);
  const distinct = distinctVia(metrics);

  return metrics.map((m, i) => {
    const pros: string[] = [];
    const cons: string[] = [];
    if (metrics.length < 2) return { metrics: m, distinctVia: [], pros, cons };

    const faster = margin(dur, i, "min");
    if (faster >= MIN_TIME_MIN) pros.push(`Fastest, about ${fmtDur(faster)} quicker`);
    const slower = margin(dur, i, "max");
    if (slower >= MIN_TIME_MIN) cons.push(`About ${fmtDur(slower)} slower`);

    const shorter = margin(dist, i, "min");
    if (shorter >= MIN_DIST_KM) pros.push(`Shortest, ${Math.round(shorter)} km less driving`);
    const longer = margin(dist, i, "max");
    if (longer >= MIN_DIST_KM) cons.push(`${Math.round(longer)} km longer`);

    // Only compare altitude when the highest points are different summits;
    // two routes over the same pass differ only by sampling noise.
    const sharedSummit = metrics.some(
      (o, j) => j !== i && m.peakAt && o.peakAt && haversineKm(m.peakAt, o.peakAt) < SAME_SUMMIT_KM,
    );

    if (haveElev && !sharedSummit) {
      const lower = margin(peak, i, "min");
      if (lower >= MIN_PEAK_M) {
        const others = Math.max(...peak.filter((_, j) => j !== i));
        pros.push(
          `Stays lower: tops out at ${fmtM(peak[i])} vs ${fmtM(others)}${
            others >= SNOW_ELEV_M ? ", so less snow, ice and altitude exposure" : ""
          }`,
        );
      }
      const higher = margin(peak, i, "max");
      if (higher >= MIN_PEAK_M && peak[i] >= SNOW_ELEV_M) {
        const where = m.peakName ? ` at ${m.peakName}` : "";
        cons.push(
          `Climbs to ${fmtM(peak[i])}${where}${winter ? ", with snow and black ice likely on your dates" : ", so check for snow from Nov to Mar"}`,
        );
      }
    }

    if (haveElev) {
      const lessClimb = margin(climb, i, "min");
      if (lessClimb >= MIN_CLIMB_M) pros.push(`${fmtM(lessClimb)} less total climbing`);
      const moreClimb = margin(climb, i, "max");
      if (moreClimb >= MIN_CLIMB_M) cons.push(`${fmtM(moreClimb)} more total climbing`);

      if (grade[i] >= STEEP_GRADE && margin(grade, i, "max") > 0.01) {
        cons.push(`Steepest sustained climbs (about ${Math.round(grade[i] * 100)}%)`);
      }
    }
    return { metrics: m, distinctVia: distinct[i], pros, cons };
  });
}
