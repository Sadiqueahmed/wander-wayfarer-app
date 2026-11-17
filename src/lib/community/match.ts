/**
 * Explorer Match (P6.4): travel windows and how matches are explained.
 * Who matches whom is decided in the database (explorer_matches()).
 */
import { NE_STATES } from "@/lib/places";

export const MAX_WINDOW_STATES = 3;
export const MAX_WINDOW_DAYS = 61; // start and end inclusive: a 60-day gap
export const MAX_UPCOMING_WINDOWS = 3;
export const NOTE_MAX = 200;

export const TRAVEL_MODES = [
  { value: "motorbike", label: "Motorbike" },
  { value: "car", label: "Car" },
  { value: "public", label: "Bus / shared taxi" },
  { value: "any", label: "Open to anything" },
] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number]["value"];

export type NeState = (typeof NE_STATES)[number]["value"];

export interface WindowDraft {
  states: NeState[];
  start: string; // yyyy-mm-dd
  end: string;
  mode: TravelMode;
  note: string;
}

export const EMPTY_WINDOW: WindowDraft = { states: [], start: "", end: "", mode: "any", note: "" };

export interface TravelWindow {
  id: string;
  states: string[];
  start_date: string;
  end_date: string;
  travel_mode: string;
  note: string | null;
}

/** yyyy-mm-dd for a local date. */
export function isoDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Whole days from a to b (yyyy-mm-dd), b - a. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86_400_000);
}

/** Null when the window can be saved, otherwise what to fix. Mirrors the database rules. */
export function windowDraftError(d: WindowDraft, today: string = isoDay(new Date())): string | null {
  if (d.states.length === 0) return "Pick at least one state.";
  if (d.states.length > MAX_WINDOW_STATES) return `Pick up to ${MAX_WINDOW_STATES} states.`;
  if (!d.start || !d.end) return "Add your dates.";
  if (d.end < d.start) return "The end date is before the start.";
  if (d.end < today) return "Those dates have already passed.";
  if (daysBetween(today, d.start) > 365) return "Pick dates within the next year.";
  if (daysBetween(d.start, d.end) + 1 > MAX_WINDOW_DAYS) return "Keep a window to 60 days or less.";
  if (d.note.length > NOTE_MAX) return `Keep the note under ${NOTE_MAX} characters.`;
  return null;
}

export function toDraft(w: TravelWindow): WindowDraft {
  return {
    states: w.states as NeState[],
    start: w.start_date,
    end: w.end_date,
    mode: (TRAVEL_MODES.some((m) => m.value === w.travel_mode) ? w.travel_mode : "any") as TravelMode,
    note: w.note ?? "",
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parts = (iso: string) => ({ y: +iso.slice(0, 4), m: +iso.slice(5, 7) - 1, d: +iso.slice(8, 10) });

/** "12 Dec", "12–15 Dec", "28 Dec – 3 Jan", with the year only when it isn't this year. */
export function formatRange(start: string, end: string, thisYear: number = new Date().getFullYear()): string {
  const a = parts(start);
  const b = parts(end);
  const yr = (y: number) => (y !== thisYear ? ` ${y}` : "");
  if (start === end) return `${a.d} ${MONTHS[a.m]}${yr(a.y)}`;
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${MONTHS[a.m]}${yr(a.y)}`;
  if (a.y === b.y) return `${a.d} ${MONTHS[a.m]} – ${b.d} ${MONTHS[b.m]}${yr(a.y)}`;
  return `${a.d} ${MONTHS[a.m]} ${a.y} – ${b.d} ${MONTHS[b.m]} ${b.y}`;
}

/** "Arunachal Pradesh" → "Arunachal" for chips. */
export function stateLabel(state: string): string {
  return NE_STATES.find((s) => s.value === state)?.label ?? state;
}

export function joinStates(states: string[]): string {
  const names = states.map(stateLabel);
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function modeLabel(mode: string): string {
  return TRAVEL_MODES.find((m) => m.value === mode)?.label ?? "Open to anything";
}

export interface MatchLike {
  shared_states: string[];
  overlap_start: string;
  overlap_end: string;
  overlap_days: number;
  shared_interests: string[];
  travel_mode: string;
}

/** Why two people match, most important first: places, dates, interests. */
export function matchReasons(m: MatchLike, myMode?: string, thisYear?: number): string[] {
  const out = [
    `Both in ${joinStates(m.shared_states)}`,
    `${m.overlap_days} day${m.overlap_days === 1 ? "" : "s"} together · ${formatRange(m.overlap_start, m.overlap_end, thisYear)}`,
  ];
  if (m.shared_interests.length) {
    const shown = m.shared_interests.slice(0, 3).join(", ");
    const more = m.shared_interests.length - 3;
    out.push(`Both into ${shown}${more > 0 ? ` +${more}` : ""}`);
  }
  if (myMode && myMode !== "any" && m.travel_mode === myMode) out.push(`Both on a ${modeLabel(myMode).toLowerCase()}`);
  return out;
}

/** The friend-request note sent from a match. */
export function sayHiMessage(m: Pick<MatchLike, "shared_states" | "overlap_start" | "overlap_end">, thisYear?: number): string {
  return `Hi! Explorer Match says we're both in ${joinStates(m.shared_states)} around ${formatRange(m.overlap_start, m.overlap_end, thisYear)}. Want to connect?`;
}

/** Turns a database error from saving a window into words. */
export function windowErrorMessage(err: unknown): string {
  const e = (err ?? {}) as { code?: string; message?: string };
  const msg = e.message ?? "";
  if (e.code === "P0001" && msg) return msg;
  if (e.code === "42501") return "Sign in to post a travel window.";
  if (/states_check/.test(msg)) return `Pick 1 to ${MAX_WINDOW_STATES} Northeast states.`;
  if (/dates_check/.test(msg)) return "Check the dates: the end can't be before the start, and 60 days at most.";
  return "Couldn't save. Please try again.";
}

/** The one line on the "Riders on your route" card, e.g. "3 riders on your dates". */
export function ridersOnRouteLine(count: number): string {
  const n = Math.max(0, Math.floor(count || 0));
  if (n === 0) return "No one on your dates yet";
  return `${n} ${n === 1 ? "rider" : "riders"} on your dates`;
}
