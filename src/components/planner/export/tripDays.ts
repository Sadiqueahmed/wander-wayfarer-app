/**
 * One list of days for the export: the AI itinerary's days, then the
 * Day-by-Day plan (or a rough drive-per-day outline when there is none).
 */
import { estimateDayCost } from '@/lib/planner/estimateDayCost';
import { tripDayIso } from '@/lib/planner/tripDayDate';
import { hoursMinutes, isHillRoute, ridingMinutes } from '@/lib/planner/ridingTime';

/* ══════════════════════════════════════════════════════
   Auto-generate day plans from route when none exist
   ══════════════════════════════════════════════════════ */
function generateFallbackDays(waypoints: any[], routeData: any) {
  const validWps = waypoints.filter((w: any) => w.lat !== 0 && w.lng !== 0);
  if (validWps.length < 2 || !routeData.distance) return [];

  const totalDistance = routeData.distance;
  const avgDaily = 400;
  const numDays = Math.max(1, Math.ceil(totalDistance / avgDaily));
  const days: any[] = [];

  for (let i = 0; i < numDays; i++) {
    const dayDist = i === numDays - 1 ? totalDistance - i * avgDaily : avgDaily;
    const dayDur = (dayDist / totalDistance) * ridingMinutes(routeData.duration || 0, isHillRoute(waypoints));
    const from = i < validWps.length ? validWps[i] : validWps[validWps.length - 1];
    const to = i + 1 < validWps.length ? validWps[i + 1] : validWps[validWps.length - 1];
    const startDate = new Date(); startDate.setDate(startDate.getDate() + i);

    const items: any[] = [];

    // Morning start
    items.push({ id: `start-${i}`, type: 'note', title: `Start from ${from.name || 'Location'}`, details: 'Check vehicle, fuel up, begin journey', time: '7:00 AM' });

    // Fuel stop
    items.push({ id: `fuel-${i}`, type: 'fuel', title: 'Fuel Stop', details: `Refuel before hill stretch (~${Math.round(dayDist * 0.4)} km mark)`, time: '~9:00 AM', cost: `₹${Math.round(dayDist * 4)}` });

    // Drive leg
    if (to && to.name !== from.name) {
      items.push({ id: `leg-${i}`, type: 'leg', title: `${from.name || 'Start'} → ${to.name || 'Next'}`, details: `Drive ${dayDist.toFixed(0)} km through scenic route`, time: hoursMinutes(dayDur), distanceKm: dayDist, durationMin: dayDur });
    }

    // Food stop
    items.push({ id: `food-${i}`, type: 'food', title: 'Lunch Break', details: 'Local restaurant or dhaba along the route', time: '~12:30 PM', cost: '₹200–₹500' });

    // POI / sightseeing
    items.push({ id: `poi-${i}`, type: 'poi', title: `Explore ${to.name || 'Destination'}`, details: 'Visit local attractions, viewpoints & landmarks', time: '2–3 hours' });

    // Photo spot
    items.push({ id: `photo-${i}`, type: 'photo', title: 'Scenic Viewpoint', details: 'Capture photos at key viewpoints along the route', time: '30 min' });

    // Evening food
    items.push({ id: `dinner-${i}`, type: 'food', title: 'Dinner', details: 'Local cuisine at destination', time: '~7:30 PM', cost: '₹300–₹600' });

    // Hotel / Stay
    items.push({ id: `hotel-${i}`, type: 'lodging', title: `Stay at ${to.name || 'Destination'}`, details: 'Hotel / Guesthouse / Homestay', cost: '₹1,500–₹4,000', time: 'Overnight' });

    days.push({
      id: `day-${i}`,
      date: startDate.toISOString().split('T')[0],
      items,
      summary: { distanceKm: dayDist, durationMin: dayDur, estimatedCost: estimateDayCost(dayDist) },
    });
  }
  return days;
}

/* ══════════════════════════════════════════════════════
   Merge all itinerary data into unified day structure
   ══════════════════════════════════════════════════════ */
export function buildUnifiedDays(dayPlans: any[], aiItinerary: any, waypoints: any[], routeData: any, startDate?: string | null) {
  const unified: any[] = [];

  // AI itinerary days
  if (aiItinerary?.days?.length > 0) {
    aiItinerary.days.forEach((day: any) => {
      unified.push({
        type: 'ai',
        dayNumber: day.day_number,
        location: day.location || '',
        morning: day.morning,
        afternoon: day.afternoon,
        evening: day.evening,
        accommodation: day.accommodation,
        notes: day.notes,
        items: [],
        summary: null,
        date: null,
      });
    });
  }

  // Use existing dayPlans or generate fallback from route
  const plans = dayPlans?.length > 0 ? dayPlans : generateFallbackDays(waypoints, routeData);
  if (plans.length > 0) {
    plans.forEach((dp: any, di: number) => {
      unified.push({
        type: 'manual',
        dayNumber: (aiItinerary?.days?.length || 0) + di + 1,
        date: tripDayIso(dp, di, startDate),
        items: dp.items || [],
        summary: dp.summary,
        location: null,
        morning: null,
        afternoon: null,
        evening: null,
        accommodation: null,
        notes: null,
      });
    });
  }

  return unified;
}
