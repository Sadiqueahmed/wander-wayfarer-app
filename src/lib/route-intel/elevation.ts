/**
 * Route elevation profile: evenly samples the route by distance and looks up
 * terrain elevation from the Open-Meteo elevation API (free, no key, already
 * used by WeatherWidget). One request covers up to 100 points.
 */
import type { LatLng } from "@/types";
import { haversineKm } from "@/lib/geo/corridor";

export interface ProfilePoint extends LatLng {
  /** Distance from route start, km. */
  alongKm: number;
  /** Terrain elevation, metres. */
  elevM: number;
}

const OPEN_METEO_MAX = 100;
const MAX_RETRIES = 2;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    });
  });
}

/** Picks `n` points spaced evenly by distance along the line (always includes both ends). */
export function sampleLine(line: LatLng[], n = OPEN_METEO_MAX): Array<LatLng & { alongKm: number }> {
  if (line.length === 0) return [];
  const cum: number[] = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + haversineKm(line[i - 1], line[i]));
  const total = cum[cum.length - 1];
  if (line.length === 1 || total === 0 || n < 2) return [{ ...line[0], alongKm: 0 }];

  const out: Array<LatLng & { alongKm: number }> = [];
  let seg = 0;
  for (let k = 0; k < n; k++) {
    const target = (total * k) / (n - 1);
    while (seg < line.length - 2 && cum[seg + 1] < target) seg++;
    const segLen = cum[seg + 1] - cum[seg];
    const t = segLen === 0 ? 0 : (target - cum[seg]) / segLen;
    out.push({
      lat: line[seg].lat + t * (line[seg + 1].lat - line[seg].lat),
      lng: line[seg].lng + t * (line[seg + 1].lng - line[seg].lng),
      alongKm: target,
    });
  }
  return out;
}

/** Fetches elevations (m) for up to 100 points from Open-Meteo. */
export async function fetchElevations(points: LatLng[], signal?: AbortSignal): Promise<number[]> {
  if (points.length === 0) return [];
  if (points.length > OPEN_METEO_MAX) throw new Error(`At most ${OPEN_METEO_MAX} points per request`);
  const lat = points.map((p) => p.lat.toFixed(4)).join(",");
  const lng = points.map((p) => p.lng.toFixed(4)).join(",");
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lng}`;
  let res = await fetch(url, { signal });
  // Free tier rate limit: back off and retry (honoring Retry-After, capped).
  for (let attempt = 1; res.status === 429 && attempt <= MAX_RETRIES; attempt++) {
    const retryAfterS = Number(res.headers.get("Retry-After"));
    const waitMs = Number.isFinite(retryAfterS) && retryAfterS > 0 ? Math.min(retryAfterS * 1000, 20_000) : 1000 * 2 ** attempt;
    await sleep(waitMs, signal);
    res = await fetch(url, { signal });
  }
  if (!res.ok) throw new Error(`Elevation lookup failed (${res.status})`);
  const json = (await res.json()) as { elevation?: number[] };
  if (!Array.isArray(json.elevation) || json.elevation.length !== points.length) {
    throw new Error("Elevation lookup returned an unexpected response");
  }
  return json.elevation;
}

/**
 * Sampling budget. Open-Meteo's free tier allows 600 coordinates per minute
 * per client (each coordinate counts), so one route costs at most one
 * 100-point request. Comparing 3 alternatives then costs 300. On long routes
 * the ~5 km spacing can shave the top off a narrow pass (Sela reads ~3,990 m
 * vs 4,170 m); the UI discloses this.
 */
const SAMPLE_SPACING_KM = 2;
const MIN_SAMPLES = 50;
const MAX_SAMPLES = OPEN_METEO_MAX;

export async function fetchRouteProfile(line: LatLng[], signal?: AbortSignal): Promise<ProfilePoint[]> {
  let totalKm = 0;
  for (let i = 1; i < line.length; i++) totalKm += haversineKm(line[i - 1], line[i]);
  const n = Math.min(MAX_SAMPLES, Math.max(MIN_SAMPLES, Math.ceil(totalKm / SAMPLE_SPACING_KM) + 1));
  const samples = sampleLine(line, n);

  const batches: Array<typeof samples> = [];
  for (let i = 0; i < samples.length; i += OPEN_METEO_MAX) batches.push(samples.slice(i, i + OPEN_METEO_MAX));
  // Sequential if ever batched, to stay inside the rate limit.
  const elevations: number[] = [];
  for (const b of batches) elevations.push(...(await fetchElevations(b, signal)));

  return smoothProfile(samples.map((s, i) => ({ ...s, elevM: elevations[i] })));
}

/**
 * Median-of-3 filter. On hairpin roads a single sample can land on the
 * hillside of a ~90 m terrain cell and read 200 m+ off; one outlier must not
 * become a "peak" or a 13% "gradient".
 */
export function smoothProfile(profile: ProfilePoint[]): ProfilePoint[] {
  if (profile.length < 3) return profile;
  return profile.map((p, i) => {
    if (i === 0 || i === profile.length - 1) return p;
    const median = [profile[i - 1].elevM, p.elevM, profile[i + 1].elevM].sort((x, y) => x - y)[1];
    return { ...p, elevM: median };
  });
}
