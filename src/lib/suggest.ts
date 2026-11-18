/**
 * "For you" place suggestions, v1 (website finishing pass, 2026-11-18).
 *
 * Plain rules on our own data, not a learning algorithm: there aren't enough
 * riders yet for one, and rules are easy to explain. Every suggestion carries
 * the reason it was picked, shown on the card.
 *
 * The anchor is where the rider's newest trip ends. A place within
 * ANCHOR_RADIUS_KM of that point is the anchor place; otherwise only the
 * point (and its state, when known) is used.
 *
 *   same category as the anchor place   +3  "Because you planned {anchor}"
 *   within NEARBY_KM of the anchor       +2  "Near {anchor}"
 *   same state, farther away             +1  "More in {state}"
 *   good this month                      +1  "Good in {Month}"
 *   a real photo +0.5, verified +0.25 (tie-breakers, never a reason)
 *
 * Left out: places near any stop of the rider's trips (planned or ridden),
 * saved places, places marked "Not interested", and the anchor itself.
 * At most MAX_PER_CATEGORY of one category, so the row isn't six waterfalls.
 * With no trips, it's the best places that are good this month.
 */
import { haversineKm } from "@/lib/geo/corridor";
import { isGoodInMonth, MONTH_NAMES } from "@/lib/places";
import { realImages } from "@/data/placePhotos";

type Pt = { lat: number; lng: number };

export interface SuggestPlace {
  id: string;
  slug: string;
  name: string;
  state: string | null;
  category: string | null;
  best_time: string | null;
  images: string[] | null;
  verification?: string | null;
  is_featured?: boolean | null;
  /** [lng, lat] */
  lngLat: [number, number] | null;
}

export interface SuggestTrip {
  id: string;
  updated_at: string;
  end_location?: string | null;
  trip_data: unknown;
}

export type SuggestionKind = "similar" | "nearby" | "season";

export interface Suggestion<P extends SuggestPlace = SuggestPlace> {
  place: P;
  reason: string;
  kind: SuggestionKind;
}

export interface SuggestInput<P extends SuggestPlace> {
  places: P[];
  trips: SuggestTrip[];
  savedIds?: Iterable<string>;
  dismissed?: Iterable<string>;
  /** 0 = January. */
  month: number;
  /** The state a point is in, by name ("Meghalaya"), when the borders are loaded. */
  stateOf?: (p: Pt) => string | null;
  limit?: number;
  /** Only places with a real photo (the photo-led "For you" cards need one). Default true. */
  requirePhoto?: boolean;
}

export interface SuggestResult<P extends SuggestPlace> {
  items: Suggestion<P>[];
  /** The place (or stop) the rider's newest trip ends at, for the row's heading. */
  anchorName: string | null;
}

export const ANCHOR_RADIUS_KM = 5;
export const PLANNED_RADIUS_KM = 2;
export const NEARBY_KM = 150;
export const MAX_PER_CATEGORY = 2;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const ptOf = (p: SuggestPlace): Pt | null => (p.lngLat ? { lng: p.lngLat[0], lat: p.lngLat[1] } : null);

interface Stop extends Pt {
  name: string;
  type?: string;
}

/** The usable stops of a trip, in order. */
function stopsOf(trip: SuggestTrip): Stop[] {
  const wps = (trip.trip_data as { waypoints?: unknown } | null)?.waypoints;
  if (!Array.isArray(wps)) return [];
  return wps
    .filter((w) => isNum(w?.lat) && isNum(w?.lng) && !(w.lat === 0 && w.lng === 0))
    .map((w) => ({ lat: w.lat, lng: w.lng, name: typeof w.name === "string" ? w.name : "", type: w.type }));
}

/** "Sohra, East Khasi Hills, Meghalaya" → "Sohra". */
const shortName = (name: string) => name.split(",")[0].trim();

function nearest<P extends SuggestPlace>(places: P[], pt: Pt, maxKm: number): P | null {
  let best: P | null = null;
  let bestKm = maxKm;
  for (const p of places) {
    const at = ptOf(p);
    if (!at) continue;
    const km = haversineKm(pt, at);
    if (km <= bestKm) {
      best = p;
      bestKm = km;
    }
  }
  return best;
}

/** The suggestions alone; see suggestWithAnchor. */
export function suggestPlaces<P extends SuggestPlace>(input: SuggestInput<P>): Suggestion<P>[] {
  return suggestWithAnchor(input).items;
}

export function suggestWithAnchor<P extends SuggestPlace>({
  places,
  trips,
  savedIds = [],
  dismissed = [],
  month,
  stateOf,
  limit = 6,
  requirePhoto = true,
}: SuggestInput<P>): SuggestResult<P> {
  const monthName = MONTH_NAMES[month];
  const skip = new Set([...savedIds, ...dismissed]);

  // The same place is sometimes in the table twice, under the same name or
  // with the same photo ("Living Root Bridges" and the Double Decker); keep the first.
  const seen = new Set<string>();
  const unique = places.filter((p) => {
    const keys = [`n:${p.name}`, ...realImages(p.images).slice(0, 1).map((src) => `i:${src}`)];
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });

  // The anchor: where the newest trip with a usable stop ends.
  const newest = [...trips].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const allStops = trips.flatMap(stopsOf);
  let anchorPt: Stop | null = null;
  for (const t of newest) {
    // The destination, else the last stop that isn't the start. A trip with only a start has no destination yet.
    const stops = stopsOf(t).filter((s) => s.type !== "start");
    if (stops.length === 0) continue;
    anchorPt = stops.find((s) => s.type === "end") ?? stops[stops.length - 1];
    if (!anchorPt.name && t.end_location) anchorPt = { ...anchorPt, name: t.end_location };
    break;
  }
  const anchorPlace = anchorPt ? nearest(unique, anchorPt, ANCHOR_RADIUS_KM) : null;
  const anchorName = anchorPlace?.name ?? (anchorPt?.name ? shortName(anchorPt.name) : null);
  const anchorState = anchorPlace?.state ?? (anchorPt && stateOf ? stateOf(anchorPt) : null);

  const planned = (p: P) => {
    const at = ptOf(p);
    return !!at && allStops.some((s) => haversineKm(s, at) <= PLANNED_RADIUS_KM);
  };

  const scored: (Suggestion<P> & { score: number })[] = [];
  for (const p of unique) {
    if (skip.has(p.id) || p.id === anchorPlace?.id || planned(p)) continue;
    const at = ptOf(p);
    const inSeason = isGoodInMonth(p.best_time, month);
    const hasPhoto = realImages(p.images).length > 0;
    const extra = (hasPhoto ? 0.5 : 0) + (p.verification === "verified" ? 0.25 : 0) + (p.is_featured ? 0.1 : 0);

    // Reasons, strongest first; the first one that applies is shown.
    const reasons: { points: number; reason: string; kind: SuggestionKind }[] = [];
    if (anchorPlace?.category && p.category === anchorPlace.category && anchorName) {
      reasons.push({ points: 3, reason: `Because you planned ${anchorName}`, kind: "similar" });
    }
    if (anchorPt && at && haversineKm(anchorPt, at) <= NEARBY_KM && (!anchorState || !p.state || p.state === anchorState)) {
      reasons.push({ points: 2, reason: anchorName ? `Near ${anchorName}` : `More in ${p.state ?? "the area"}`, kind: "nearby" });
    } else if (anchorState && p.state === anchorState) {
      reasons.push({ points: 1, reason: `More in ${anchorState}`, kind: "nearby" });
    }
    if (inSeason) reasons.push({ points: 1, reason: `Good in ${monthName}`, kind: "season" });
    if (reasons.length === 0) continue;

    // No trips yet: only in-season places with a photo make a good first row.
    if ((requirePhoto || !anchorPt) && !hasPhoto) continue;

    const score = reasons.reduce((s, r) => s + r.points, 0) + extra;
    scored.push({ place: p, reason: reasons[0].reason, kind: reasons[0].kind, score });
  }

  scored.sort((a, b) => b.score - a.score || a.place.name.localeCompare(b.place.name));

  const perCategory = new Map<string, number>();
  const out: Suggestion<P>[] = [];
  for (const { place, reason, kind } of scored) {
    const cat = place.category ?? "";
    const n = perCategory.get(cat) ?? 0;
    if (n >= MAX_PER_CATEGORY) continue;
    perCategory.set(cat, n + 1);
    out.push({ place, reason, kind });
    if (out.length >= limit) break;
  }
  return { items: out, anchorName };
}

/* ─── "Not interested", kept on this device ─────────────────────────────── */

export const DISMISSED_KEY = "tripweave-for-you-dismissed";

export function readDismissed(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(DISMISSED_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function writeDismissed(ids: string[]): void {
  try {
    // Keep the newest 200; the places table is far smaller than that.
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(ids.slice(-200)));
  } catch {
    /* private window or blocked storage: the card still hides for this visit */
  }
}
