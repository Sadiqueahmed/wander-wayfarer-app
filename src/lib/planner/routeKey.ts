import type { Waypoint } from '@/types';

/**
 * The placed stops a route was worked out for, in riding order: start, stops on the way, end.
 * Kept on the route (RouteData.stopsKey) so Plan can reuse a saved route instead of asking
 * Mapbox again when the stops haven't moved. "" until both ends are placed.
 */
export function routeStopsKey(waypoints: Waypoint[]): string {
  const placed = waypoints.filter((w) => w.lat !== 0 && w.lng !== 0);
  const start = placed.find((w) => w.type === 'start');
  const end = placed.find((w) => w.type === 'end');
  if (!start || !end) return '';
  const ordered = [start, ...placed.filter((w) => w.type === 'waypoint'), end];
  return ordered.map((w) => `${w.lng.toFixed(5)},${w.lat.toFixed(5)}`).join(';');
}
