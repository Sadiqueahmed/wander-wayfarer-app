/**
 * Clubs and club events (P6.2): kinds, form checks, filters and labels.
 * The database enforces the same limits (20261110120000_clubs_and_events.sql,
 * 20261202120000_festival_convoys.sql); these checks only give a friendly
 * message before the request.
 */

export const CLUB_KINDS = [
  { value: "biker_club", label: "Biker club" },
  { value: "travel_group", label: "Travel group" },
  { value: "trekking", label: "Trekking" },
  { value: "photography", label: "Photography" },
  { value: "culture", label: "Culture" },
  { value: "other", label: "Other" },
] as const;

export type ClubKind = (typeof CLUB_KINDS)[number]["value"];

export const EVENT_TYPES = [
  { value: "ride", label: "Ride" },
  { value: "meetup", label: "Meetup" },
  { value: "trek", label: "Trek" },
  { value: "cleanup", label: "Clean-up" },
  { value: "other", label: "Other" },
  // A ride to a festival. Always linked to one festival; the only kind that can be open (no club).
  { value: "convoy", label: "Convoy" },
] as const;

export type EventType = (typeof EVENT_TYPES)[number]["value"];

export type RsvpStatus = "going" | "interested";

export const LIMITS = {
  clubName: [3, 80],
  clubDescription: 300,
  clubAbout: 3000,
  clubRules: 2000,
  city: 80,
  eventTitle: [3, 120],
  eventDescription: 2000,
  location: 200,
  maxAttendees: 1000,
  nightStop: 200,
  pillionSeats: 100,
} as const;

export const VEHICLES = [
  { value: "bike", label: "Bikes" },
  { value: "car", label: "Cars" },
] as const;
export type Vehicle = (typeof VEHICLES)[number]["value"];

/** A WhatsApp group invite link, the only kind a convoy may carry (same rule as the database). */
export const WHATSAPP_GROUP_RE = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{10,40}$/;

/** Route choice in the convoy form: none, keep the saved snapshot, or copy a trip (its id). */
export const ROUTE_NONE = "";
export const ROUTE_KEEP = "keep";

export function clubKindLabel(kind: string | null | undefined): string {
  return CLUB_KINDS.find((k) => k.value === kind)?.label ?? "Club";
}

export function eventTypeLabel(type: string | null | undefined): string {
  return EVENT_TYPES.find((t) => t.value === type)?.label ?? "Event";
}

export interface ClubDraft {
  name: string;
  community_type: ClubKind;
  city: string;
  description: string;
  about: string;
  rules: string;
  is_private: boolean;
}

export const EMPTY_CLUB: ClubDraft = {
  name: "",
  community_type: "biker_club",
  city: "",
  description: "",
  about: "",
  rules: "",
  is_private: false,
};

/** The first problem with a club form, or null. */
export function clubDraftError(d: ClubDraft): string | null {
  const name = d.name.trim();
  if (name.length < LIMITS.clubName[0]) return "Give the club a name (at least 3 characters).";
  if (name.length > LIMITS.clubName[1]) return "Keep the name under 80 characters.";
  if (!CLUB_KINDS.some((k) => k.value === d.community_type)) return "Pick what kind of club it is.";
  if (d.city.trim().length > LIMITS.city) return "Keep the city under 80 characters.";
  if (d.description.trim().length > LIMITS.clubDescription) return "Keep the one-line summary under 300 characters.";
  if (d.about.trim().length > LIMITS.clubAbout) return "Keep the About under 3000 characters.";
  if (d.rules.trim().length > LIMITS.clubRules) return "Keep the rules under 2000 characters.";
  return null;
}

/** Row values for insert/update: trimmed, blanks become null. */
export function clubDraftToRow(d: ClubDraft) {
  const blank = (s: string) => s.trim() || null;
  return {
    name: d.name.trim(),
    community_type: d.community_type,
    city: blank(d.city),
    description: blank(d.description),
    about: blank(d.about),
    rules: blank(d.rules),
    is_private: d.is_private,
  };
}

/** How a convoy rides (R1.45f). Shown as a chip on the convoy card. */
export const PACES = [
  { value: "easy", label: "Easy pace", hint: "Photo stops, no rush" },
  { value: "steady", label: "Steady pace", hint: "Regular breaks" },
  { value: "quick", label: "Quick pace", hint: "Few stops" },
] as const;
export type Pace = (typeof PACES)[number]["value"];
export const paceLabel = (pace: string | null | undefined): string | null => PACES.find((p) => p.value === pace)?.label ?? null;

export interface EventDraft {
  title: string;
  event_type: EventType;
  /** `datetime-local` value, e.g. "2026-12-01T07:30". */
  starts: string;
  ends: string;
  location: string;
  description: string;
  /** Empty = no limit. */
  max_attendees: string;
  /** The festival a convoy rides to (`northeast_events.id`); empty for other kinds. */
  festival_id: string;
  /** The cafe a cafe ride goes to (`destinations.id`, R1.45f); empty otherwise. A convoy has one or the other. */
  destination_id: string;
  /** How the convoy rides; empty = not said. */
  pace: Pace | "";
  /** Convoy plan (step 2). The meeting pin is [lng, lat]. */
  meeting: [number, number] | null;
  night_stop: string;
  vehicles: Vehicle[];
  /** Empty = not said. */
  pillion_seats: string;
  /** ROUTE_NONE, ROUTE_KEEP or a saved trip's id. Saved with set_convoy_route, not as a column. */
  route_trip: string;
  /** Saved to convoy_links, not as a column. */
  whatsapp_url: string;
}

export const EMPTY_EVENT: EventDraft = {
  title: "",
  event_type: "ride",
  starts: "",
  ends: "",
  location: "",
  description: "",
  max_attendees: "",
  festival_id: "",
  destination_id: "",
  pace: "",
  meeting: null,
  night_stop: "",
  vehicles: [],
  pillion_seats: "",
  route_trip: ROUTE_NONE,
  whatsapp_url: "",
};

/** An existing event as form values, for editing. */
export function eventToDraft(e: {
  title: string;
  event_type: string;
  event_date: string;
  end_date: string | null;
  location: string | null;
  description: string | null;
  max_attendees: number | null;
  festival_id?: string | null;
  destination_id?: string | null;
  pace?: string | null;
  meeting_lat?: number | null;
  meeting_lng?: number | null;
  night_stop?: string | null;
  vehicles?: string[] | null;
  pillion_seats?: number | null;
  route?: unknown;
}, whatsappUrl = ""): EventDraft {
  return {
    title: e.title,
    event_type: e.event_type as EventType,
    starts: toLocalInput(e.event_date),
    ends: toLocalInput(e.end_date),
    location: e.location ?? "",
    description: e.description ?? "",
    max_attendees: e.max_attendees ? String(e.max_attendees) : "",
    festival_id: e.festival_id ?? "",
    destination_id: e.destination_id ?? "",
    pace: PACES.some((p) => p.value === e.pace) ? (e.pace as Pace) : "",
    meeting: e.meeting_lat != null && e.meeting_lng != null ? [e.meeting_lng, e.meeting_lat] : null,
    night_stop: e.night_stop ?? "",
    vehicles: (e.vehicles ?? []).filter((v): v is Vehicle => VEHICLES.some((x) => x.value === v)),
    pillion_seats: e.pillion_seats != null ? String(e.pillion_seats) : "",
    route_trip: e.route ? ROUTE_KEEP : ROUTE_NONE,
    whatsapp_url: whatsappUrl,
  };
}

/** The first problem with an event form, or null. `now` is injectable for tests. */
export function eventDraftError(d: EventDraft, now: Date = new Date()): string | null {
  const title = d.title.trim();
  if (title.length < LIMITS.eventTitle[0]) return "Give the event a title (at least 3 characters).";
  if (title.length > LIMITS.eventTitle[1]) return "Keep the title under 120 characters.";
  if (!EVENT_TYPES.some((t) => t.value === d.event_type)) return "Pick what kind of event it is.";
  if (d.event_type === "convoy" && !d.festival_id && !d.destination_id) return "Pick the festival this convoy rides to.";
  const starts = d.starts ? new Date(d.starts) : null;
  if (!starts || Number.isNaN(starts.getTime())) return "Add a start date and time.";
  if (starts.getTime() <= now.getTime()) return "The start has to be in the future.";
  if (d.ends) {
    const ends = new Date(d.ends);
    if (Number.isNaN(ends.getTime())) return "The end date isn't valid.";
    if (ends.getTime() < starts.getTime()) return "The end can't be before the start.";
  }
  if (d.location.trim().length > LIMITS.location) return "Keep the meeting point under 200 characters.";
  if (d.description.trim().length > LIMITS.eventDescription) return "Keep the details under 2000 characters.";
  if (d.max_attendees.trim()) {
    const n = Number(d.max_attendees);
    if (!Number.isInteger(n) || n < 1 || n > LIMITS.maxAttendees) return "Spots must be a whole number from 1 to 1000.";
  }
  if (d.night_stop.trim().length > LIMITS.nightStop) return "Keep the night stop under 200 characters.";
  if (d.pillion_seats.trim()) {
    const n = Number(d.pillion_seats);
    if (!Number.isInteger(n) || n < 0 || n > LIMITS.pillionSeats) return "Pillion seats must be a whole number from 0 to 100.";
  }
  if (d.whatsapp_url.trim() && !WHATSAPP_GROUP_RE.test(d.whatsapp_url.trim()))
    return "Paste a WhatsApp group invite link (it starts with https://chat.whatsapp.com/).";
  return null;
}

export function eventDraftToRow(d: EventDraft) {
  return {
    title: d.title.trim(),
    event_type: d.event_type,
    event_date: new Date(d.starts).toISOString(),
    end_date: d.ends ? new Date(d.ends).toISOString() : null,
    location: d.location.trim() || null,
    description: d.description.trim() || null,
    max_attendees: d.max_attendees.trim() ? Number(d.max_attendees) : null,
    // A convoy rides to a cafe or a festival, never both (the cafe wins: it's only set from a cafe page).
    destination_id: d.event_type === "convoy" ? d.destination_id || null : null,
    festival_id: d.event_type === "convoy" && !d.destination_id ? d.festival_id || null : null,
    pace: d.event_type === "convoy" ? d.pace || null : null,
    // The plan only belongs to convoys; other kinds clear it.
    meeting_lat: d.event_type === "convoy" && d.meeting ? d.meeting[1] : null,
    meeting_lng: d.event_type === "convoy" && d.meeting ? d.meeting[0] : null,
    night_stop: d.event_type === "convoy" ? d.night_stop.trim() || null : null,
    vehicles: d.event_type === "convoy" ? d.vehicles : [],
    pillion_seats: d.event_type === "convoy" && d.pillion_seats.trim() ? Number(d.pillion_seats) : null,
  };
}

/** ISO timestamp → `datetime-local` value in the viewer's time zone. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface FilterableClub {
  name: string;
  community_type: string | null;
  city: string | null;
  description: string | null;
}

/** Clubs matching a kind ("all" for any) and a search over name, city and summary. */
export function filterClubs<T extends FilterableClub>(clubs: T[], kind: string, query: string): T[] {
  const q = query.trim().toLowerCase();
  return clubs.filter((c) => {
    if (kind !== "all" && c.community_type !== kind) return false;
    if (!q) return true;
    return [c.name, c.city, c.description].some((s) => s?.toLowerCase().includes(q));
  });
}

/** How many clubs of each kind, for the filter chips. */
export function countByKind(clubs: Pick<FilterableClub, "community_type">[]): Record<string, number> {
  const out: Record<string, number> = { all: clubs.length };
  for (const c of clubs) {
    const k = c.community_type ?? "other";
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

export interface TimedEvent {
  event_date: string;
  end_date: string | null;
}

/** An event is over once its end (or its start, if it has no end) has passed. */
export function isEventOver(e: TimedEvent, now: Date = new Date()): boolean {
  return new Date(e.end_date ?? e.event_date).getTime() <= now.getTime();
}

/** Upcoming soonest first; past most recent first. */
export function splitEvents<T extends TimedEvent>(events: T[], now: Date = new Date()): { upcoming: T[]; past: T[] } {
  const upcoming: T[] = [];
  const past: T[] = [];
  for (const e of events) (isEventOver(e, now) ? past : upcoming).push(e);
  const t = (e: T) => new Date(e.event_date).getTime();
  upcoming.sort((a, b) => t(a) - t(b));
  past.sort((a, b) => t(b) - t(a));
  return { upcoming, past };
}

export interface RsvpCounts {
  going: number;
  interested: number;
}

export function countRsvps(rsvps: { status: string }[]): RsvpCounts {
  let going = 0;
  let interested = 0;
  for (const r of rsvps) {
    if (r.status === "going") going++;
    else if (r.status === "interested") interested++;
  }
  return { going, interested };
}

/** "12 going · 3 interested", "8 of 10 going", "Full: 10 of 10 going". */
export function rsvpSummary(counts: RsvpCounts, max: number | null): string {
  const going = max ? `${counts.going} of ${max} going` : `${counts.going} going`;
  const parts = [max && counts.going >= max ? `Full: ${going}` : going];
  if (counts.interested > 0) parts.push(`${counts.interested} interested`);
  return parts.join(" · ");
}

export function isEventFull(counts: RsvpCounts, max: number | null): boolean {
  return !!max && counts.going >= max;
}

/** "Sat 6 Dec, 7:30 am" (with "– 5:00 pm" or "– Sun 7 Dec" when it ends later). */
export function eventWhen(e: TimedEvent, locale = "en-IN"): string {
  const start = new Date(e.event_date);
  const day = (d: Date) => d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
  const time = (d: Date) => d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  let out = `${day(start)}, ${time(start)}`;
  if (e.end_date) {
    const end = new Date(e.end_date);
    out += start.toDateString() === end.toDateString() ? ` – ${time(end)}` : ` – ${day(end)}`;
  }
  return out;
}

/** Short message for a database error from a club or event write. */
export function clubErrorMessage(error: { code?: string; message?: string } | null | undefined, fallback: string): string {
  const msg = error?.message ?? "";
  if (msg.includes("club_limit")) return "You can start up to 3 clubs a day. Try again tomorrow.";
  if (msg.includes("event_full")) return "Sorry, this event just filled up.";
  if (msg.includes("convoy_limit")) return "You can start up to 3 open convoys a day. Try again tomorrow.";
  if (msg.includes("meeting_check")) return "Drop the meeting pin in the Northeast or the plains next to it.";
  if (msg.includes("whatsapp_url_check")) return "Paste a WhatsApp group invite link (it starts with https://chat.whatsapp.com/).";
  if (msg.includes("no route yet")) return "That trip has no route yet. Open it in the planner and save the route first.";
  if (msg.includes("festival_over")) return "That festival is over or no longer listed. Pick one that's still coming up.";
  if (msg.includes("cafe_closed")) return "This cafe has closed, so a ride can't go there.";
  if (error?.code === "23505") return "That's already done.";
  if (error?.code === "42501") return "You don't have permission to do that here.";
  if (error?.code === "23514") return "Something in the form is too long or not allowed. Check it and try again.";
  return fallback;
}

/** Club page tabs (P6.3), kept in `?tab=` so notifications can open Members or Events. */
export const CLUB_TABS = ["events", "posts", "members", "about"] as const;
export type ClubTab = (typeof CLUB_TABS)[number];

export function readClubTab(value: string | null | undefined): ClubTab {
  const v = (value ?? "").trim().toLowerCase();
  return (CLUB_TABS as readonly string[]).includes(v) ? (v as ClubTab) : "events";
}
