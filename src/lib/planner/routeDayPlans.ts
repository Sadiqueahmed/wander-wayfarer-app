import type { DayItem, DayPlan, LatLng, Waypoint } from '@/types';
import { haltStops, routeDays } from '@/lib/route-intel/days';
import { parseTripDate } from '@/lib/route-intel/daylight';
import { shortName } from '@/lib/route-intel/landmarks';
import { townOf } from '@/lib/townOf';
import { hoursMinutes } from '@/lib/planner/ridingTime';
import { estimateDayCost } from '@/lib/planner/estimateDayCost';

/** A halt counts as a day's end if it projects within this many km of the break. */
const HALT_MATCH_KM = 0.5;

interface Args {
  waypoints: Waypoint[];
  line: LatLng[] | undefined;
  /** Hill-adjusted total riding minutes (the same figure the route overview uses). */
  totalMin: number | null;
  overnightIds: ReadonlySet<string>;
  /** Trip start date, "YYYY-MM-DD"; today when unset. */
  startDate?: string;
  today?: Date;
}

const isoDay = (d: Date) => d.toISOString().split('T')[0];

/**
 * The Days tab's plan, split exactly like the route overview: the rider's
 * night halts and overnight stops first, then equal days of about 8 hours.
 */
export function buildRouteDayPlans({ waypoints, line, totalMin, overnightIds, startDate, today = new Date() }: Args): DayPlan[] {
  if (!line || line.length < 2) return [];
  const halts = haltStops(waypoints, line, overnightIds);
  const days = routeDays(line, totalMin, halts);
  if (days.length === 0) return [];

  const placed = waypoints.filter((w) => !(w.lat === 0 && w.lng === 0));
  const start = placed.find((w) => w.type === 'start');
  const end = placed.find((w) => w.type === 'end');
  const first = parseTripDate(startDate);
  const base = first ?? new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));

  let fromName = start ? shortName(townOf(start.name)) || 'Start' : 'Start';
  return days.map((d, i) => {
    const last = i === days.length - 1;
    const halt = d.endsAtChosenHalt ? halts.find((h) => Math.abs(h.km - d.endKm) < HALT_MATCH_KM)?.stop : undefined;
    const stop = last ? end : halt;
    const toName = stop ? shortName(stop.name) || 'Destination' : `Overnight near km ${Math.round(d.endKm)}`;
    const at: LatLng = stop ? { lat: stop.lat, lng: stop.lng } : d.end;
    const km = d.endKm - d.startKm;

    const items: DayItem[] = [
      {
        id: `leg-${i}`,
        type: 'leg',
        title: `${fromName} to ${toName}`,
        details: `Ride ${Math.round(km)} km (km ${Math.round(d.startKm)}–${Math.round(d.endKm)})`,
        time: hoursMinutes(d.driveMin),
        distanceKm: km,
        durationMin: d.driveMin,
        lat: at.lat,
        lng: at.lng,
      },
      stop
        ? {
            id: `arrival-${i}`,
            type: 'poi',
            title: `Explore ${toName}`,
            details: 'Visit local attractions and landmarks',
            time: '2-3 hours',
            lat: at.lat,
            lng: at.lng,
          }
        : {
            id: `arrival-${i}`,
            type: 'note',
            title: 'Pick a night halt',
            details: 'A suggested split. Add a stay near here on the Route tab, and the days follow it.',
            lat: at.lat,
            lng: at.lng,
          },
    ];
    items.push({ id: `lodging-${i}`, type: 'lodging', title: 'Find accommodation', details: 'Homestay or guesthouse', cost: '₹2,000 - ₹4,000' });

    fromName = toName;
    return {
      id: `day-${i}`,
      date: isoDay(new Date(base.getTime() + i * 86_400_000)),
      items,
      summary: { distanceKm: km, durationMin: d.driveMin, estimatedCost: estimateDayCost(km) },
    };
  });
}
