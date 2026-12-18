/**
 * Words for the app's Plan sheet (P11.8 B5a, 10-plan mockup): the line under
 * the trip title and the three tiles. Pure, so the empty cases are tested.
 */
import { formatDateRange } from "@/lib/format";

/** "20–25 Dec · 2 riders"; null when neither is set. */
export function planMeta(trip: { startDate?: string; endDate?: string; travelers?: number }): string | null {
  const parts: string[] = [];
  const dates = formatDateRange(trip.startDate || null, trip.endDate || null);
  if (dates) parts.push(dates.replace(/ \d{4}/g, ""));
  if (trip.travelers && trip.travelers > 1) parts.push(`${trip.travelers} riders`);
  return parts.length ? parts.join(" · ") : null;
}

export interface PlanTile {
  value: string;
  label: string;
  /** The amber tile: something to do (permits). */
  warn?: boolean;
}

/** Distance, riding days, permits: only the ones there's a real number for. */
export function planTiles(input: { distanceKm?: number | null; days: number; permits: number }): PlanTile[] {
  const tiles: PlanTile[] = [];
  if (input.distanceKm && input.distanceKm > 0) tiles.push({ value: Math.round(input.distanceKm).toLocaleString("en-IN"), label: "km" });
  if (input.days > 0) tiles.push({ value: String(input.days), label: input.days === 1 ? "riding day" : "riding days" });
  if (input.permits > 0) tiles.push({ value: String(input.permits), label: input.permits === 1 ? "permit" : "permits", warn: true });
  return tiles;
}
