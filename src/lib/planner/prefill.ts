/**
 * Links into the planner, and reading them back (P4.1).
 *
 * "Plan a trip" buttons all over the app open /plan with the destination set.
 * Place, stay and festival links also send its coordinates, so the route can
 * be drawn without guessing the name. With a destination but no start, the
 * planner offers the rider's current location as the start.
 *
 * Params: to, toLat, toLng, from, fromLat, fromLng, start, end (YYYY-MM-DD),
 * title, travelers, trip (a saved trip id), template (a trip template id, P4.4),
 * shared (a shared trip's slug to copy, P4.5), via + viaLat + viaLng (+ viaId):
 * a stop to add to the opened trip in route order (a cafe's "Add as stop", R1.45g).
 * `date` is the old name for `start`.
 */
import type { Waypoint } from "@/types";

export interface PlanTarget {
  name: string;
  lat?: number;
  lng?: number;
}

export interface PlanLinkOptions {
  to: string;
  lat?: number | null;
  lng?: number | null;
  from?: string;
  fromLat?: number | null;
  fromLng?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  title?: string;
}

/** A stop to add to the trip the link opens. */
export interface ViaStop {
  name: string;
  lat: number;
  lng: number;
  /** The place's id, when it comes from one. */
  id?: string;
}

export interface Prefill {
  to?: PlanTarget;
  from?: PlanTarget;
  startDate?: string;
  endDate?: string;
  title?: string;
  travelers?: number;
  /** A saved trip to open. */
  tripId?: string;
  /** A trip template to load (src/data/tripTemplates). */
  templateId?: string;
  /** A shared trip to copy (its /t/<slug>). */
  sharedSlug?: string;
  /** A stop to add to the opened trip, in route order. */
  via?: ViaStop;
  /** Use the rider's location as the start: true when a destination came without a start. */
  locate: boolean;
}

const isCoord = (v: number | null | undefined, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v !== 0 && Math.abs(v) <= max;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** `/plan?to=…` with the destination's coordinates when we have them. */
export function planLink(o: PlanLinkOptions): string {
  const p = new URLSearchParams({ to: o.to });
  if (isCoord(o.lat, 90) && isCoord(o.lng, 180)) {
    p.set("toLat", o.lat.toFixed(5));
    p.set("toLng", o.lng.toFixed(5));
  }
  if (o.from) {
    p.set("from", o.from);
    if (isCoord(o.fromLat, 90) && isCoord(o.fromLng, 180)) {
      p.set("fromLat", o.fromLat.toFixed(5));
      p.set("fromLng", o.fromLng.toFixed(5));
    }
  }
  if (o.startDate && ISO_DATE.test(o.startDate)) p.set("start", o.startDate);
  if (o.endDate && ISO_DATE.test(o.endDate)) p.set("end", o.endDate);
  if (o.title) p.set("title", o.title);
  return `/plan?${p.toString()}`;
}

function target(params: URLSearchParams, key: "to" | "from"): PlanTarget | undefined {
  const name = params.get(key)?.trim();
  if (!name) return undefined;
  const lat = Number(params.get(`${key}Lat`));
  const lng = Number(params.get(`${key}Lng`));
  return isCoord(lat, 90) && isCoord(lng, 180) ? { name, lat, lng } : { name };
}

/** `/plan?trip=<id>&via=…`: open a saved trip and add this stop to it. */
export function addStopLink(tripId: string, stop: ViaStop): string {
  const p = new URLSearchParams({ trip: tripId, via: stop.name, viaLat: stop.lat.toFixed(5), viaLng: stop.lng.toFixed(5) });
  if (stop.id) p.set("viaId", stop.id);
  return `/plan?${p.toString()}`;
}

function viaStop(params: URLSearchParams): ViaStop | undefined {
  const name = params.get("via")?.trim();
  const lat = Number(params.get("viaLat"));
  const lng = Number(params.get("viaLng"));
  if (!name || !isCoord(lat, 90) || !isCoord(lng, 180)) return undefined;
  const id = params.get("viaId")?.trim() || undefined;
  return id ? { name, lat, lng, id } : { name, lat, lng };
}

/** What a planner URL asks for, or null when it asks for nothing. */
export function readPrefill(params: URLSearchParams): Prefill | null {
  const to = target(params, "to");
  const from = target(params, "from");
  const tripId = params.get("trip")?.trim() || undefined;
  const templateId = params.get("template")?.trim() || undefined;
  const sharedSlug = params.get("shared")?.trim() || undefined;
  const start = params.get("start") ?? params.get("date");
  const end = params.get("end");
  const travelers = parseInt((params.get("travelers") ?? "").replace("+", ""), 10);
  if (!to && !from && !tripId && !templateId && !sharedSlug) return null;
  return {
    to,
    from,
    tripId,
    templateId,
    sharedSlug,
    via: viaStop(params),
    startDate: start && ISO_DATE.test(start) ? start : undefined,
    endDate: end && ISO_DATE.test(end) ? end : undefined,
    title: params.get("title")?.trim() || undefined,
    travelers: Number.isFinite(travelers) && travelers > 0 ? travelers : undefined,
    locate: Boolean(to) && !from && !tripId && !templateId && !sharedSlug,
  };
}

const EMPTY: Waypoint[] = [
  { id: "start", name: "", lat: 0, lng: 0, type: "start" },
  { id: "end", name: "", lat: 0, lng: 0, type: "end" },
];

const asWaypoint = (wp: Waypoint, t: PlanTarget): Waypoint => ({
  ...wp,
  name: t.name,
  address: t.name,
  lat: t.lat ?? 0,
  lng: t.lng ?? 0,
  placeId: undefined,
});

/** The route with the requested start and destination filled in. */
export function withPrefilledEnds(waypoints: Waypoint[], prefill: Pick<Prefill, "to" | "from">): Waypoint[] {
  const base = waypoints.length > 0 ? waypoints : EMPTY;
  return base.map((wp) => {
    if (wp.type === "end" && prefill.to) return asWaypoint(wp, prefill.to);
    if (wp.type === "start" && prefill.from) return asWaypoint(wp, prefill.from);
    return wp;
  });
}

/** Put a located start in place, unless the rider has already chosen one. */
export function withLocatedStart(waypoints: Waypoint[], here: Required<PlanTarget>): Waypoint[] {
  const start = waypoints.find((wp) => wp.type === "start");
  if (!start || start.name.trim() || start.lat !== 0) return waypoints;
  return waypoints.map((wp) => (wp.type === "start" ? asWaypoint(wp, here) : wp));
}
