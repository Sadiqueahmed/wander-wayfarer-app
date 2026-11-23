/**
 * Splits a route into driving days.
 *  - The traveler's own night halts are respected as given, so a long or
 *    risky day they planned is analyzed as-is (that's what the warnings are for).
 *  - With no halts, the route is split into equal days of about MAX_DRIVE_HOURS.
 *  - Any stretch longer than MAX_SINGLE_DAY_HOURS is always split, since no one
 *    drives that long in one day in the hills.
 */
import type { LatLng, Waypoint } from "@/types";
import { projectOntoRoute } from "@/lib/geo/corridor";
import { isNightHalt } from "@/lib/geo/nightHalt";
import { sampleLine, type ProfilePoint } from "./elevation";

export const MAX_DRIVE_HOURS = 8;
/** Allow a day to run up to 10% over MAX_DRIVE_HOURS before adding an extra day. */
const DAY_TOLERANCE = 1.1;
export const MAX_SINGLE_DAY_HOURS = 12;

export interface DrivingDay {
  index: number;
  startKm: number;
  endKm: number;
  driveMin: number;
  startElevM: number;
  endElevM: number;
  maxElevM: number;
  maxElevKm: number;
  /** Where the day ends (sleeping location). */
  end: LatLng;
  /** True if the day ends at a stop the traveler chose, not an automatic split. */
  endsAtChosenHalt: boolean;
}

/** Elevation at `km`, linearly interpolated from the profile. */
function elevAt(profile: ProfilePoint[], km: number): { elevM: number; at: LatLng } {
  if (km <= profile[0].alongKm) return { elevM: profile[0].elevM, at: profile[0] };
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1];
    const b = profile[i];
    if (km <= b.alongKm) {
      const t = b.alongKm === a.alongKm ? 0 : (km - a.alongKm) / (b.alongKm - a.alongKm);
      return {
        elevM: a.elevM + t * (b.elevM - a.elevM),
        at: { lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) },
      };
    }
  }
  const last = profile[profile.length - 1];
  return { elevM: last.elevM, at: last };
}

/**
 * @param profile    elevation profile along the route (sorted by alongKm)
 * @param totalMin   total driving time for the route, minutes (hill-adjusted)
 * @param haltKms    along-route km of night halts the traveler added
 */
export function splitIntoDays(profile: ProfilePoint[], totalMin: number, haltKms: number[]): DrivingDay[] {
  if (profile.length < 2 || totalMin <= 0) return [];
  const totalKm = profile[profile.length - 1].alongKm;
  if (totalKm <= 0) return [];
  const minPerKm = totalMin / totalKm;
  const maxDayKm = (MAX_DRIVE_HOURS * 60) / minPerKm;
  const hardMaxKm = (MAX_SINGLE_DAY_HOURS * 60) / minPerKm;

  const halts = haltKms.filter((k) => k > 0.5 && k < totalKm - 0.5).sort((a, b) => a - b);
  const boundaries: Array<{ km: number; chosen: boolean }> = [];
  let cursor = 0;
  const autoSplitAll = halts.length === 0;
  for (const h of [...halts, totalKm]) {
    const len = h - cursor;
    // Equal days (not greedy fill), so no stub day appears just before a halt.
    const needsSplit = autoSplitAll || len > hardMaxKm;
    const parts = needsSplit ? Math.max(1, Math.ceil(len / (maxDayKm * DAY_TOLERANCE))) : 1;
    const step = (h - cursor) / parts;
    for (let k = 1; k < parts; k++) boundaries.push({ km: cursor + step * k, chosen: false });
    cursor = h;
    boundaries.push({ km: h, chosen: h !== totalKm });
  }

  const days: DrivingDay[] = [];
  let start = 0;
  boundaries.forEach((b, index) => {
    const inDay = profile.filter((p) => p.alongKm >= start && p.alongKm <= b.km);
    const s = elevAt(profile, start);
    const e = elevAt(profile, b.km);
    let maxElevM = Math.max(s.elevM, e.elevM);
    let maxElevKm = s.elevM >= e.elevM ? start : b.km;
    for (const p of inDay) {
      if (p.elevM > maxElevM) {
        maxElevM = p.elevM;
        maxElevKm = p.alongKm;
      }
    }
    days.push({
      index,
      startKm: start,
      endKm: b.km,
      driveMin: (b.km - start) * minPerKm,
      startElevM: s.elevM,
      endElevM: e.elevM,
      maxElevM,
      maxElevKm,
      end: e.at,
      endsAtChosenHalt: b.chosen,
    });
    start = b.km;
  });
  return days;
}

/** A stop the rider sleeps at: a night halt they added, or a stop they marked overnight. */
export interface HaltStop {
  km: number;
  stop: Waypoint;
}

/** The rider's overnight stops, with how far along the route each one is. */
export function haltStops(waypoints: Waypoint[], line: LatLng[], overnightIds: ReadonlySet<string>): HaltStop[] {
  return waypoints
    .filter((w) => w.type === "waypoint" && (overnightIds.has(w.id) || isNightHalt(w)))
    .filter((w) => !(w.lat === 0 && w.lng === 0))
    .map((w) => ({ km: projectOntoRoute(w, line)?.alongKm, stop: w }))
    .filter((h): h is HaltStop => h.km != null);
}

/**
 * The same day breaks as the route overview, without waiting for elevation:
 * where a day ends depends only on the route length, the riding time and the
 * halts, so a flat profile of the same line gives identical days.
 */
export function routeDays(line: LatLng[] | undefined, totalMin: number | null, halts: HaltStop[]): DrivingDay[] {
  if (!line || line.length < 2 || !totalMin) return [];
  const flat: ProfilePoint[] = sampleLine(line, 2).map((p) => ({ ...p, elevM: 0 }));
  return splitIntoDays(flat, totalMin, halts.map((h) => h.km));
}
