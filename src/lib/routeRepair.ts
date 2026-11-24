/**
 * R2.3: a ride follows the road, never a straight line.
 *
 * Trips saved by the old planner hold only their start and end as the route
 * ("Zemithang", found on the owner's test ride 2026-11-24). Before such a trip
 * becomes a group ride or a convoy route, the road through its stops is
 * planned again and saved on the trip, so the planner shows it too.
 */
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { getRouteOptions } from "@/lib/mapbox/directions";
import { isSketchRoute, stopsInOrder } from "@/lib/liveRide";
import type { LatLng, RouteData } from "@/types";

export const ROUTE_REFRESH_ERROR = "This trip's route needs refreshing. Open it in the planner with signal, then try again.";

/** Same code as the server's refusal, so liveRideErrorMessage shows the text. */
const refreshError = () => Object.assign(new Error(ROUTE_REFRESH_ERROR), { code: "22023" });

/** The road through these points in order, or null when it can't be planned (no signal, no road). */
export async function planRoadLine(points: readonly LatLng[]): Promise<RouteData | null> {
  if (points.length < 2) return null;
  const routes = await getRouteOptions(points.map((p) => [p.lng, p.lat] as [number, number]));
  const best = routes[0];
  return best && !isSketchRoute(best.coordinates) ? best : null;
}

type TripRow = { trip_data: { routeData?: RouteData; waypoints?: Array<LatLng & { type?: string }> } & Record<string, unknown> };

/**
 * Makes sure the saved trip's route follows the road. A trip that already
 * does is left alone (one small read); a sketch is re-planned and saved.
 * Throws ROUTE_REFRESH_ERROR when it can't be fixed right now.
 */
export async function ensureTripRoadLine(tripId: string): Promise<void> {
  const { data, error } = await supabase.from("trips").select("trip_data").eq("id", tripId).maybeSingle();
  if (error) throw error;
  const trip = data as unknown as TripRow | null;
  if (!trip?.trip_data) return; // The server says "Trip not found".
  const waypoints = stopsInOrder(trip.trip_data.waypoints ?? []);
  const coords = trip.trip_data.routeData?.coordinates;
  if (!isSketchRoute(coords, waypoints.length)) return;

  // The stops, or the sketch's own points when the trip has no usable stops.
  const through = waypoints.length >= 2 ? waypoints : coords ?? [];
  const road = await planRoadLine(through.map((p) => ({ lat: p.lat, lng: p.lng })));
  if (!road) throw refreshError();

  const trip_data = { ...trip.trip_data, routeData: road } as unknown as Json;
  const { error: saveError } = await supabase
    .from("trips")
    .update({ trip_data, total_distance: road.distance ?? 0 })
    .eq("id", tripId);
  if (saveError) throw refreshError();
}
