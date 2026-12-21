/**
 * Ask the host (Stays S3): the WhatsApp message written from the rider's
 * trip, which night of that trip a stay fits, and putting the night in the
 * trip's days once it's booked. Pure functions; the hook is useAskHost.
 */
import type { DayItem, DayPlan, LatLng, Trip } from "@/types";
import type { Stay } from "@/types/stay";
import { stayLabel } from "@/types/stay";
import { haversineKm } from "@/lib/geo/corridor";
import { TAWANG_ROAD, inStop, shortName, type Road, type RoadStop } from "@/data/roads";
import { formatPriceRange } from "@/lib/format";

export interface AskDetails {
  /** First night, YYYY-MM-DD. */
  date?: string;
  nights?: number;
  /** People travelling. */
  riders?: number;
  /** How they travel (cars too: not everyone rides). */
  vehicle?: Vehicle;
  /** How many bikes or cars. */
  vehicles?: number;
}

export type Vehicle = "bike" | "car";

/** A trip day ends this close to the stay: that's its night. */
const NIGHT_MATCH_KM = 40;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "2027-01-03" → "3 Jan". */
export function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** YYYY-MM-DD plus n days. */
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The village riders know it by: "Muchut, Zemithang" → "Muchut". */
export const placeOf = (s: Pick<Stay, "village" | "state">) => (s.village ?? "").split(",")[0]?.trim() || s.state;

/**
 * The message, short enough to answer from a phone: who, when, then the three
 * questions riders need answered. Anything not filled in is left out.
 */
export function askHostMessage(
  stay: Pick<Stay, "village" | "state" | "listing_type" | "stay_type">,
  d: AskDetails,
  reference?: string | null,
): string {
  // The listing kind ("homestay", "campsite"), not the style ("family homestay"): it reads like a person wrote it.
  const kind = stayLabel({ stay_type: null, listing_type: stay.listing_type }).toLowerCase();
  const { riders, vehicles, date, nights } = d;
  const car = d.vehicle === "car";
  const head = !riders
    ? null
    : car
      ? riders === 1
        ? "I'm travelling alone by car"
        : `We're ${plural(riders, "person", "people")}${vehicles ? ` in ${plural(vehicles, "car")}` : " by car"}`
      : riders === 1
        ? `I'm riding alone${vehicles ? " on my bike" : ""}`
        : `We're ${plural(riders, "rider")}${vehicles ? ` on ${plural(vehicles, "bike")}` : ""}`;
  const reach = date ? `reaching ${placeOf(stay)} on ${shortDate(date)}${nights ? ` for ${plural(nights, "night")}` : ""}` : null;
  let plan: string | null = null;
  if (head && reach) plan = `${head}, ${reach}.`;
  else if (head) plan = `${head}${nights ? `, staying ${plural(nights, "night")}` : ""}.`;
  else if (reach) plan = `We're ${reach}.`;

  const lines = [[`Hi! Found your ${kind} on Ridgeloom.`, plan].filter(Boolean).join(" ")];
  const parking = car ? `Is there parking for the ${vehicles && vehicles > 1 ? "cars" : "car"}?` : "Is the bike parking covered?";
  lines.push(`Is a room free? ${parking} What's the price with dinner?`);
  if (reference) lines.push(`(Ridgeloom ref ${reference})`);
  return lines.join("\n\n");
}

/** The road stop a stay belongs to, if it's on one. */
export function stopOf(stay: Pick<Stay, "village">, road: Road = TAWANG_ROAD): { stop: RoadStop; index: number } | null {
  const index = road.stops.findIndex((s) => inStop(stay, s));
  return index < 0 ? null : { stop: road.stops[index]!, index };
}

/** Where the stay is: its own pin, else its road stop. */
export function stayPoint(stay: Pick<Stay, "latitude" | "longitude" | "village">): LatLng | null {
  if (stay.latitude != null && stay.longitude != null) return { lat: stay.latitude, lng: stay.longitude };
  const at = stopOf(stay);
  return at ? { lat: at.stop.lat, lng: at.stop.lng } : null;
}

/** The date of each day of a trip (its own, else start date + i). */
export function dayDates(trip: Pick<Trip, "start_date" | "trip_data">): (string | null)[] {
  const start = trip.start_date?.slice(0, 10) ?? null;
  return (trip.trip_data?.dayPlans ?? []).map((day, i) => day.date?.slice(0, 10) ?? (start ? addDays(start, i) : null));
}

/** Where a day ends: the last item on it with a pin. */
function dayEnd(day: DayPlan): LatLng | null {
  for (let i = day.items.length - 1; i >= 0; i--) {
    const it = day.items[i]!;
    if (it.lat != null && it.lng != null && !(it.lat === 0 && it.lng === 0)) return { lat: it.lat, lng: it.lng };
  }
  return null;
}

/** The rider's next trip that hasn't ended: soonest start first. */
export function nextTrip<T extends Pick<Trip, "start_date" | "end_date" | "status">>(trips: T[], today: string): T | null {
  const ahead = trips.filter((t) => {
    if (t.status === "completed") return false;
    const last = (t.end_date ?? t.start_date)?.slice(0, 10);
    return !!last && last >= today;
  });
  ahead.sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""));
  return ahead[0] ?? null;
}

const BIKE = /bike|motor/i;

/**
 * What the sheet starts with, from the rider's next trip: the night it reaches
 * this stay (when a day ends near it), the people, and how they travel: on
 * bikes (one each) or by car (one car until the rider says more).
 */
export function tripDetails(
  trip: Pick<Trip, "start_date" | "travelers" | "vehicle_type" | "trip_data"> | null,
  at: LatLng | null,
): AskDetails {
  if (!trip) return {};
  const riders = trip.travelers > 0 ? trip.travelers : undefined;
  const type = trip.vehicle_type?.trim() ?? "";
  const vehicle: Vehicle | undefined = !type ? undefined : BIKE.test(type) ? "bike" : "car";
  const vehicles = !riders || !vehicle ? undefined : vehicle === "bike" ? riders : 1;
  let date: string | undefined;
  if (at) {
    const dates = dayDates(trip);
    let best = NIGHT_MATCH_KM;
    (trip.trip_data?.dayPlans ?? []).forEach((day, i) => {
      const end = dayEnd(day);
      if (!end || !dates[i]) return;
      const km = haversineKm(end, at);
      if (km <= best) {
        best = km;
        date = dates[i]!;
      }
    });
  }
  return { date, nights: date ? 1 : undefined, riders, vehicle, vehicles };
}

/**
 * The sheet's starting fields: the trip's when there is one; otherwise one
 * night, one rider, one bike (the commonest ask). The rider can switch to a car.
 */
export function withAskDefaults(d: AskDetails): AskDetails {
  const noTrip = d.riders == null;
  return { ...d, nights: d.nights ?? 1, riders: d.riders ?? 1, vehicle: d.vehicle ?? "bike", vehicles: d.vehicles ?? (noTrip ? 1 : undefined) };
}

/** Switching bikes ↔ car: one bike each, or one car. */
export function withVehicle(d: AskDetails, vehicle: Vehicle): AskDetails {
  if (d.vehicle === vehicle) return d;
  return { ...d, vehicle, vehicles: vehicle === "bike" ? (d.riders ?? 1) : 1 };
}

/** Which days of the trip the nights fall on (indexes), or null when the first isn't a trip day. */
export function nightDays(trip: Pick<Trip, "start_date" | "trip_data">, date: string | undefined, nights = 1): number[] | null {
  if (!date) return null;
  const dates = dayDates(trip);
  const first = dates.indexOf(date);
  if (first < 0) return null;
  const out: number[] = [];
  for (let n = 0; n < Math.max(1, nights); n++) {
    const i = dates.indexOf(addDays(date, n));
    if (i >= 0) out.push(i);
  }
  return out;
}

/** The trip's days with the stay as the night on each of `days`; the day's old lodging line is replaced. */
export function withNight(
  dayPlans: DayPlan[],
  days: number[],
  stay: Pick<Stay, "id" | "name" | "village" | "state" | "latitude" | "longitude" | "price_min" | "price_max">,
): DayPlan[] {
  const price = formatPriceRange(stay.price_min, stay.price_max);
  const item: DayItem = {
    id: `lodging-stay-${stay.id}`,
    type: "lodging",
    title: `Night at ${shortName(stay.name)}`,
    details: `${placeOf(stay)} · booked with the host`,
    ...(price ? { cost: price } : {}),
    ...(stay.latitude != null && stay.longitude != null ? { lat: stay.latitude, lng: stay.longitude } : {}),
  };
  return dayPlans.map((day, i) => {
    if (!days.includes(i)) return day;
    const at = day.items.findIndex((it) => it.type === "lodging");
    const items = at < 0 ? [...day.items, item] : day.items.map((it, j) => (j === at ? item : it));
    return { ...day, items };
  });
}

/** "3 Jan · 1 night · 2 riders · 2 bikes" (or "4 people · 1 car"): the dock's line. */
export function detailsLine(d: AskDetails): string | null {
  const car = d.vehicle === "car";
  const parts = [
    d.date ? shortDate(d.date) : null,
    d.nights ? plural(d.nights, "night") : null,
    d.riders ? (car ? plural(d.riders, "person", "people") : plural(d.riders, "rider")) : null,
    d.vehicles ? plural(d.vehicles, car ? "car" : "bike") : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}
