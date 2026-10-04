/**
 * Shared domain types for trip planning.
 * Import from `@/types` rather than redeclaring locally.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export type WaypointType = 'start' | 'end' | 'waypoint';

export interface Waypoint extends LatLng {
  id: string;
  /** Provider-specific place id (Google place_id / Mapbox feature id). */
  placeId?: string;
  name: string;
  address?: string;
  type: WaypointType;
}

/** A single turn-by-turn instruction from the routing provider. */
export interface RouteStep {
  name?: string;
  instructions?: string;
  instruction?: string;
  html_instructions?: string;
  distance?: number | { value: number; text?: string };
  duration?: number | { value: number; text?: string };
  maneuver?: {
    instruction?: string;
    type?: string;
    modifier?: string;
    location?: [number, number];
  };
}

export interface RouteData {
  /** Encoded polyline (Google/Mapbox polyline6 depending on provider). */
  polyline?: string;
  /** Total distance in metres. */
  distance?: number;
  /** Total duration in seconds. */
  duration?: number;
  steps?: RouteStep[];
  /** Decoded route geometry. */
  coordinates?: LatLng[];
}

export type POIType = 'fuel' | 'food';

export interface POI extends LatLng {
  id: string;
  name: string;
  type: POIType;
  rating?: number;
  address?: string;
  isOpen?: boolean;
}

export type DayItemType = 'leg' | 'poi' | 'note' | 'lodging' | 'photo';
