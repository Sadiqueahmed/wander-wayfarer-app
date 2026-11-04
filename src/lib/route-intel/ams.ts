/**
 * High-altitude (AMS) checks over driving days.
 *
 * Rules follow common travel-medicine guidance (e.g. CDC Yellow Book). What
 * matters is where you SLEEP: crossing a high pass and sleeping lower is fine.
 *  - Rapid ascent: going from below 1,200 m to sleeping above 2,750 m in one day.
 *  - Sleeping altitude: above 3,000 m, don't sleep more than 500 m higher
 *    than the previous night.
 * This is travel guidance, not medical advice.
 */
import { NORTHEAST_GAZETTEER } from "@/lib/mapbox/northeast-gazetteer";
import { withinCorridor } from "@/lib/geo/corridor";
import type { DrivingDay } from "./days";
import type { ProfilePoint } from "./elevation";

export const LOW_ALTITUDE_M = 1200;
export const RAPID_SLEEP_M = 2750;
export const SLEEP_THRESHOLD_M = 3000;
export const SLEEP_STEP_M = 500;
const HALT_CORRIDOR_KM = 15;
const FT_TO_M = 0.3048;

export interface HaltSuggestion {
  name: string;
  address: string;
  lat: number;
  lng: number;
  elevM: number;
  alongKm: number;
}

export interface AmsWarning {
  dayIndex: number;
  kind: "rapid_ascent" | "sleep_altitude";
  /** Sleeping elevation at the end of the day, m. */
  elevM: number;
  /** Sleeping elevation gained since the previous night, m. */
  gainM: number;
  /** Highest point crossed that day, m. */
  peakM: number;
  suggestions: HaltSuggestion[];
}

/** Gazetteer towns near the route, below the sleeping threshold, between two route positions. */
export function haltCandidates(profile: ProfilePoint[], fromKm: number, toKm: number): HaltSuggestion[] {
  const places = NORTHEAST_GAZETTEER.filter(
    (g) =>
      (g.type === "town" || g.type === "village") &&
      g.altitude != null &&
      g.altitude * FT_TO_M < RAPID_SLEEP_M,
  );
  return withinCorridor(places, (g) => ({ lat: g.lat, lng: g.lng }), profile, HALT_CORRIDOR_KM)
    .filter((h) => h.alongKm > fromKm && h.alongKm < toKm)
    .map((h) => ({
      name: h.item.name,
      address: h.item.address,
      lat: h.item.lat,
      lng: h.item.lng,
      elevM: Math.round((h.item.altitude as number) * FT_TO_M), alongKm: h.alongKm }))
    // Closest to the climb first: the latest safe place to stop.
    .sort((a, b) => b.alongKm - a.alongKm)
    .slice(0, 2);
}

export function assessAms(days: DrivingDay[], profile: ProfilePoint[]): AmsWarning[] {
  const warnings: AmsWarning[] = [];
  let prevSleepM = days[0]?.startElevM ?? 0;

  for (const d of days) {
    const sleepM = d.endElevM;
    const gainM = sleepM - prevSleepM;
    const kind =
      prevSleepM < LOW_ALTITUDE_M && sleepM > RAPID_SLEEP_M
        ? "rapid_ascent"
        : sleepM >= SLEEP_THRESHOLD_M && gainM > SLEEP_STEP_M
          ? "sleep_altitude"
          : null;
    if (kind) {
      warnings.push({
        dayIndex: d.index,
        kind,
        elevM: sleepM,
        gainM,
        peakM: d.maxElevM,
        suggestions: haltCandidates(profile, d.startKm, d.endKm),
      });
    }
    prevSleepM = sleepM;
  }
  return warnings;
}
