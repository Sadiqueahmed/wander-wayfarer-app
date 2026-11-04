/**
 * Vehicle capability warnings from the route's elevation profile and the
 * travel season. These are heuristics (terrain + season), not live road data.
 */
import type { ProfilePoint } from "./elevation";

export type VehicleKind = "car" | "bike" | "suv" | "4x4" | "bus";

export const VEHICLE_LABELS: Record<VehicleKind, string> = {
  car: "Hatchback / Sedan",
  bike: "Motorcycle",
  suv: "SUV",
  "4x4": "4x4 / High clearance",
  bus: "Bus",
};

export const SNOW_ELEV_M = 3000;
export const HILL_ELEV_M = 1000;
export const STEEP_GRADE = 0.07;
const GRADE_WINDOW_KM = 3;
const WINTER_MONTHS = new Set([11, 12, 1, 2, 3]);
const MONSOON_MONTHS = new Set([6, 7, 8, 9]);

export interface VehicleWarning {
  kind: "snow_ice" | "monsoon" | "steep";
  title: string;
  detail: string;
}

/** Steepest sustained grade (rise/run) over windows of at least GRADE_WINDOW_KM. */
export function maxSustainedGrade(profile: ProfilePoint[]): number {
  let max = 0;
  let j = 0;
  for (let i = 0; i < profile.length; i++) {
    if (j <= i) j = i + 1;
    while (j < profile.length && profile[j].alongKm - profile[i].alongKm < GRADE_WINDOW_KM) j++;
    if (j >= profile.length) break;
    const run = (profile[j].alongKm - profile[i].alongKm) * 1000;
    const grade = Math.abs(profile[j].elevM - profile[i].elevM) / run;
    if (grade > max) max = grade;
  }
  return max;
}

export function asVehicleKind(v: string): VehicleKind {
  return (v in VEHICLE_LABELS ? v : "car") as VehicleKind;
}

/**
 * @param months calendar months (1–12) the trip spans
 */
export function assessVehicle(vehicle: VehicleKind, profile: ProfilePoint[], months: number[]): VehicleWarning[] {
  if (profile.length < 2) return [];
  const maxElev = Math.max(...profile.map((p) => p.elevM));
  const peak = `${Math.round(maxElev).toLocaleString("en-IN")} m`;
  const winter = months.some((m) => WINTER_MONTHS.has(m));
  const monsoon = months.some((m) => MONSOON_MONTHS.has(m));
  const grade = maxSustainedGrade(profile);
  const out: VehicleWarning[] = [];

  if (winter && maxElev >= SNOW_ELEV_M) {
    const detail: Record<VehicleKind, string> = {
      car: `Snow and ice are likely above 3,000 m in winter (this route peaks at ${peak}). Low-clearance cars are often turned back or get stuck. Carry snow chains or switch to an SUV or 4x4.`,
      bike: `Black ice is common above 3,000 m in winter (peak ${peak}), especially before 10 AM and after 3 PM. Cross the high section around midday.`,
      suv: `Snow and ice are likely above 3,000 m (peak ${peak}). Carry snow chains, and passes may be restricted after fresh snowfall.`,
      "4x4": `Fresh snow can close passes even to 4x4s (peak ${peak}). Check pass clearance before starting the climb.`,
      bus: `Large vehicles are usually held back after snowfall above 3,000 m (peak ${peak}). Check pass status before departure.`,
    };
    out.push({ kind: "snow_ice", title: "Winter snow & ice", detail: detail[vehicle] });
  }

  if (monsoon && maxElev >= HILL_ELEV_M) {
    const detail: Record<VehicleKind, string> = {
      car: "Monsoon landslides leave slush and debris on hill roads, and low ground clearance is the main risk. Expect delays and keep a buffer day.",
      bike: "Expect slush and loose gravel at landslide patches. Use tyres with good tread, carry waterproof luggage and keep a buffer day.",
      suv: "Landslides can block hill roads for hours or days during the monsoon. Keep a buffer day.",
      "4x4": "Landslides can block hill roads for hours or days during the monsoon. Clearance helps on slush, but keep a buffer day.",
      bus: "Landslides and narrow diversions affect large vehicles most. Keep a buffer day.",
    };
    out.push({ kind: "monsoon", title: "Monsoon landslides & slush", detail: detail[vehicle] });
  }

  if (grade >= STEEP_GRADE && (vehicle === "car" || vehicle === "bike" || vehicle === "bus")) {
    const pct = `${Math.round(grade * 100)}%`;
    const detail: Record<"car" | "bike" | "bus", string> = {
      car: `Sustained climbs of about ${pct}. Use low gears on hairpins; heavily loaded small cars may struggle.`,
      bike: `Sustained climbs of about ${pct} with hairpins. Watch brake heat on the long descents.`,
      bus: `Sustained gradients of about ${pct} with tight hairpins. Confirm buses are allowed on this road.`,
    };
    out.push({ kind: "steep", title: "Steep sustained climbs", detail: detail[vehicle] });
  }

  return out;
}
