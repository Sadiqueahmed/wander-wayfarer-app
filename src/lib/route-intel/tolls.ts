/**
 * RR3b Tolls on the route: what the toll booths on a route cost, for the trip
 * budget (fuel + tolls).
 *
 * Where: Mapbox marks the booths on the route (`RouteData.tolls`, see
 * tollPointsOf in src/lib/mapbox/directions.ts), so every route in India has
 * them, state plazas included, at no extra cost.
 *
 * What: NHAI's published single-trip fee for the nearest known plaza
 * (src/data/tollFees.json, 2020 snapshot of NHAI's Toll Information System,
 * built by scripts/tolls/build-fees.mjs), raised for the yearly revisions
 * since. A booth with no known plaza within MATCH_KM gets the typical
 * (median) fee for the vehicle. Always an estimate, and the app says so.
 *
 * Bikes: two-wheelers don't pay at NHAI plazas, so ₹0.
 */
import { haversineKm } from "@/lib/geo/corridor";
import { asVehicleKind, type VehicleKind } from "@/lib/route-intel/vehicle";
import type { TollPoint } from "@/types";

/**
 * 2020 fees -> today. Each 1 April NHAI raises fees by about 3% plus 40% of
 * the year's WPI change; 2021–2026 compounds to roughly 1.30. Lower it when
 * the fee file is rebuilt from a newer export.
 */
export const TOLL_REVISION_FACTOR = 1.3;
/** A booth this close to a known plaza is that plaza. */
export const MATCH_KM = 0.3;

/** [name, lat, lng, car, lcv, bus] single-trip fees, in the file's year. */
export type PlazaFeeRow = [string, number, number, number, number, number];
export interface TollFeeFile {
  source: string;
  feesYear: number;
  plazas: PlazaFeeRow[];
}

export type TollClass = "free" | "car" | "lcv" | "bus";

/** Which fee a vehicle pays. Unset counts as a car, like the fuel estimate. */
export function tollClassOf(vehicleType: string): TollClass {
  const kind: VehicleKind = asVehicleKind(vehicleType);
  if (kind === "bike") return "free";
  if (kind === "bus") return "bus";
  return "car"; // car, SUV, 4x4: the car/jeep/van class
}

export interface PricedToll {
  name: string;
  fee: number;
  /** True when the fee is that plaza's own; false = typical fee. */
  known: boolean;
}

export interface TollEstimate {
  cls: TollClass;
  count: number;
  total: number;
  plazas: PricedToll[];
}

const round5 = (n: number) => Math.round(n / 5) * 5;
const COL = { car: 3, lcv: 4, bus: 5 } as const;

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** The known plaza within MATCH_KM of a booth, if any. */
function nearestPlaza(p: TollPoint, fees: TollFeeFile): PlazaFeeRow | null {
  let best: PlazaFeeRow | null = null;
  let bestKm = MATCH_KM;
  for (const r of fees.plazas) {
    // Cheap box test first: 0.01° is about 1 km.
    if (Math.abs(r[1] - p.lat) > 0.01 || Math.abs(r[2] - p.lng) > 0.01) continue;
    const d = haversineKm(p, { lat: r[1], lng: r[2] });
    if (d <= bestKm) {
      best = r;
      bestKm = d;
    }
  }
  return best;
}

/** Prices the booths for a vehicle. Pure; `fees` comes from loadTollFees. */
export function estimateTolls(points: readonly TollPoint[] | undefined, vehicleType: string, fees: TollFeeFile): TollEstimate {
  const cls = tollClassOf(vehicleType);
  const list = points ?? [];
  const typical = cls === "free" ? 0 : round5(median(fees.plazas.map((r) => r[COL[cls]])) * TOLL_REVISION_FACTOR);
  const plazas = list.map((p, i): PricedToll => {
    const best = nearestPlaza(p, fees);
    const name = p.name || best?.[0] || `Toll plaza ${i + 1}`;
    if (cls === "free") return { name, fee: 0, known: true };
    if (best) return { name, fee: round5(best[COL[cls]] * TOLL_REVISION_FACTOR), known: true };
    return { name, fee: typical, known: false };
  });
  return { cls, count: plazas.length, total: plazas.reduce((s, p) => s + p.fee, 0), plazas };
}

let feesPromise: Promise<TollFeeFile> | null = null;
/** The fee file, loaded once and only when a route has tolls. */
export function loadTollFees(): Promise<TollFeeFile> {
  feesPromise ??= import("@/data/tollFees.json").then((m) => (m.default ?? m) as TollFeeFile);
  return feesPromise;
}

/** "No toll on a bike · 13 plazas" / "≈ ₹1,050 · 13 plazas · FASTag". */
export function tollSummary(e: TollEstimate): string {
  const n = `${e.count} ${e.count === 1 ? "plaza" : "plazas"}`;
  if (e.cls === "free") return `No toll on a bike · ${n} on this route`;
  return `≈ ₹${e.total.toLocaleString("en-IN")} · ${n} · FASTag`;
}
