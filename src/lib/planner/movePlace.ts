import type { Waypoint } from "@/types";

/**
 * The route list is fixed slots: first is always the start, last the end, the
 * rest stops. Moving a place moves its details (name, address, coords, place
 * id) between slots; each slot keeps its own id and type, so markers and the
 * rest of the planner see the same shape as before.
 */

type Place = Pick<Waypoint, "name" | "address" | "lat" | "lng" | "placeId">;

const placeOf = ({ name, address, lat, lng, placeId }: Waypoint): Place => ({ name, address, lat, lng, placeId });

const fill = (slots: Waypoint[], places: Place[]): Waypoint[] =>
  slots.map((slot, i) => ({ ...slot, ...places[i] }));

/** Move the place at `from` to `to`; the others shift to make room. */
export function movePlace(waypoints: Waypoint[], from: number, to: number): Waypoint[] {
  if (from === to || from < 0 || to < 0 || from >= waypoints.length || to >= waypoints.length) return waypoints;
  const places = waypoints.map(placeOf);
  const [moved] = places.splice(from, 1);
  places.splice(to, 0, moved);
  return fill(waypoints, places);
}

/** Ride it the other way: the end becomes the start and the stops run backwards. */
export function reverseRoute(waypoints: Waypoint[]): Waypoint[] {
  return fill(waypoints, waypoints.map(placeOf).reverse());
}
