/**
 * Landmarks for the ride profile: named passes and towns on the climb, the
 * ILP check gates you'll stop at, and the stretches with no fuel.
 *
 * Heights always come from the profile itself (terrain data along the route),
 * never from the gazetteer's rounded altitudes, so the chart and its labels
 * agree.
 */
import type { LatLng } from "@/types";
import { withinCorridor } from "@/lib/geo/corridor";
import { NORTHEAST_GAZETTEER } from "@/lib/mapbox/northeast-gazetteer";
import { ILP_CHECK_GATES } from "@/data/ilpCheckGates";
import { NAGALAND_CHECK_GATES } from "@/data/ilpCheckGatesNagaland";
import type { ProfilePoint } from "./elevation";
import type { ScarcityGap } from "./scarcity";

export type LandmarkKind = "pass" | "town" | "stop";

export interface Landmark {
  kind: LandmarkKind;
  name: string;
  alongKm: number;
  /** Terrain height at this point of the route, m. */
  elevM: number;
}

export interface GateMark {
  name: string;
  alongKm: number;
}

export interface FuelBand {
  fromKm: number;
  toKm: number;
  lengthKm: number;
  tone: ScarcityGap["tone"];
}

export interface RideLandmarks {
  landmarks: Landmark[];
  gates: GateMark[];
  noFuel: FuelBand[];
}

/** A pass or town this close to the road is on the route. */
export const LANDMARK_CORRIDOR_KM = 3;
/** ILP gates sit on the road itself. */
export const GATE_CORRIDOR_KM = 1.5;
/** Gates closer than this along the road are shown as one. */
const GATE_MERGE_KM = 5;
/** Labels this close to the start or the end add nothing: the ends are the trip's own names. */
const END_MARGIN_KM = 5;

/** Terrain height at `km`, interpolated between the two nearest profile samples. */
export function elevationAt(profile: ProfilePoint[], km: number): number {
  if (profile.length === 0) return 0;
  if (km <= profile[0].alongKm) return profile[0].elevM;
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1];
    const b = profile[i];
    if (km <= b.alongKm) {
      const span = b.alongKm - a.alongKm;
      const t = span === 0 ? 0 : (km - a.alongKm) / span;
      return a.elevM + t * (b.elevM - a.elevM);
    }
  }
  return profile[profile.length - 1].elevM;
}

interface Input {
  profile: ProfilePoint[];
  /** The full route line (more precise than the profile's samples). */
  line: LatLng[];
  /** The trip's own stops between start and end (stops and night halts). */
  stops?: Array<LatLng & { name: string }>;
  /** Fuel and cash gaps from the scarcity check; only fuel is drawn. */
  gaps?: ScarcityGap[];
}

export function rideLandmarks({ profile, line, stops = [], gaps = [] }: Input): RideLandmarks {
  if (profile.length < 2 || line.length < 2) return { landmarks: [], gates: [], noFuel: [] };
  const totalKm = profile[profile.length - 1].alongKm;
  const inside = (km: number) => km > END_MARGIN_KM && km < totalKm - END_MARGIN_KM;

  const named = NORTHEAST_GAZETTEER.filter((g) => g.type === "pass" || g.type === "town" || g.type === "village");
  const fromGazetteer: Landmark[] = withinCorridor(named, (g) => ({ lat: g.lat, lng: g.lng }), line, LANDMARK_CORRIDOR_KM)
    .filter((h) => inside(h.alongKm))
    .map((h) => ({
      kind: h.item.type === "pass" ? "pass" : "town",
      name: h.item.name,
      alongKm: h.alongKm,
      elevM: elevationAt(profile, h.alongKm),
    }));

  const fromStops: Landmark[] = withinCorridor(stops, (s) => s, line, LANDMARK_CORRIDOR_KM)
    .filter((h) => inside(h.alongKm) && h.item.name.trim())
    .map((h) => ({ kind: "stop", name: shortName(h.item.name), alongKm: h.alongKm, elevM: elevationAt(profile, h.alongKm) }));

  // A stop and a gazetteer town at the same place are one landmark; keep the rider's own stop.
  const landmarks = [...fromStops];
  for (const g of fromGazetteer) {
    if (!landmarks.some((l) => Math.abs(l.alongKm - g.alongKm) < LANDMARK_CORRIDOR_KM)) landmarks.push(g);
  }
  landmarks.sort((a, b) => a.alongKm - b.alongKm);

  // Road gates only: the rail and air counters (Dimapur station and airport) sit
  // near the highway but riders never stop at them.
  const roadGates = [...ILP_CHECK_GATES, ...NAGALAND_CHECK_GATES].filter((g) => !/railway|airport/i.test(g.name));
  const gates: GateMark[] = [];
  for (const h of withinCorridor(roadGates, (g) => g, line, GATE_CORRIDOR_KM)) {
    // Gates this close together are one stop (or the same gate listed twice).
    if (gates.length > 0 && h.alongKm - gates[gates.length - 1].alongKm < GATE_MERGE_KM) continue;
    gates.push({ name: shortGateName(h.item.name), alongKm: h.alongKm });
  }

  const noFuel = gaps
    .filter((g) => g.kind === "fuel")
    .map((g) => ({ fromKm: g.fromKm, toKm: g.toKm, lengthKm: g.lengthKm, tone: g.tone }));

  return { landmarks, gates, noFuel };
}

/** "Khatkhati Gate (NH-29, Assam border)" → "Khatkhati Gate". */
export function shortGateName(name: string): string {
  return name.replace(/\s*\(.*\)\s*$/, "").trim();
}

/** "Night halt: Dirang" → "Dirang"; "Dirang, West Kameng, Arunachal Pradesh" → "Dirang". */
export function shortName(name: string): string {
  return name.replace(/^night halt:\s*/i, "").split(",")[0].trim();
}

/**
 * Which landmarks get a text label: passes first, then the rider's stops, then
 * towns, skipping any that would overlap one already placed. `pxPerKm` comes
 * from the chart's width; labels are about 6.5 px per character at 11 px.
 * With `topPx`, labels at clearly different heights don't clash.
 */
export function pickLabels(
  landmarks: Landmark[],
  pxPerKm: number,
  topPx: (l: Landmark) => number = () => 0,
  minGapPx = 10,
): Landmark[] {
  const rank: Record<LandmarkKind, number> = { pass: 0, stop: 1, town: 2 };
  const ordered = [...landmarks].sort((a, b) => rank[a.kind] - rank[b.kind] || b.elevM - a.elevM);
  const LINE_PX = 14;
  const placed: Array<{ l: Landmark; from: number; to: number; top: number }> = [];
  for (const l of ordered) {
    const half = (l.name.length * 6.5) / 2;
    const centre = l.alongKm * pxPerKm;
    const box = { from: centre - half - minGapPx, to: centre + half + minGapPx, top: topPx(l) };
    const clash = placed.some((p) => box.to >= p.from && box.from <= p.to && Math.abs(box.top - p.top) < LINE_PX);
    if (!clash) placed.push({ l, ...box });
  }
  return placed.map((p) => p.l).sort((a, b) => a.alongKm - b.alongKm);
}
