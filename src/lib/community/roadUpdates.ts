/**
 * Road updates (Community redesign slice c): a post about one stretch of road,
 * kept honest by other riders' "Still true / Changed". The lists here match the
 * check in 20261205120000_road_updates.sql.
 */

export const ROAD_STATUSES = [
  { value: "open", label: "Open", tone: "good" },
  { value: "caution", label: "Open, take care", tone: "warn" },
  { value: "closed", label: "Closed", tone: "bad" },
] as const;
export type RoadStatus = (typeof ROAD_STATUSES)[number]["value"];

export const ROAD_FLAGS = [
  { value: "black_ice", label: "Black ice", tone: "bad" },
  { value: "snow", label: "Snow", tone: "bad" },
  { value: "landslide", label: "Landslide", tone: "bad" },
  { value: "carry_chains", label: "Carry chains", tone: "warn" },
  { value: "slow_traffic", label: "Slow traffic", tone: "warn" },
  { value: "roadwork", label: "Roadwork", tone: "warn" },
  { value: "river_crossing", label: "River crossing", tone: "warn" },
  { value: "no_signal", label: "No signal", tone: "warn" },
  { value: "no_fuel", label: "No fuel", tone: "bad" },
  { value: "fuel_ok", label: "Fuel available", tone: "good" },
] as const;
export type RoadFlag = (typeof ROAD_FLAGS)[number]["value"];
export type Tone = "good" | "warn" | "bad";

export const ROAD_LIMITS = { placeMin: 2, placeMax: 80, flagsMax: 6, noteMin: 5, noteMax: 1000 } as const;

export const roadStatusMeta = (s: string | null | undefined) => ROAD_STATUSES.find((x) => x.value === s) ?? null;
export const roadFlagMeta = (f: string) => ROAD_FLAGS.find((x) => x.value === f) ?? null;

export interface RoadDraft {
  place: string;
  status: RoadStatus | "";
  flags: RoadFlag[];
  note: string;
}

export const EMPTY_ROAD: RoadDraft = { place: "", status: "", flags: [], note: "" };

/** The first thing wrong with a draft, in words, or null. */
export function roadDraftError(d: RoadDraft): string | null {
  const place = d.place.trim();
  if (place.length < ROAD_LIMITS.placeMin) return "Say which road or pass.";
  if (place.length > ROAD_LIMITS.placeMax) return `Keep the place under ${ROAD_LIMITS.placeMax} characters.`;
  if (!roadStatusMeta(d.status)) return "Is it open, open with care, or closed?";
  if (d.flags.length > ROAD_LIMITS.flagsMax) return `Pick up to ${ROAD_LIMITS.flagsMax} conditions.`;
  const note = d.note.trim();
  if (note.length < ROAD_LIMITS.noteMin) return "Add a line on what riders should know.";
  if (note.length > ROAD_LIMITS.noteMax) return `Keep it under ${ROAD_LIMITS.noteMax} characters.`;
  return null;
}

export interface RoadVote {
  user_id: string;
  vote: string;
  created_at: string;
}

export type Freshness = "fresh" | "recent" | "stale" | "changed";

export interface RoadState {
  freshness: Freshness;
  /** When it was last said to be true: the post, or the newest "Still true". */
  confirmedAt: string;
  /** Riders who said "Still true" (not the author). */
  stillTrue: number;
  changed: number;
}

const FRESH_HOURS = 6;
const RECENT_HOURS = 24;

/**
 * How much to trust a road update now. A "Changed" newer than the last
 * confirmation wins; otherwise it's fresh for 6 h, recent for a day, then stale.
 */
export function roadState(postedAt: string, votes: readonly RoadVote[] | null | undefined, now: Date = new Date()): RoadState {
  const list = votes ?? [];
  const t = (iso: string) => new Date(iso).getTime();
  let confirmed = t(postedAt);
  let lastChanged = -Infinity;
  let stillTrue = 0;
  let changed = 0;
  for (const v of list) {
    if (v.vote === "still_true") {
      stillTrue++;
      confirmed = Math.max(confirmed, t(v.created_at));
    } else if (v.vote === "changed") {
      changed++;
      lastChanged = Math.max(lastChanged, t(v.created_at));
    }
  }
  const hours = (now.getTime() - confirmed) / 3_600_000;
  const freshness: Freshness =
    lastChanged > confirmed ? "changed" : hours < FRESH_HOURS ? "fresh" : hours < RECENT_HOURS ? "recent" : "stale";
  return { freshness, confirmedAt: new Date(confirmed).toISOString(), stillTrue, changed };
}

/**
 * Feeds hide stale road updates (R1.6): old road info is a safety risk. An
 * update stays in feeds while it was posted, or last said "Still true", within
 * a day: the same line where roadState() turns "stale".
 */
export function roadCutoff(now: Date = new Date()): string {
  return new Date(now.getTime() - RECENT_HOURS * 3_600_000).toISOString();
}

/**
 * A PostgREST `or` filter for feed queries: every other post, plus road
 * updates posted after the cutoff or confirmed since (their ids).
 */
export function freshRoadFilter(cutoffIso: string, confirmedIds: readonly string[] = []): string {
  const parts = ["post_type.neq.road_update", `created_at.gte."${cutoffIso}"`];
  if (confirmedIds.length) parts.push(`id.in.(${[...new Set(confirmedIds)].join(",")})`);
  return parts.join(",");
}

/** The rider's own vote on an update, or null. */
export function myRoadVote(votes: readonly RoadVote[] | null | undefined, userId: string | null | undefined): "still_true" | "changed" | null {
  if (!userId) return null;
  const v = votes?.find((x) => x.user_id === userId)?.vote;
  return v === "still_true" || v === "changed" ? v : null;
}

/** "3 riders confirmed it since", "1 rider confirmed it since", or null for none. */
export function confirmedLine(stillTrue: number): string | null {
  if (stillTrue <= 0) return null;
  return `${stillTrue} ${stillTrue === 1 ? "rider" : "riders"} confirmed it since`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Short age for feed cards: "just now", "12m", "5h", "3d", then "12 Nov" after a week. */
export function shortAge(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const ms = now.getTime() - d.getTime();
  if (Number.isNaN(ms)) return "";
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days}d`;
  const label = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? label : `${label} ${d.getFullYear()}`;
}
