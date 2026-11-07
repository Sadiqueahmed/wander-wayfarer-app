/**
 * Place types, states and season helpers for Explore (P3.1).
 * Pure functions, so they're easy to test.
 */

/** Mirrors the destinations_category_check constraint (migration 20261107160000). */
export const PLACE_TYPES = [
  { value: "town", label: "Town" },
  { value: "village", label: "Village" },
  { value: "valley", label: "Valley" },
  { value: "pass", label: "Mountain pass" },
  { value: "lake", label: "Lake" },
  { value: "waterfall", label: "Waterfall" },
  { value: "trek", label: "Trek" },
  { value: "viewpoint", label: "Viewpoint" },
  { value: "monastery", label: "Monastery" },
  { value: "park", label: "National park" },
  { value: "heritage", label: "Heritage" },
  { value: "island", label: "Island" },
  { value: "cave", label: "Cave" },
  { value: "river", label: "River" },
  { value: "campsite", label: "Campsite" },
] as const satisfies readonly { value: string; label: string }[];

export type PlaceType = (typeof PLACE_TYPES)[number]["value"];

const TYPE_BY_VALUE = new Map<string, (typeof PLACE_TYPES)[number]>(PLACE_TYPES.map((t) => [t.value, t]));

/** Display label for a stored category. Unknown values are shown as-is, capitalised. */
export function placeTypeLabel(category: string | null | undefined): string {
  if (!category) return "Place";
  return TYPE_BY_VALUE.get(category)?.label ?? category.charAt(0).toUpperCase() + category.slice(1).replace(/[-_]/g, " ");
}

/** The eight states, in the order riders usually meet them coming from Guwahati. */
export const NE_STATES = [
  { value: "Assam", label: "Assam" },
  { value: "Meghalaya", label: "Meghalaya" },
  { value: "Arunachal Pradesh", label: "Arunachal" },
  { value: "Nagaland", label: "Nagaland" },
  { value: "Manipur", label: "Manipur" },
  { value: "Mizoram", label: "Mizoram" },
  { value: "Tripura", label: "Tripura" },
  { value: "Sikkim", label: "Sikkim" },
] as const;

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const monthIndex = (word: string): number => {
  const i = MONTHS.findIndex((m) => word.toLowerCase().startsWith(m.toLowerCase()));
  return i;
};

/**
 * Months (0 = January) covered by a free-text best-time string such as
 * "Oct-May", "Nov - Mar", "Mar-May, Sep-Nov", "Year-round" or "Dec 1-10".
 * Ranges wrap over the new year. Returns null when the text can't be read,
 * so callers can treat it as "unknown" rather than "never".
 */
export function parseBestMonths(text: string | null | undefined): Set<number> | null {
  if (!text) return null;
  const t = text.trim().toLowerCase();
  if (/year[\s-]*round|all year|any time|anytime/.test(t)) return new Set(MONTHS.map((_, i) => i));

  const months = new Set<number>();
  for (const part of t.split(/[,;&/]|\band\b/)) {
    const words = part.match(/[a-z]+/g) ?? [];
    const idx = words.map(monthIndex).filter((i) => i >= 0);
    if (idx.length === 0) continue;
    if (idx.length === 1) {
      months.add(idx[0]);
      continue;
    }
    const [from, to] = [idx[0], idx[idx.length - 1]];
    for (let m = from; ; m = (m + 1) % 12) {
      months.add(m);
      if (m === to) break;
    }
  }
  return months.size > 0 ? months : null;
}

/** True when the place's best time includes `month` (0-11). Unknown best times don't match. */
export function isGoodInMonth(bestTime: string | null | undefined, month: number): boolean {
  return parseBestMonths(bestTime)?.has(month) ?? false;
}

/**
 * PostgREST returns a Postgres `point` as "(lng,lat)". Returns [lng, lat],
 * or null for missing or malformed values.
 */
export function parsePoint(value: unknown): [number, number] | null {
  if (typeof value !== "string") return null;
  const m = value.match(/^\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)$/);
  if (!m) return null;
  const lng = Number(m[1]);
  const lat = Number(m[2]);
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
  return [lng, lat];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a destinations.id. Old /explore/<id> links still resolve, then move to the slug. */
export function isUuid(value: string | null | undefined): boolean {
  return !!value && UUID_RE.test(value);
}

/** The place page URL (P3.2). Slugs are permanent, so links survive a rename. */
export function placePath(place: { slug: string }): string {
  return `/explore/${place.slug}`;
}

export interface RatingSummary {
  /** Mean rating rounded to one decimal, or null with no reviews. */
  average: number | null;
  count: number;
  /** How many reviews gave 1★ … 5★ (index 0 = 1★). */
  counts: [number, number, number, number, number];
}

/** Rating breakdown for a list of reviews. Same rounding as refresh_destination_rating(). */
export function ratingSummary(reviews: readonly { rating: number }[]): RatingSummary {
  const counts: RatingSummary["counts"] = [0, 0, 0, 0, 0];
  let total = 0;
  let count = 0;
  for (const { rating } of reviews) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) continue;
    counts[rating - 1] += 1;
    total += rating;
    count += 1;
  }
  return { average: count ? Math.round((total / count) * 10) / 10 : null, count, counts };
}

/** "Visited Mar 2026" from place_reviews.visited_on (a first-of-month date). */
export function visitedLabel(visitedOn: string | null | undefined): string | null {
  const m = visitedOn?.match(/^(\d{4})-(\d{2})/);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return `Visited ${MONTHS[month - 1]} ${m[1]}`;
}
