import type { Waypoint } from '@/types';
import { shortName } from '@/lib/route-intel/landmarks';

/** "Guwahati to Tawang" from the route's ends, "Trip to Tawang" with only an end, else "". */
export function routeTitle(waypoints: Waypoint[]): string {
  const name = (type: Waypoint['type']) => {
    const w = waypoints.find((x) => x.type === type && !(x.lat === 0 && x.lng === 0));
    return w ? shortName(w.name) : '';
  };
  const from = name('start');
  const to = name('end');
  if (from && to) return `${from} to ${to}`;
  return to ? `Trip to ${to}` : '';
}

/** The rider's title, or the route's when they haven't typed one. */
export const tripTitle = (title: string, waypoints: Waypoint[]) => title.trim() || routeTitle(waypoints);
