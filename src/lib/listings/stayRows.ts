/**
 * /stays on "All states" with no filters (P5.8): one short row per state
 * instead of one long list. Pure, tested in src/lib/__tests__/stayRows.test.ts.
 *
 * Order inside a row: stays with more details first (photo, then pin, then
 * price), then a shuffle that changes once a day. Every host gets a turn
 * near the front, and the page doesn't reshuffle on Back or refresh.
 */

/** Cards per state row; the rest are behind "See all". */
export const ROW_SIZE = 6;

/**
 * The description the sheet importer gives a stay when the owner wrote no
 * notes (scripts/import-sheet-stays.mjs keeps the same text, which a test checks).
 * Cards hide it; the listing page still shows it.
 */
export const DEFAULT_SHEET_DESCRIPTION = "Details checked with the host by phone (November 2026).";

export function cardDescription(description: string | null | undefined): string | undefined {
  const d = description?.trim();
  return d && d !== DEFAULT_SHEET_DESCRIPTION ? d : undefined;
}

interface RowStay {
  id: string;
  state: string | null;
  image_url?: string | null;
  photos?: string[] | null;
  latitude?: number | null;
  longitude?: number | null;
  price_min?: number | null;
  price_max?: number | null;
}

export interface StateRow<T extends RowStay> {
  /** The state's name as stored, or null for stays with no state ("Other"). */
  state: string | null;
  total: number;
  stays: T[];
}

/** Local date as YYYY-MM-DD: the seed for the day's order. */
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Photo 4, pin 2, price 1: higher shows first. */
export function completeness(s: RowStay): number {
  const photo = !!s.image_url || (s.photos?.length ?? 0) > 0;
  const pin = s.latitude != null && s.longitude != null;
  const price = s.price_min != null || s.price_max != null;
  return (photo ? 4 : 0) + (pin ? 2 : 0) + (price ? 1 : 0);
}

/** FNV-1a: a small, stable string hash. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Most complete first; ties in an order that changes with `seed` (the day). */
export function rankForRow<T extends RowStay>(stays: T[], seed: string): T[] {
  return stays
    .map((s) => ({ s, tier: completeness(s), h: hash(`${seed}:${s.id}`) }))
    .sort((a, b) => b.tier - a.tier || a.h - b.h || a.s.id.localeCompare(b.s.id))
    .map((x) => x.s);
}

/**
 * One row per state, the state with the most stays first (ties by name);
 * stays with no state last, as "Other". Each row holds at most `size` stays.
 */
export function stateRows<T extends RowStay>(stays: T[], seed: string, size = ROW_SIZE): StateRow<T>[] {
  const groups = new Map<string | null, T[]>();
  for (const s of stays) {
    const key = s.state?.trim() || null;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.entries()]
    .map(([state, list]) => ({ state, total: list.length, stays: rankForRow(list, seed).slice(0, size) }))
    .sort((a, b) => {
      if (a.state == null || b.state == null) return a.state == null ? 1 : -1;
      return b.total - a.total || a.state.localeCompare(b.state);
    });
}
