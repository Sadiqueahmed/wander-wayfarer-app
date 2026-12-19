/**
 * Explore's ride rings (Explore step 2, trial B): every place grouped by how
 * long the ride is from your town. Each ring keeps nearestFirst's order
 * (nearest first, places with no photo after the ones with photos).
 */
import type { RidePlaceItem } from "./ride";

export type RingId = "day" | "weekend" | "long" | "unmapped";

export interface Ring {
  id: RingId;
  title: string;
  /** "Under 6 h": always shown. */
  hint: string;
  /** "there by afternoon": desktop only, where there is room. */
  note?: string;
  /** Ride minutes: from (inclusive) … to (exclusive). */
  from: number;
  to: number;
}

export const RINGS: readonly Ring[] = [
  { id: "day", title: "A day's ride", hint: "Under 6 h", note: "there by afternoon", from: 0, to: 6 * 60 },
  { id: "weekend", title: "A weekend", hint: "6–10 h", note: "one long day out", from: 6 * 60, to: 10 * 60 },
  { id: "long", title: "A long trip", hint: "10 h+", note: "plan a few days", from: 10 * 60, to: Infinity },
];

export const UNMAPPED_RING: Ring = {
  id: "unmapped",
  title: "Not on the map yet",
  hint: "No exact spot yet",
  from: NaN,
  to: NaN,
};

export const isRingId = (v: string | null | undefined): v is RingId => v === "day" || v === "weekend" || v === "long" || v === "unmapped";

export interface RingGroup<P> {
  ring: Ring;
  items: RidePlaceItem<P>[];
  /** Places in this ring that are good to visit this month. */
  goodNow: number;
}

/**
 * The rings in order, each with its places; empty rings are left out.
 * `items` must already be nearestFirst-ordered.
 */
export function groupByRing<P>(items: RidePlaceItem<P>[], isGoodNow: (place: P) => boolean): RingGroup<P>[] {
  const groups = [...RINGS, UNMAPPED_RING].map((ring) => ({
    ring,
    items: items.filter(({ ride }) => (ring.id === "unmapped" ? !ride : !!ride && ride.minutes >= ring.from && ride.minutes < ring.to)),
  }));
  return groups.filter((g) => g.items.length > 0).map((g) => ({ ...g, goodNow: g.items.filter((it) => isGoodNow(it.place)).length }));
}
