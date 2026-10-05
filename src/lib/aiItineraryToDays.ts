// Converts AI-generated itinerary days into the DayByDay plan shape so the AI
// output flows into the editable itinerary, autosave, PDF and share paths.

export interface DayItem {
  id: string;
  type: 'leg' | 'poi' | 'note' | 'lodging' | 'photo' | 'fuel' | 'food';
  title: string;
  details?: string;
  time?: string;
  cost?: string;
  distanceKm?: number;
  durationMin?: number;
}

export interface DayPlan {
  id: string;
  date?: string;
  items: DayItem[];
  summary: { distanceKm: number; durationMin: number; estimatedCost: number };
}

const money = (v: any) => (typeof v === 'number' && v > 0 ? `₹${Math.round(v).toLocaleString('en-IN')}` : undefined);

export function aiItineraryToDays(aiDays: any[]): DayPlan[] {
  if (!Array.isArray(aiDays)) return [];

  return aiDays.map((day, i) => {
    const items: DayItem[] = [];
    const push = (item: DayItem) => {
      if (item.title) items.push(item);
    };

    if (day.drive_distance_km) {
      push({
        id: `ai-leg-${i}`,
        type: 'leg',
        title: `Drive to ${day.location || 'next stop'}`,
        details: `${Math.round(day.drive_distance_km)} km${day.road_note ? ` — ${day.road_note}` : ''}`,
        time: day.drive_time_hours ? `${Number(day.drive_time_hours).toFixed(1)}h` : undefined,
        distanceKm: Number(day.drive_distance_km) || 0,
        durationMin: day.drive_time_hours ? Number(day.drive_time_hours) * 60 : 0,
      });
    }

    (['morning', 'afternoon', 'evening'] as const).forEach((slot) => {
      const block = day[slot];
      if (!block?.activity) return;
      push({
        id: `ai-${slot}-${i}`,
        type: 'poi',
        title: block.activity,
        details: slot.charAt(0).toUpperCase() + slot.slice(1),
        time: block.time,
        cost: money(block.cost),
      });
    });

    if (day.food?.suggestion) {
      push({
        id: `ai-food-${i}`,
        type: 'food',
        title: day.food.suggestion,
        details: 'Food suggestion',
        cost: money(day.food.estimated_cost),
      });
    }

    if (day.accommodation?.suggestion) {
      push({
        id: `ai-stay-${i}`,
        type: 'lodging',
        title: day.accommodation.suggestion,
        details: 'Stay suggestion',
        cost: money(day.accommodation.estimated_cost),
      });
    }

    [
      ['permit', day.permit_note],
      ['fuel', day.fuel_note],
      ['network', day.connectivity_note],
      ['warning', day.warning],
      ['notes', day.notes],
    ].forEach(([label, value], ni) => {
      if (!value) return;
      push({
        id: `ai-note-${i}-${ni}`,
        type: label === 'fuel' ? 'fuel' : 'note',
        title: String(value),
        details: String(label).toUpperCase(),
      });
    });

    return {
      id: `ai-day-${i}`,
      date: day.date,
      items,
      summary: {
        distanceKm: Number(day.drive_distance_km) || 0,
        durationMin: day.drive_time_hours ? Number(day.drive_time_hours) * 60 : 0,
        estimatedCost: Number(day.daily_total) || 0,
      },
    };
  });
}

/** Split one day's items into two days (used by the Co-Pilot "split day" action). */
export function splitDayPlan(days: DayPlan[], dayNumber: number): DayPlan[] {
  const idx = dayNumber - 1;
  if (idx < 0 || idx >= days.length) return days;
  const target = days[idx];
  if (target.items.length < 2) return days;

  const mid = Math.ceil(target.items.length / 2);
  const first: DayPlan = {
    ...target,
    id: `${target.id}-a`,
    items: target.items.slice(0, mid),
    summary: {
      distanceKm: target.summary.distanceKm / 2,
      durationMin: target.summary.durationMin / 2,
      estimatedCost: target.summary.estimatedCost / 2,
    },
  };
  const second: DayPlan = {
    ...target,
    id: `${target.id}-b`,
    date: undefined,
    items: target.items.slice(mid),
    summary: { ...first.summary },
  };

  return [...days.slice(0, idx), first, second, ...days.slice(idx + 1)];
}
