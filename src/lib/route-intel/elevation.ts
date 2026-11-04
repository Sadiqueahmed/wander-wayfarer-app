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
  const res = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lng}`, { signal });
  if (!res.ok) throw new Error(`Elevation lookup failed (${res.status})`);
  const json = (await res.json()) as { elevation?: number[] };
  if (!Array.isArray(json.elevation) || json.elevation.length !== points.length) {
    throw new Error("Elevation lookup returned an unexpected response");
  }
  return json.elevation;
}

/** Target spacing between samples; ~2 km keeps narrow pass summits from being skipped. */
const SAMPLE_SPACING_KM = 2;
const MIN_SAMPLES = 50;
const MAX_SAMPLES = 300;

export async function fetchRouteProfile(line: LatLng[], signal?: AbortSignal): Promise<ProfilePoint[]> {
  let totalKm = 0;
  for (let i = 1; i < line.length; i++) totalKm += haversineKm(line[i - 1], line[i]);
  const n = Math.min(MAX_SAMPLES, Math.max(MIN_SAMPLES, Math.ceil(totalKm / SAMPLE_SPACING_KM) + 1));
  const samples = sampleLine(line, n);

  const batches: Array<typeof samples> = [];
  for (let i = 0; i < samples.length; i += OPEN_METEO_MAX) batches.push(samples.slice(i, i + OPEN_METEO_MAX));
  const elevations = (await Promise.all(batches.map((b) => fetchElevations(b, signal)))).flat();

  return samples.map((s, i) => ({ ...s, elevM: elevations[i] }));
}
