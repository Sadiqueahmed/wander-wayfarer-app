/**
 * Scenic Pull-Over & Photo-Spot Pins: viewpoints, waterfalls, lakes, passes
 * and valleys right beside the route, so riders know where it's worth pulling
 * over.
 *
 * Mapbox's own "viewpoint" and "waterfall" categories return nothing in the
 * Northeast (checked 2026-11-05 on Guwahati → Tawang), but its broader
 * "tourist_attraction" category lists the real spots (Sela Lake, Nichiphu
 * waterfalls, Bomdila View Point…) mixed with tour agencies, shops and
 * junctions. So we search that one category and keep only places whose name
 * says what they are. Community-added waterfall pins (`pit_stops`) are merged in.
 */
import type { LatLng } from "@/types";
import { withinCorridor } from "@/lib/geo/corridor";
import { routeBoxes, runLimited, searchCategory, type PlaceHit } from "@/lib/route-intel/scarcity";

export type ScenicKind = "viewpoint" | "waterfall" | "lake" | "pass" | "valley";

export interface ScenicSpot {
  id: string;
  kind: ScenicKind;
  name: string;
  place: string | null;
  lat: number;
  lng: number;
  /** Distance from the route start to the closest point on the route. */
  alongKm: number;
  /** Distance off the road. */
  offKm: number;
  source: "mapbox" | "community";
  /** Community pins only: confirmed by an admin. */
  verified: boolean;
}

/** A pull-over has to be right by the road, not a side trip (Sela Lake sits ~1.2 km off it). */
export const SCENIC_CORRIDOR_KM = 1.5;

export const SCENIC_LABELS: Record<ScenicKind, string> = {
  viewpoint: "Viewpoint",
  waterfall: "Waterfall",
  lake: "Lake",
  pass: "Mountain pass",
  valley: "Valley / river",
};

/** Businesses and infrastructure: never a place to stop and look. */
const NOT_SCENIC =
  /\b(tours?|travels?|agency|hostel|hotel|resort|homestay|lodge|rental|store|shop|market|office|school|college|restaurant|cafe|dhaba|hospital|army|traffic|junction|chowk|tiniali|chariali|fishing|fishery|pond|tunnel|diversion|rafting|paragliding)\b/i;
/** Landmarks worth a visit but not a roadside view, unless the name says it is one
 *  ("Teen Jhandi Mandir Viewpoint" stays, "Sela Warrior Statue" goes). */
const LANDMARK =
  /\b(museum|statue|gate|memorial|temple|mandir|monastery|gompa|church|mosque|camp|park|reserve|sanctuary)\b/i;

/** First matching rule wins, so "Riverview Photo Point" is a viewpoint and "Sela Lake" a lake. */
const RULES: Array<[ScenicKind, RegExp]> = [
  ["waterfall", /water\s?falls?|\bfalls?\b|\bjharna\b|\bjhorna\b/i],
  ["viewpoint", /view|\bvista\b|\bsunset\b|\bsunrise\b|photo\s?point|\blookout\b/i],
  ["lake", /\blake\b|\bbeel\b|\btso\b/i],
  ["pass", /\bpass\b|\bla\b$/i],
  ["valley", /\bvalley\b|\briver\b/i],
];

/** What kind of scenic spot a place name describes, or null if it isn't one. */
export function classifyScenic(name: string): ScenicKind | null {
  if (NOT_SCENIC.test(name)) return null;
  const kind = RULES.find(([, re]) => re.test(name))?.[0] ?? null;
  if (kind !== "viewpoint" && LANDMARK.test(name)) return null;
  return kind;
}

/** Same place listed twice ("Lumum Waterfall" / "Lumum Water Fall"). */
const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z]/g, "");

export interface CommunityPin {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  state: string | null;
  is_verified: boolean | null;
}

type RawSpot = Omit<ScenicSpot, "alongKm" | "offKm">;

function fromMapbox(hits: PlaceHit[]): RawSpot[] {
  const out: RawSpot[] = [];
  for (const h of hits) {
    if (!h.name) continue;
    const kind = classifyScenic(h.name);
    if (kind) out.push({ id: h.id, kind, name: h.name, place: h.place, lat: h.lat, lng: h.lng, source: "mapbox", verified: false });
  }
  return out;
}

function fromCommunity(pins: CommunityPin[]): RawSpot[] {
  return pins
    .filter((p) => p.category === "waterfall" && Number.isFinite(p.lat) && Number.isFinite(p.lng))
    .map((p) => ({
      id: `pit-${p.id}`,
      kind: "waterfall" as const,
      name: p.name,
      place: p.state,
      lat: p.lat,
      lng: p.lng,
      source: "community" as const,
      verified: !!p.is_verified,
    }));
}

/**
 * Keeps spots within SCENIC_CORRIDOR_KM of the route, in route order, with
 * duplicates (same name within 3 km) merged. Community pins win a tie, since
 * someone actually stopped there.
 */
export function placeScenicOnRoute(spots: RawSpot[], line: LatLng[]): ScenicSpot[] {
  const ordered = [...spots].sort((a, b) => (a.source === b.source ? 0 : a.source === "community" ? -1 : 1));
  const byId = new Map<string, RawSpot>();
  for (const s of ordered) if (!byId.has(s.id)) byId.set(s.id, s);

  const hits = withinCorridor([...byId.values()], (s) => ({ lat: s.lat, lng: s.lng }), line, SCENIC_CORRIDOR_KM);
  const kept: ScenicSpot[] = [];
  for (const { item, alongKm, distanceKm } of hits) {
    const key = nameKey(item.name);
    const dupe = kept.find((k) => nameKey(k.name) === key && Math.abs(k.alongKm - alongKm) < 3);
    if (dupe) {
      if (item.source === "community" && dupe.source === "mapbox") Object.assign(dupe, item, { alongKm, offKm: distanceKm });
      continue;
    }
    kept.push({ ...item, alongKm, offKm: distanceKm });
  }
  return kept.sort((a, b) => a.alongKm - b.alongKm);
}

/**
 * Scenic spots beside the route. Unlike the fuel radar, a partial answer is
 * still useful (a missing viewpoint invents no danger), so a failed box is
 * skipped; it only throws if every box failed.
 */
export async function fetchScenicSpots(
  line: LatLng[],
  token: string,
  communityPins: CommunityPin[],
  signal?: AbortSignal,
): Promise<ScenicSpot[]> {
  const boxes = routeBoxes(line, SCENIC_CORRIDOR_KM + 0.5);
  let failed = 0;
  const jobs = boxes.map((box) => async () => {
    try {
      return await searchCategory("tourist_attraction", box, token, signal);
    } catch (err) {
      if (signal?.aborted) throw err;
      failed++;
      return [];
    }
  });
  const hits = await runLimited(jobs);
  if (failed === boxes.length && communityPins.length === 0) throw new Error("Place search failed");
  return placeScenicOnRoute([...fromCommunity(communityPins), ...fromMapbox(hits)], line);
}
