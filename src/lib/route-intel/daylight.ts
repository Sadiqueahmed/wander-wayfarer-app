/**
 * Early mountain sunset warning.
 * Sunrise/sunset use NOAA's general solar position equations (accurate to
 * ~1–2 min at these latitudes). Times are in IST (UTC+5:30, no DST).
 */
import type { LatLng } from "@/types";
import type { DrivingDay } from "./days";

const IST_OFFSET_MIN = 330;
/** Arrive this long before sunset: mountain valleys go dark early. */
export const SUNSET_BUFFER_MIN = 30;
/** Departures earlier than this make for a hard day; warn. */
export const EARLY_START_MIN = 7 * 60;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  return Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / 86_400_000);
}

/** Sunrise and sunset as minutes after local (IST) midnight; null during polar day/night. */
export function sunTimesIST(date: Date, p: LatLng): { sunriseMin: number; sunsetMin: number } | null {
  const g = ((2 * Math.PI) / 365) * (dayOfYear(date) - 1);
  const eqTime =
    229.18 *
    (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const lat = rad(p.lat);
  const cosHa = Math.cos(rad(90.833)) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl);
  if (cosHa < -1 || cosHa > 1) return null;
  const ha = deg(Math.acos(cosHa));
  return {
    sunriseMin: 720 - 4 * (p.lng + ha) - eqTime + IST_OFFSET_MIN,
    sunsetMin: 720 - 4 * (p.lng - ha) - eqTime + IST_OFFSET_MIN,
  };
}

export function formatClock(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  const suffix = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${mm} ${suffix}`;
}

/** Parses "YYYY-MM-DD" as a calendar date (UTC midnight), or null. */
export function parseTripDate(s: string | undefined): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** The 4:30 PM rule: on mountain days, be at the night halt by 4:30 PM (or earlier if sunset is early). */
export const MOUNTAIN_CUTOFF_MIN = 16 * 60 + 30;
/** A day counts as a mountain day if it reaches this elevation. */
export const MOUNTAIN_DAY_ELEV_M = 1000;

export interface DayDaylight {
  dayIndex: number;
  date: Date;
  driveMin: number;
  sunriseMin: number;
  sunsetMin: number;
  /** Arrival target: SUNSET_BUFFER_MIN before sunset, capped at 4:30 PM on mountain days. */
  arriveByMin: number;
  /** Latest departure that still meets the arrival target. */
  leaveByMin: number;
  mountain: boolean;
  /** Only set when the day needs attention. */
  flag: "early_start" | "exceeds_daylight" | null;
}

/**
 * @param startDate trip start date; when null, today is assumed.
 * @param startPoint where day 0 begins (sunrise reference).
 */
export function planDaylight(days: DrivingDay[], startDate: Date | null, startPoint: LatLng): DayDaylight[] {
  const base =
    startDate ??
    (() => {
      const now = new Date();
      return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    })();
  const out: DayDaylight[] = [];
  let dayStart = startPoint;

  for (const d of days) {
    const date = new Date(base.getTime() + d.index * 86_400_000);
    const rise = sunTimesIST(date, dayStart);
    const set = sunTimesIST(date, d.end);
    dayStart = d.end;
    if (!rise || !set) continue;

    const mountain = d.maxElevM >= MOUNTAIN_DAY_ELEV_M;
    const beforeSunset = set.sunsetMin - SUNSET_BUFFER_MIN;
    const arriveByMin = mountain ? Math.min(MOUNTAIN_CUTOFF_MIN, beforeSunset) : beforeSunset;
    const leaveByMin = arriveByMin - d.driveMin;
    const flag = leaveByMin < rise.sunriseMin ? "exceeds_daylight" : leaveByMin < EARLY_START_MIN ? "early_start" : null;

    out.push({
      dayIndex: d.index,
      date,
      driveMin: d.driveMin,
      sunriseMin: rise.sunriseMin,
      sunsetMin: set.sunsetMin,
      arriveByMin,
      leaveByMin,
      mountain,
      flag,
    });
  }
  return out;
}
