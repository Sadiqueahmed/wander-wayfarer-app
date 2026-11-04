import { MAPBOX_TOKEN, isMapboxConfigured } from '@/config/mapbox';
import type { RouteData, RouteStep, LatLng } from '@/types';

export interface MapboxDirectionsStep {
  name: string;
  duration: number; // seconds
  distance: number; // meters
  geometry?: {
    coordinates: [number, number][];
  };
  maneuver: {
    instruction: string;
    type: string;
    modifier?: string;
    location: [number, number];
  };
}

export interface MapboxDirectionsLeg {
  distance: number;
  duration: number;
  summary: string;
  steps: MapboxDirectionsStep[];
}

export interface MapboxDirectionsRoute {
  distance: number; // meters
  duration: number; // seconds
  geometry: {
    type: 'LineString';
    coordinates: [number, number][]; // [lng, lat]
  };
  legs: MapboxDirectionsLeg[];
}

function toRouteData(route: MapboxDirectionsRoute): RouteData {
  const routeCoords: LatLng[] = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  const allSteps: RouteStep[] = route.legs.flatMap((leg) =>
    leg.steps.map((s) => ({
      name: s.name,
      instructions: s.maneuver.instruction,
      instruction: s.maneuver.instruction,
      distance: s.distance,
      duration: s.duration,
      maneuver: s.maneuver,
    }))
  );
  // Major roads, e.g. "NH27, NH13" — de-duplicated across legs.
  const roads = Array.from(
    new Set(route.legs.flatMap((l) => l.summary.split(",").map((r) => r.trim()).filter(Boolean)))
  );
  return {
    distance: route.distance / 1000, // meters -> km
    duration: route.duration / 60, // seconds -> minutes
    coordinates: routeCoords,
    steps: allSteps,
    summary: roads.join(", "),
  };
}

/**
 * Calculates driving routes through a list of waypoints using the Mapbox
 * Directions API. Returns the recommended route first, followed by up to two
 * alternatives. Mapbox only offers alternatives when there are no
 * intermediate stops (exactly 2 coordinates).
 * @param coordinates Array of [lng, lat] coordinates in travel order.
 */
export async function getRouteOptions(
  coordinates: [number, number][],
  options?: {
    profile?: 'driving' | 'walking' | 'cycling';
    overview?: 'full' | 'simplified';
  }
): Promise<RouteData[]> {
  if (coordinates.length < 2) return [];

  if (!isMapboxConfigured) {
    console.warn('[Mapbox] Token not configured. Directions request aborted.');
    return [];
  }

  const profile = options?.profile ?? 'driving';
  const overview = options?.overview ?? 'full';

  // Format: lng,lat;lng,lat;...
  const coordsParam = coordinates.map(([lng, lat]) => `${lng},${lat}`).join(';');
  const url = new URL(`https://api.mapbox.com/directions/v5/mapbox/${profile}/${coordsParam}`);
  url.searchParams.set('access_token', MAPBOX_TOKEN);
  url.searchParams.set('geometries', 'geojson');
  url.searchParams.set('overview', overview);
  url.searchParams.set('steps', 'true');
  if (coordinates.length === 2) url.searchParams.set('alternatives', 'true');

  try {
    const res = await fetch(url.toString());
    if (!res.ok) {
      const errText = await res.text();
      console.error('[Mapbox Directions] API error:', res.status, errText);
      return [];
    }
    const data = await res.json();
    const routes: MapboxDirectionsRoute[] = data.routes ?? [];
    return routes.map(toRouteData);
  } catch (err) {
    console.error('[Mapbox Directions] Network error:', err);
    return [];
  }
}

/** Single best route (kept for existing callers). */
export async function getDirections(
  coordinates: [number, number][],
  options?: {
    profile?: 'driving' | 'walking' | 'cycling';
    overview?: 'full' | 'simplified';
  }
): Promise<RouteData | null> {
  const routes = await getRouteOptions(coordinates, options);
  return routes[0] ?? null;
}
