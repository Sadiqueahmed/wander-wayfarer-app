/**
 * Shared domain types for trip planning.
 * Import from `@/types` rather than redeclaring locally.
 */

import type { User } from '@supabase/supabase-js';

/* ------------------------------------------------------------------ */
/*  Geo primitives                                                     */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/*  Route                                                              */
/* ------------------------------------------------------------------ */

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
  /** Total distance in kilometres. */
  distance?: number;
  /** Total duration in minutes. */
  duration?: number;
  steps?: RouteStep[];
  /** Decoded route geometry. */
  coordinates?: LatLng[];
  /** Major roads used, e.g. "NH27, NH13". */
  summary?: string;
  /** Toll booths the route passes, in route order (RR3b, from Mapbox). */
  tolls?: TollPoint[];
  /** The stops it was worked out for (lib/planner/routeKey), so a saved route is reused, not asked for again. */
  stopsKey?: string;
}

/** A toll booth on a route. `name` when the map has one. */
export interface TollPoint extends LatLng {
  name?: string;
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

/* ------------------------------------------------------------------ */
/*  Day-by-day itinerary                                               */
/* ------------------------------------------------------------------ */

export type DayItemType = 'leg' | 'poi' | 'note' | 'lodging' | 'photo' | 'fuel' | 'food' | 'rest';

export interface DayItem {
  id: string;
  type: DayItemType;
  title: string;
  details?: string;
  time?: string;
  cost?: string;
  lat?: number;
  lng?: number;
  distanceKm?: number;
  durationMin?: number;
}

export interface DayPlan {
  id: string;
  date?: string;
  items: DayItem[];
  summary: {
    distanceKm: number;
    durationMin: number;
    estimatedCost: number;
  };
}

/* ------------------------------------------------------------------ */
/*  Trip data (client-side form state)                                 */
/* ------------------------------------------------------------------ */

export interface TripData {
  title: string;
  description: string;
  startLocation: string;
  endLocation: string;
  startDate: string;
  endDate: string;
  travelers: number;
  budget: number;
  vehicleType: string;
  fuelType: string;
  mileage: number;
  fuelPrice: number;
}

export const DEFAULT_TRIP_DATA: TripData = {
  // Empty: the planner shows the route ("Guwahati to Tawang") until the rider names it.
  title: '',
  description: '',
  startLocation: '',
  endLocation: '',
  startDate: '',
  endDate: '',
  // 0 / '' = not set (R1.32): nothing pre-filled as if the rider chose it.
  // The fuel estimate falls back to typical values (lib/planner/tripDefaults.ts).
  travelers: 0,
  budget: 0,
  vehicleType: '',
  fuelType: 'petrol',
  mileage: 0,
  fuelPrice: 0,
};

/* ------------------------------------------------------------------ */
/*  AI response types                                                  */
/* ------------------------------------------------------------------ */

/** A single activity block (morning/afternoon/evening) in the AI itinerary. */
export interface AIActivityBlock {
  activity: string;
  time?: string;
  cost?: number;
}

/** A single day in the AI-generated itinerary. */
export interface AIItineraryDay {
  day_number?: number;
  date?: string;
  location?: string;
  morning?: AIActivityBlock;
  afternoon?: AIActivityBlock;
  evening?: AIActivityBlock;
  accommodation?: { suggestion?: string; estimated_cost?: number };
  food?: { suggestion?: string; estimated_cost?: number };
  drive_distance_km?: number;
  drive_time_hours?: number;
  road_note?: string;
  permit_note?: string;
  fuel_note?: string;
  connectivity_note?: string;
  warning?: string;
  notes?: string;
  daily_total?: number;
}

/** Full AI itinerary response (streamed or complete). */
export interface AIItinerary {
  days: AIItineraryDay[];
  total_estimated_cost?: number;
  tips?: string[];
}

/** A single destination recommendation from the AI. */
export interface AIRecommendation {
  name: string;
  location: string;
  state: string;
  description: string;
  why_recommended?: string;
  match_score?: number;
  best_time_to_visit?: string;
  estimated_cost_per_day?: number;
  best_for?: string[];
  permit_required?: boolean;
  discovery_status?: 'popular' | 'hidden_gem' | 'off_the_map';
}

/** Full AI recommendations response. */
export interface AIRecommendations {
  recommendations: AIRecommendation[];
  overall_tips?: string[];
}

/** Budget category breakdown. */
export interface AIBudgetCategory {
  total: number;
  details?: string;
  per_day?: number;
}

/** Full AI budget breakdown response. */
export interface AIBudget {
  total_estimated_cost: number;
  categories?: {
    accommodation?: AIBudgetCategory;
    food?: AIBudgetCategory;
    fuel?: AIBudgetCategory;
    /** RR3b: set from the app's own toll figure, never the AI's guess. */
    tolls?: AIBudgetCategory & { plazas?: number };
    activities?: AIBudgetCategory;
    permits?: AIBudgetCategory;
    miscellaneous?: AIBudgetCategory;
  };
  tips?: string[];
  daily_average?: number;
}

/* ------------------------------------------------------------------ */
/*  Trip DB row (Supabase `trips` table)                               */
/* ------------------------------------------------------------------ */

export interface TripDataPayload {
  waypoints: Waypoint[];
  routeData: RouteData;
  dayPlans: DayPlan[];
}

export interface Trip {
  id: string;
  user_id: string;
  title: string;
  description?: string | null;
  start_location: string;
  end_location: string;
  start_date?: string | null;
  end_date?: string | null;
  travelers: number;
  budget?: number | null;
  vehicle_type?: string | null;
  fuel_type?: string | null;
  mileage?: number | null;
  fuel_price?: number | null;
  total_distance?: number | null;
  estimated_fuel_cost?: number | null;
  status: string;
  is_public: boolean;
  /** Set once the trip has a share link (P4.5); the link works only while is_public. */
  share_slug?: string | null;
  /** Path of the link-preview image in the trip-share bucket. */
  share_image?: string | null;
  trip_data?: TripDataPayload | null;
  created_at: string;
  updated_at: string;
  /** Populated when fetched with join: `.select('*, waypoints (*)')` */
  waypoints?: DBWaypoint[];
}

/** DB row from `waypoints` table. */
export interface DBWaypoint {
  id: string;
  trip_id: string;
  name: string;
  description?: string | null;
  coordinates?: LatLng | [number, number] | null;
  address?: string | null;
  stop_order: number;
  estimated_time?: string | null;
  estimated_cost?: string | null;
  waypoint_type: string;
  created_at: string;
}

/* ------------------------------------------------------------------ */
/*  Re-export the auth user type for convenience                       */
/* ------------------------------------------------------------------ */

export type { User };
