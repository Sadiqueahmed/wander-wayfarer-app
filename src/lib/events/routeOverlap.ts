/**
 * Smart Route Event Detection: festivals whose dates overlap the trip and whose
 * venue (or region) the route passes through.
 */
import type { LatLng, TripData } from "@/types";
import type { NortheastEvent } from "@/types/event";
import { projectOntoRoute } from "@/lib/geo/corridor";
import { daysBetween } from "./lifecycle";
import { parseTripDate } from "@/lib/route-intel/daylight";
import { MAX_DRIVE_HOURS } from "@/lib/route-intel/days";

export interface RouteEventHit {
  event: NortheastEvent;
  /** Distance from the route to the venue / region centre, km. */
  distanceKm: number;
  /** Trip day (1-based) on which the festival starts or is already running. */
  tripDay: number;
  /** Festival overlaps the whole trip vs. only part of it. */
  coversWholeTrip: boolean;
}

/**
 * @param tripStart "YYYY-MM-DD"
 * @param tripEnd   "YYYY-MM-DD" (inclusive)
 */
export function eventsOnRoute(
  events: NortheastEvent[],
  route: LatLng[],
  tripStart: string,
  tripEnd: string,
): RouteEventHit[] {
  if (route.length < 2 || tripEnd < tripStart) return [];
  const hits: RouteEventHit[] = [];
  for (const e of events) {
    if (!e.is_published || e.latitude == null || e.longitude == null) continue;
    // Date overlap (inclusive ranges).
    if (e.end_date < tripStart || e.start_date > tripEnd) continue;
    const proj = projectOntoRoute({ lat: e.latitude, lng: e.longitude }, route);
    if (!proj || proj.distanceKm > e.match_radius_km) continue;
    const firstDay = e.start_date > tripStart ? e.start_date : tripStart;
    hits.push({
      event: e,
      distanceKm: proj.distanceKm,
      tripDay: daysBetween(tripStart, firstDay) + 1,
      coversWholeTrip: e.start_date <= tripStart && e.end_date >= tripEnd,
    });
  }
  return hits.sort((a, b) => a.tripDay - b.tripDay || a.distanceKm - b.distanceKm);
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Trip window: explicit dates, else start + estimated driving days. */
export function tripWindow(tripData: TripData, durationMin: number | null): { start: string; end: string } | null {
  const start = parseTripDate(tripData.startDate);
  if (!start) return null;
  const end = parseTripDate(tripData.endDate);
  if (end && end >= start) return { start: iso(start), end: iso(end) };
  const days = durationMin ? Math.max(1, Math.ceil(durationMin / (MAX_DRIVE_HOURS * 60))) : 1;
  return { start: iso(start), end: iso(new Date(start.getTime() + (days - 1) * 86_400_000)) };
}

