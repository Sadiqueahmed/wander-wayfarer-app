/**
 * R2.4: Fuel and Dhaba inside Ride Mode. The places ahead, and where a place
 * goes when the leader adds it to the group's route. Pure, so it's tested.
 */
import { projectOntoRoute } from "@/lib/geo/corridor";
import type { LiveStop } from "@/lib/liveRide";
import type { LatLng } from "@/types";

export type FinderKind = "fuel" | "food";

/** A pump or a place to eat, as Ride Mode lists it and pins it on the Fuel / Dhaba map. */
export interface RidePlace {
  /** "osm:node/1", "hp:<uuid>"… unique in one list. */
  id: string;
  kind: FinderKind;
  name: string;
  /** "Dhaba", "Restaurant", "Verified"… */
  detail: string | null;
  lat: number;
  lng: number;
  /** Km ahead (along the road on a route), or null for a place we only know the spot of. */
  km: number | null;
}

/** Mapbox plans through at most 25 points. */
export const MAX_RIDE_STOPS = 25;

/** Rounded like the route, so the push link and the stop match. */
export const placeKey = (p: LatLng) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;

/** "?stop=26.1,91.7" from a "suggests a stop" push, or null. */
export function parseStopParam(v: string | null): LatLng | null {
  const m = v?.match(/^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export class StopError extends Error {}

/**
 * The ride's stops with `place` inserted where it falls along the route,
 * never before the start or after the destination, and the regroup indexes
 * shifted to match. With no stops of its own, the ride's start and end
 * become stops.
 */
export function insertStop(
  stops: readonly LiveStop[],
  regroup: readonly number[],
  route: readonly LatLng[],
  place: LiveStop,
): { stops: LiveStop[]; regroup: number[]; index: number } {
  const base: LiveStop[] =
    stops.length >= 2
      ? [...stops]
      : route.length >= 2
        ? [
            { name: "Start", ...route[0] },
            { name: "Destination", ...route[route.length - 1] },
          ]
        : [];
  if (base.length < 2) throw new StopError("This ride has no route to add a stop to.");
  if (base.length >= MAX_RIDE_STOPS) throw new StopError(`A ride can have at most ${MAX_RIDE_STOPS} stops.`);
  if (base.some((s) => placeKey(s) === placeKey(place))) throw new StopError("That place is already a stop.");

  const line = [...route];
  const along = (p: LatLng) => projectOntoRoute(p, line)?.alongKm ?? 0;
  const at = along(place);
  let index = base.length - 1; // Before the destination, at the latest.
  for (let i = 1; i < base.length - 1; i++) {
    if (along(base[i]) > at) {
      index = i;
      break;
    }
  }
  const next = [...base.slice(0, index), { name: place.name, lat: place.lat, lng: place.lng }, ...base.slice(index)];
  // Regroup points point into the ride's own stops; with none, there were none.
  const shifted = stops.length >= 2 ? regroup.map((i) => (i >= index ? i + 1 : i)) : [];
  return { stops: next, regroup: shifted, index };
}

/** "12 km ahead" / "here" / "" for places with no distance. */
export function placeKmText(km: number | null): string {
  if (km === null) return "";
  if (km < 0.5) return "here";
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}
