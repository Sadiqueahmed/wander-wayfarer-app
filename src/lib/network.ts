/**
 * Network coverage reports (P7.4): which carrier had what signal where.
 * Mirrors the checks in guard_network_report()
 * (supabase/migrations/20261117120000_fuel_cash_signal.sql).
 */
import { haversineKm } from "@/lib/geo/corridor";

export const CARRIERS = [
  { value: "jio", label: "Jio" },
  { value: "airtel", label: "Airtel" },
  { value: "bsnl", label: "BSNL" },
  { value: "vi", label: "Vi" },
] as const;
export type Carrier = (typeof CARRIERS)[number]["value"];

export const SIGNALS = [
  { value: "data", label: "Calls and data" },
  { value: "calls", label: "Calls only" },
  { value: "none", label: "No signal" },
] as const;
export type Signal = (typeof SIGNALS)[number]["value"];

export const carrierLabel = (c: string) => CARRIERS.find((x) => x.value === c)?.label ?? c;
export const signalLabel = (s: string) => SIGNALS.find((x) => x.value === s)?.label ?? s;

export interface NetworkReport {
  id: string;
  carrier: string;
  signal: string;
  lat: number;
  lng: number;
  observed_at: string;
}

export const NETWORK_REPORT_COLUMNS = "id, carrier, signal, lat, lng, observed_at";

/** Towers change slowly; reports older than this are dropped. */
export const NETWORK_REPORT_DAYS = 180;
/** Signal in the hills changes over a ridge, so only look close by. */
export const NETWORK_RADIUS_KM = 5;
/** Box to fetch around a point (~11 km), a little wider than the radius. */
export const NETWORK_FETCH_DEG = 0.1;

export interface CarrierSummary {
  carrier: Carrier;
  label: string;
  /** Reports within the radius, newest first. */
  count: number;
  latest: { signal: Signal; at: string; km: number } | null;
  counts: Record<Signal, number>;
}

/** One row per carrier: the newest report near the point and how many agree. */
export function summarizeCoverage(
  reports: readonly NetworkReport[],
  origin: { lat: number; lng: number },
  now = Date.now(),
): CarrierSummary[] {
  const cutoff = now - NETWORK_REPORT_DAYS * 86_400_000;
  const near = reports
    .filter((r) => Date.parse(r.observed_at) > cutoff)
    .map((r) => ({ ...r, km: haversineKm(origin, r) }))
    .filter((r) => r.km <= NETWORK_RADIUS_KM)
    .sort((a, b) => Date.parse(b.observed_at) - Date.parse(a.observed_at));
  return CARRIERS.map(({ value, label }) => {
    const mine = near.filter((r) => r.carrier === value && SIGNALS.some((s) => s.value === r.signal));
    const counts: Record<Signal, number> = { data: 0, calls: 0, none: 0 };
    for (const r of mine) counts[r.signal as Signal]++;
    const top = mine[0];
    return {
      carrier: value,
      label,
      count: mine.length,
      latest: top ? { signal: top.signal as Signal, at: top.observed_at, km: top.km } : null,
      counts,
    };
  });
}

/** "2 of 3 reports agree" style note, or null when there's nothing to add. */
export function agreementText(s: CarrierSummary): string | null {
  if (!s.latest || s.count < 2) return null;
  const agree = s.counts[s.latest.signal];
  return agree === s.count ? `All ${s.count} reports agree` : `${agree} of ${s.count} reports say this`;
}
