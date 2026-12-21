import type { Waypoint } from '@/types';
import { townOf } from '@/lib/townOf';

/** "Guwahati to Tawang" from the route's ends (towns, not street addresses), "Trip to Tawang" with only an end, else "". */
export function routeTitle(waypoints: Waypoint[]): string {
  const name = (type: Waypoint['type']) => {
    const w = waypoints.find((x) => x.type === type && !(x.lat === 0 && x.lng === 0));
    return w ? townOf(w.name.replace(/^night halt:\s*/i, '')) : '';
  };
  const from = name('start');
  const to = name('end');
  if (from && to) return `${from} to ${to}`;
  return to ? `Trip to ${to}` : '';
}

/** The rider's title, or the route's when they haven't typed one. */
export const tripTitle = (title: string, waypoints: Waypoint[]) => title.trim() || routeTitle(waypoints);

/**
 * Before T0.2 Plan named trips by the first part of each address, so some saved titles read
 * "Arunodoi Path Ghoramara Road 17a to Kohima". The rider didn't type those: treat as no title.
 */
export function isOldAutoTitle(title: string, start: string | null | undefined, end: string | null | undefined): boolean {
  const first = (l: string | null | undefined) => (l ?? '').replace(/^night halt:\s*/i, '').split(',')[0].trim();
  const from = first(start);
  const to = first(end);
  if (!to) return false;
  return title.trim() === (from ? `${from} to ${to}` : `Trip to ${to}`);
}
