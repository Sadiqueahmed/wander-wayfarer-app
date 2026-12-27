/**
 * Words for the app's Trip screen (P11.8 B5b, 11-trip mockup): the line under
 * the title and one card per riding day. Pure, so the empty and placeholder
 * cases are unit-tested. Reads only what the rider saved: no made-up days.
 */
import type { DayItem, DayPlan } from "@/types";
import { formatDateRange, formatDistance } from "@/lib/format";
import { stayAtHalt } from "@/lib/townOf";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The first part of a place ("Tawang, Arunachal Pradesh" → "Tawang"). */
const short = (place: string | null | undefined) => (place ?? "").split(",")[0].trim();

/** "20–25 Dec · 1,010 km loop · 2 riders"; null when nothing is set. */
export function tripMeta(trip: {
  start_location?: string | null;
  end_location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  total_distance?: number | null;
  travelers?: number | null;
}): string | null {
  const parts: string[] = [];
  const dates = formatDateRange(trip.start_date, trip.end_date);
  if (dates) parts.push(dates.replace(/ \d{4}/g, ""));
  if (trip.total_distance && trip.total_distance > 0) {
    const loop = !!short(trip.start_location) && short(trip.start_location).toLowerCase() === short(trip.end_location).toLowerCase();
    parts.push(`${formatDistance(trip.total_distance)}${loop ? " loop" : ""}`);
  }
  if (trip.travelers && trip.travelers > 1) parts.push(`${trip.travelers} riders`);
  return parts.length ? parts.join(" · ") : null;
}

export interface DayCard {
  id: string;
  n: number;
  /** "Guwahati → Bhalukpong", or "Day 2" when the day has no ride. */
  title: string;
  /** "Sun 20 Dec · 230 km · about 6 h", only the parts there are. */
  sub: string | null;
  /** Places to see that day (chips), at most four. */
  sights: string[];
  /** The stay the rider picked; null when it's still the planner's "Find accommodation". */
  stay: string | null;
  /** The planner left a stay slot that's still empty. */
  stayOpen: boolean;
}

/** The planner's own filler items (routeDayPlans): not something the rider chose. */
const PLACEHOLDER_STAY = /^find accommodation$/i;
const PLACEHOLDER_SIGHT = /^explore\s/i;

const dayDate = (day: DayPlan, i: number, startDate?: string | null): Date | null => {
  const raw = day.date ?? null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw ?? startDate ?? "");
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (!raw) d.setDate(d.getDate() + i);
  return d;
};

const hoursText = (min: number) => {
  const h = Math.round(min / 60);
  return h >= 1 ? `about ${h} h` : `about ${Math.max(5, Math.round(min / 5) * 5)} min`;
};

export function dayCards(dayPlans: DayPlan[] | null | undefined, startDate?: string | null): DayCard[] {
  return (dayPlans ?? []).map((day, i) => {
    const items: DayItem[] = day.items ?? [];
    const leg = items.find((it) => it.type === "leg");
    const lodging = items.find((it) => it.type === "lodging");
    const date = dayDate(day, i, startDate);
    const km = day.summary?.distanceKm ?? leg?.distanceKm ?? 0;
    const min = day.summary?.durationMin ?? leg?.durationMin ?? 0;

    const sub = [
      date ? `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}` : null,
      km > 0 ? formatDistance(km) : null,
      km > 0 && min > 0 ? hoursText(min) : null,
    ].filter(Boolean);

    const stayTitle = lodging?.title?.trim() ?? "";
    // A night halt the rider put on a homestay in Plan is that night's bed.
    const stay = (stayTitle && !PLACEHOLDER_STAY.test(stayTitle) ? stayTitle : null) ?? stayAtHalt(leg?.title);

    return {
      id: day.id || `day-${i}`,
      n: i + 1,
      title: leg?.title?.trim().replace(/\s+to\s+/i, " → ") || `Day ${i + 1}`,
      sub: sub.length ? sub.join(" · ") : null,
      sights: items
        .filter((it) => (it.type === "poi" || it.type === "photo") && it.title?.trim() && !PLACEHOLDER_SIGHT.test(it.title.trim()))
        .map((it) => it.title.trim())
        .slice(0, 4),
      stay,
      stayOpen: !!lodging && !stay,
    };
  });
}
