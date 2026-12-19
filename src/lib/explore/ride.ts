/**
 * Explore's ride view (Explore step 1, trial B): how far each place is from
 * the rider, and whether now is a good time to go. The ride times themselves
 * are road times (lib/explore/roadTimes).
 */
import { busiestHub, type RideFrom } from "@/lib/cafes";
import { realImages } from "@/data/placePhotos";
import { isGoodInMonth } from "@/lib/places";

export interface RideOrigin {
  lat: number;
  lng: number;
  /** "you", or a hub town such as "Guwahati". */
  name: string;
}

/** The rider when the phone already knows where they are, else the town with most places within 3 hours. */
export function exploreOrigin(fix: { lat: number; lng: number } | null, places: { lngLat: [number, number] | null }[]): RideOrigin {
  if (fix) return { lat: fix.lat, lng: fix.lng, name: "you" };
  const coords = places.flatMap((p) => (p.lngLat ? [{ lng: p.lngLat[0], lat: p.lngLat[1] }] : []));
  const hub = busiestHub(coords);
  return { lat: hub.lat, lng: hub.lng, name: hub.name };
}

export interface RidePlaceItem<P> {
  place: P;
  /** Null for a place with no map location yet. */
  ride: RideFrom | null;
}

/**
 * Nearest first. A place with no photo goes after the ones with photos (so a
 * list never opens on a blank card), and places with no location go last.
 */
export function nearestFirst<P extends { lngLat: [number, number] | null; images: string[] | null }>(
  places: P[],
  rideOf: (place: NoInfer<P>) => RideFrom | null,
): RidePlaceItem<P>[] {
  const rank = (it: RidePlaceItem<P>) => (it.ride ? (realImages(it.place.images).length > 0 ? 0 : 1) : 2);
  return places
    .map((place) => ({ place, ride: place.lngLat ? rideOf(place) : null }))
    .sort((a, b) => rank(a) - rank(b) || (a.ride?.minutes ?? 0) - (b.ride?.minutes ?? 0));
}

export type SeasonChip = { good: true; label: "Good now" } | { good: false; label: string };

/** "Good now" when this month is in the place's best time, else "Best Oct–Apr"; null when we don't know. */
export function seasonChip(bestTime: string | null | undefined, month: number): SeasonChip | null {
  const text = bestTime?.trim();
  if (!text) return null;
  if (isGoodInMonth(text, month)) return { good: true, label: "Good now" };
  return { good: false, label: `Best ${text.replace(/\s*-\s*/g, "–")}` };
}
