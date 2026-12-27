/**
 * The road (trip system T2b, v3 board 1): the whole trip as one picture.
 * Each saved riding day becomes a stretch of the route's elevation profile,
 * with its highest pass, riding time against daylight, the warnings worth
 * reading the night before, and tonight's bed.
 *
 * Pure: the profile and the passes come in from the caller (Open-Meteo terrain
 * + gazetteer, the same ones Plan's route overview uses), so every case is
 * unit-tested. Reads only what the rider saved; nothing is made up. With no
 * profile (no route line, offline) the days still get their daylight and bed.
 */
import type { DayItem, DayPlan, LatLng } from "@/types";
import type { ProfilePoint } from "@/lib/route-intel/elevation";
import { elevationAt, type Landmark } from "@/lib/route-intel/landmarks";
import { EARLY_START_MIN, MOUNTAIN_CUTOFF_MIN, MOUNTAIN_DAY_ELEV_M, SUNSET_BUFFER_MIN, sunTimesIST } from "@/lib/route-intel/daylight";
import { SLEEP_THRESHOLD_M } from "@/lib/route-intel/ams";
import { NORTHEAST_GAZETTEER } from "@/lib/mapbox/northeast-gazetteer";
import { haversineKm } from "@/lib/geo/corridor";
import { isStreety, stayAtHalt, townOf } from "@/lib/townOf";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Riders here leave at about 8; earlier only when the day needs it. */
export const USUAL_LEAVE_MIN = 8 * 60;
/** A pass this high can shut after snow. */
export const SNOW_PASS_M = 3500;
/** Months (1–12) when snow can shut a high pass. */
const SNOW_MONTHS = new Set([11, 12, 1, 2, 3, 4]);

const PLACEHOLDER_STAY = /^find accommodation$/i;
const PLACEHOLDER_SIGHT = /^explore\s/i;

export interface RoadLight {
  /** Minutes after midnight, IST. */
  leaveMin: number;
  arriveMin: number;
  sunriseMin: number;
  sunsetMin: number;
  /** Be in by this: before sunset, and by 4:30 pm on a mountain day. */
  arriveByMin: number;
  /** Daylight left after you arrive; negative when you ride into the dark. */
  spareMin: number;
}

export interface RoadWarning {
  kind: "dark" | "late" | "early" | "snow" | "altitude";
  text: string;
}

export interface RoadDay {
  id: string;
  /** Day number, 1-based. */
  n: number;
  /** "Guwahati → Dirang"; "Rest day" when there's no ride. */
  title: string;
  /** "Thu 4 Feb", when the trip has dates. */
  dateLabel: string | null;
  km: number;
  rideMin: number;
  rest: boolean;
  /** Where the day sits on the profile, km along the whole route (null without a profile). */
  fromKm: number | null;
  toKm: number | null;
  /** The highest point of the day's ride, from the terrain profile. */
  topM: number | null;
  /** Named passes the day crosses, highest first. */
  passes: Array<{ name: string; elevM: number; alongKm: number }>;
  /** Places to see that day, at most four (not the planner's "Explore …" filler). */
  sights: string[];
  /** The stay the rider picked; null when none yet. */
  bed: string | null;
  /** The bed is the night halt itself (a homestay picked as the halt in Plan), not a booking. */
  bedFromHalt: boolean;
  /** The town to search Stays in when there's no bed yet; null when Plan split the day itself. */
  bedTown: string | null;
  /** A night still to find (not the last day: that one ends at home or the destination). */
  bedOpen: boolean;
  /** Height of tonight's bed, m (from the profile). */
  bedM: number | null;
  light: RoadLight | null;
  warnings: RoadWarning[];
}

export interface TripRoad {
  days: RoadDay[];
  totalKm: number;
  /** The trip's highest point and what it is. */
  top: { elevM: number; name: string | null } | null;
  /** Nights still without a bed. */
  openNights: number;
}

interface Args {
  dayPlans: DayPlan[] | null | undefined;
  startDate?: string | null;
  profile?: ProfilePoint[] | null;
  /** Passes along the route (rideLandmarks), kind "pass" only are used. */
  landmarks?: Landmark[];
  /** The trip's saved start/end (full addresses), for a town when a day is named after a street. */
  startLocation?: string | null;
  endLocation?: string | null;
}

/**
 * A day's calendar date at UTC midnight (what sunTimesIST reads). The trip start
 * wins: Plan stamps each day's own date once and doesn't move it when the trip's
 * dates change, so a day's date is only used when the trip has none.
 */
function dayDate(day: DayPlan, i: number, startDate?: string | null): Date | null {
  const fromStart = /^(\d{4})-(\d{2})-(\d{2})/.exec(startDate ?? "");
  const m = fromStart ?? /^(\d{4})-(\d{2})-(\d{2})/.exec(day.date ?? "");
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + (fromStart ? i : 0)));
}

/**
 * "Guwahati → Kaziranga" from a leg titled "Arunodoi Path Ghoramara Road 17a to Kaziranga":
 * the trip's first and last ends get their town when the saved name is a street.
 */
function dayTitle(raw: string, first: boolean, last: boolean, start?: string | null, end?: string | null): string {
  const parts = raw.split(/\s+to\s+/i);
  if (parts.length === 2) {
    let [from, to] = parts;
    if (first && start && isStreety(from)) from = townOf(start);
    if (last && end && isStreety(to)) to = townOf(end);
    return `${from} → ${to}`;
  }
  return raw;
}

/** "8:00 am" */
export function clock(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`;
}

/** "39 min after dark", "2 h of light spare": exact minutes under an hour, so it matches the times above it. */
export function spareLabel(spareMin: number): string {
  const a = Math.abs(Math.round(spareMin));
  const t = a < 60 ? `${a} min` : span(a);
  return spareMin > 0 ? `${t} of light spare` : `${t} after dark`;
}

/** "3 h", "1 h 30 min", "40 min" */
export function span(min: number): string {
  const m = Math.max(0, Math.round(min / 10) * 10);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  return r ? `${h} h ${r} min` : `${h} h`;
}

/**
 * A named pass's height: the known one (gazetteer, feet) when we have it, since
 * the ~5 km terrain samples shave the top off a narrow pass (Sela reads ~4,050 m,
 * is 4,170 m) and riders know these numbers. Else the profile's own.
 */
export function passHeight(l: Pick<Landmark, "name" | "elevM">): number {
  const known = NORTHEAST_GAZETTEER.find((g) => g.type === "pass" && g.name === l.name)?.altitude;
  return known ? Math.max(l.elevM, Math.floor((known * 0.3048) / 10) * 10) : l.elevM;
}

const metres = (m: number) => `${(Math.round(m / 10) * 10).toLocaleString("en-IN")} m`;

/**
 * When to leave and when you're in: 8 am as usual, earlier if that's what it
 * takes to be in on time, never before first light.
 */
export function dayLight(date: Date, at: LatLng, rideMin: number, mountain: boolean): RoadLight | null {
  const sun = sunTimesIST(date, at);
  if (!sun || rideMin <= 0) return null;
  const beforeSunset = sun.sunsetMin - SUNSET_BUFFER_MIN;
  const arriveByMin = mountain ? Math.min(MOUNTAIN_CUTOFF_MIN, beforeSunset) : beforeSunset;
  const latest = arriveByMin - rideMin;
  // On the clock in 5-minute steps: rounded down, so leaving then still gets you in on time.
  const leaveMin = Math.max(Math.ceil(sun.sunriseMin / 5) * 5, Math.floor(Math.min(USUAL_LEAVE_MIN, latest) / 5) * 5);
  const arriveMin = leaveMin + rideMin;
  return { leaveMin, arriveMin, sunriseMin: sun.sunriseMin, sunsetMin: sun.sunsetMin, arriveByMin, spareMin: sun.sunsetMin - arriveMin };
}

function warningsFor(d: Pick<RoadDay, "light" | "passes" | "bedM" | "rest" | "topM">, month: number | null): RoadWarning[] {
  const out: RoadWarning[] = [];
  const l = d.light;
  if (l) {
    if (l.arriveMin > l.sunsetMin) {
      out.push({
        kind: "dark",
        text: `This ride runs past dark: sunset is ${clock(l.sunsetMin)}, you'd be in about ${clock(l.arriveMin)}. Split the day in Plan.`,
      });
    } else if (l.arriveMin > l.arriveByMin) {
      out.push({ kind: "late", text: `In by ${clock(l.arriveByMin)} on hill roads: they go dark early. Leave at first light.` });
    } else if (l.leaveMin < EARLY_START_MIN) {
      out.push({ kind: "early", text: `Early start: leave by ${clock(l.leaveMin)} to be in by ${clock(l.arriveByMin)}.` });
    }
  }
  // A named pass when we know it; else the day's own top (a pass crossed twice on an
  // out-and-back is named once, and the ride back needs the warning just as much).
  const high = d.passes.find((p) => p.elevM >= SNOW_PASS_M);
  const name = high ? high.name : d.topM != null && d.topM >= SNOW_PASS_M ? `The road over ${metres(d.topM)}` : null;
  if (name && month != null && SNOW_MONTHS.has(month)) {
    out.push({ kind: "snow", text: `${name} can close after snow. Ask locally the evening before, and cross before noon.` });
  }
  if (!d.rest && d.bedM != null && d.bedM >= SLEEP_THRESHOLD_M) {
    out.push({ kind: "altitude", text: `You sleep at about ${metres(d.bedM)}. Go easy tonight, drink water; headache or breathless means go lower.` });
  }
  return out;
}

/** A day's end this close to the road counts as on it. */
const END_NEAR_KM = 8;

/**
 * Where a day ends on the profile: walking on from where it began, the first
 * time the road comes near its end point (the bottom of that approach). Walking
 * forward matters: an out-and-back passes Dirang twice. Null when the road never
 * comes near, then the caller falls back on the saved km.
 */
export function endOnProfile(profile: ProfilePoint[], fromKm: number, at: LatLng): number | null {
  const spacing = profile.length > 1 ? profile[profile.length - 1].alongKm / (profile.length - 1) : 0;
  const near = Math.min(15, Math.max(END_NEAR_KM, spacing * 1.5));
  let best: { km: number; d: number } | null = null;
  for (const p of profile) {
    if (p.alongKm <= fromKm + 1) continue;
    const d = haversineKm(p, at);
    if (best) {
      if (d < best.d) best = { km: p.alongKm, d };
      else if (d > best.d + spacing) break;
    } else if (d <= near) {
      best = { km: p.alongKm, d };
    }
  }
  return best ? best.km : null;
}

export function tripRoad({ dayPlans, startDate, profile, landmarks = [], startLocation, endLocation }: Args): TripRoad {
  const plans = dayPlans ?? [];
  const prof = profile && profile.length >= 2 ? profile : null;
  const profKm = prof ? prof[prof.length - 1].alongKm : 0;

  const legs = plans.map((day) => {
    const items: DayItem[] = day.items ?? [];
    const leg = items.find((it) => it.type === "leg");
    return {
      leg,
      lodging: items.find((it) => it.type === "lodging"),
      km: day.summary?.distanceKm || leg?.distanceKm || 0,
      min: day.summary?.durationMin || leg?.durationMin || 0,
    };
  });
  const savedKm = legs.reduce((s, l) => s + l.km, 0);
  // The days' km and the profile's length come from different sources; stretch the days onto the profile.
  const scale = prof && savedKm > 0 ? profKm / savedKm : 1;
  const passes = landmarks.filter((l) => l.kind === "pass").map((l) => ({ ...l, elevM: passHeight(l) }));

  let cursor = 0;
  const lastRide = legs.map((l) => l.km > 0).lastIndexOf(true);
  const days: RoadDay[] = plans.map((day, i) => {
    const { leg, lodging, km, min } = legs[i];
    const rest = km <= 0;
    const fromKm = prof ? cursor : null;
    if (prof && !rest) {
      const at = leg?.lat != null && leg?.lng != null && !(leg.lat === 0 && leg.lng === 0) ? { lat: leg.lat, lng: leg.lng } : null;
      // The last ride ends at the end of the road; others where their end point is, else by the saved km.
      const placed = i === lastRide ? profKm : at ? endOnProfile(prof, cursor, at) : null;
      cursor = Math.min(profKm, placed ?? cursor + km * scale);
    }
    const toKm = prof ? cursor : null;

    const inDay = prof && fromKm != null && toKm != null && !rest ? prof.filter((p) => p.alongKm >= fromKm && p.alongKm <= toKm) : [];
    const sampledTop = inDay.length ? Math.max(...inDay.map((p) => p.elevM)) : null;
    const dayPasses =
      fromKm != null && toKm != null && !rest
        ? passes
            .filter((p) => p.alongKm >= fromKm && p.alongKm <= toKm)
            .map((p) => ({ name: p.name.replace(/\s+pass$/i, ""), elevM: p.elevM, alongKm: p.alongKm }))
            .sort((a, b) => b.elevM - a.elevM)
        : [];

    const topM = sampledTop == null ? null : Math.max(sampledTop, ...dayPasses.map((p) => p.elevM));

    const stayTitle = lodging?.title?.trim() ?? "";
    const picked = stayTitle && !PLACEHOLDER_STAY.test(stayTitle) ? stayTitle : null;
    const haltStay = rest ? null : stayAtHalt(leg?.title);
    const bed = picked ?? haltStay;
    const last = i === plans.length - 1;
    const bedM = prof && toKm != null ? elevationAt(prof, toKm) : null;

    const date = dayDate(day, i, startDate);
    const end: LatLng | null =
      leg?.lat != null && leg?.lng != null && !(leg.lat === 0 && leg.lng === 0)
        ? { lat: leg.lat, lng: leg.lng }
        : prof && toKm != null
          ? (prof.find((p) => p.alongKm >= toKm) ?? prof[prof.length - 1])
          : null;
    const mountain = (topM ?? 0) >= MOUNTAIN_DAY_ELEV_M;
    const light = !rest && date && end ? dayLight(date, end, min, mountain) : null;

    const base = { light, passes: dayPasses, bedM, rest, topM };
    const title = rest ? "Rest day" : (leg?.title?.trim() && dayTitle(leg.title.trim(), i === 0, i === lastRide, startLocation, endLocation)) || `Day ${i + 1}`;
    const endName = title.split("→")[1]?.trim() ?? null;
    return {
      id: day.id || `day-${i}`,
      n: i + 1,
      title,
      dateLabel: date ? `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}` : null,
      km,
      rideMin: min,
      rest,
      fromKm,
      toKm,
      topM,
      passes: dayPasses,
      sights: (day.items ?? [])
        .filter((it) => (it.type === "poi" || it.type === "photo") && it.title?.trim() && !PLACEHOLDER_SIGHT.test(it.title.trim()))
        .map((it) => it.title.trim())
        .slice(0, 4),
      bed,
      bedFromHalt: !picked && !!haltStay,
      bedTown: !bed && endName && !/^overnight near/i.test(endName) ? endName : null,
      bedOpen: !bed && !last,
      bedM,
      light,
      warnings: warningsFor(base, date ? date.getUTCMonth() + 1 : null),
    };
  });

  let top: TripRoad["top"] = null;
  if (prof) {
    const hi = prof.reduce((a, b) => (b.elevM > a.elevM ? b : a));
    const near = passes.find((p) => Math.abs(p.alongKm - hi.alongKm) < 5);
    top = near ? { elevM: Math.max(hi.elevM, near.elevM), name: near.name.replace(/\s+pass$/i, "") } : { elevM: hi.elevM, name: null };
  }

  return {
    days,
    totalKm: savedKm,
    top,
    openNights: days.filter((d) => d.bedOpen).length,
  };
}

/** "8 days · 1,024 km", the line under "The road". */
export function roadLine(road: TripRoad): string | null {
  const parts: string[] = [];
  if (road.days.length) parts.push(`${road.days.length} ${road.days.length === 1 ? "day" : "days"}`);
  if (road.totalKm > 0) parts.push(`${Math.round(road.totalKm).toLocaleString("en-IN")} km`);
  return parts.length ? parts.join(" · ") : null;
}

/** The first day worth opening: the first ride with a warning, else the first ride, else day 1. */
export function firstOpenDay(road: TripRoad): string | null {
  if (road.days.length === 0) return null;
  return (road.days.find((d) => d.warnings.length > 0 && !d.rest) ?? road.days.find((d) => !d.rest) ?? road.days[0]).id;
}
