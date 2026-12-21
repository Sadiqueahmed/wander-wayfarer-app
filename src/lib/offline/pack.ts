/**
 * Offline trip pack: a self-contained snapshot of a planned trip, stored in
 * IndexedDB so it can be read with zero signal. Everything is plain data
 * (pre-written text, not logic), so the offline view needs no APIs.
 */
import { simplifyToMax } from "@/lib/geo/simplify";
import type { LatLng, RouteData, RouteStep, Waypoint } from "@/types";

export const PACK_VERSION = 1;

/**
 * Nationwide numbers only. Don't add local or private numbers here unless
 * they've been verified.
 */
export const EMERGENCY_NUMBERS = [
  { label: "Emergency (police, fire, ambulance)", number: "112" },
  { label: "National Highways helpline (NHAI)", number: "1033" },
] as const;

export interface PackStop {
  name: string;
  lat: number;
  lng: number;
  kind: "start" | "stop" | "night_halt" | "end";
}

export interface PackDay {
  day: number;
  date: string | null;
  fromKm: number;
  toKm: number;
  driveMin: number;
  sleepElevM: number;
  leaveBy: string | null;
  arriveBy: string | null;
  flagged: boolean;
}

export interface PackAlert {
  tone: "serious" | "warning" | "info";
  title: string;
  detail: string;
}

export interface PackContact {
  name: string;
  place: string;
  phone: string | null;
  whatsapp: string | null;
  note: string | null;
}

export interface OfflinePack {
  version: number;
  id: string;
  /** The saved trip this pack was made from (T0.3); missing for a Draft and for packs saved before. */
  tripId?: string;
  title: string;
  savedAt: string;
  vehicle: string;
  distanceKm: number;
  durationMin: number;
  roads: string;
  stops: PackStop[];
  /** Simplified route geometry for the offline sketch (≤ 400 points). */
  sketch: LatLng[];
  directions: Array<{ text: string; distanceKm: number }>;
  days: PackDay[];
  alerts: PackAlert[];
  permits: string[];
  contacts: PackContact[];
  emergency: ReadonlyArray<{ label: string; number: string }>;
  gpx: string;
}

export type OfflinePackSummary = Pick<OfflinePack, "id" | "tripId" | "title" | "savedAt" | "distanceKm" | "durationMin"> & {
  from: string;
  to: string;
};

const SKETCH_MAX = 400;

/** At most `max` points that keep the road's bends (R1.48; was every Nth point). */
export function simplify(line: LatLng[], max = SKETCH_MAX): LatLng[] {
  return simplifyToMax(line, max).map(({ lat, lng }) => ({ lat, lng }));
}

function stepText(s: RouteStep): string {
  return (s.instruction || s.instructions || s.maneuver?.instruction || s.name || "").trim();
}

function stepKm(s: RouteStep): number {
  const d = typeof s.distance === "number" ? s.distance : s.distance?.value ?? 0;
  return d / 1000;
}

export function packStops(waypoints: Waypoint[], isNightHalt: (w: Waypoint) => boolean, overnightIds: ReadonlySet<string>): PackStop[] {
  return waypoints
    .filter((w) => w.name.trim() && !(w.lat === 0 && w.lng === 0))
    .map((w) => ({
      name: w.name,
      lat: w.lat,
      lng: w.lng,
      kind:
        w.type === "start"
          ? "start"
          : w.type === "end"
            ? "end"
            : isNightHalt(w) || overnightIds.has(w.id)
              ? "night_halt"
              : "stop",
    }));
}

export interface BuildPackInput {
  id: string;
  tripId?: string | null;
  title: string;
  vehicle: string;
  routeData: RouteData;
  durationMin: number;
  stops: PackStop[];
  days: PackDay[];
  alerts: PackAlert[];
  permits: string[];
  contacts: PackContact[];
  gpx: string;
  now?: Date;
}

export function buildOfflinePack(input: BuildPackInput): OfflinePack {
  const steps = input.routeData.steps ?? [];
  return {
    version: PACK_VERSION,
    id: input.id,
    ...(input.tripId ? { tripId: input.tripId } : {}),
    title: input.title.trim() || "Untitled trip",
    savedAt: (input.now ?? new Date()).toISOString(),
    vehicle: input.vehicle,
    distanceKm: input.routeData.distance ?? 0,
    durationMin: input.durationMin,
    roads: input.routeData.summary ?? "",
    stops: input.stops,
    sketch: simplify(input.routeData.coordinates ?? []),
    directions: steps.map((s) => ({ text: stepText(s), distanceKm: stepKm(s) })).filter((d) => d.text),
    days: input.days,
    alerts: input.alerts,
    permits: input.permits,
    contacts: input.contacts,
    emergency: EMERGENCY_NUMBERS,
    gpx: input.gpx,
  };
}
