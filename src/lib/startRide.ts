/**
 * "Start my ride" (R1.57a): the start panel's choices, as plain functions.
 *
 * One trip list: the rider's trips saved on the server (a ride can start from
 * those) joined with the trips saved on this phone for offline (Ride Mode reads
 * what's ahead from those, even with no signal). A trip saved both ways is one
 * row. Packs saved since T0.3 carry the trip's id; older ones (a pack's own id
 * is a slug of its title) are matched by title, then by start and end.
 */
import { shortName } from "@/lib/route-intel/landmarks";

export interface ServerTrip {
  id: string;
  title: string;
  start_location: string;
  end_location: string;
  /** Planned riding time in minutes, when the planner knew it. */
  duration?: number | null;
}

export interface PackSummary {
  id: string;
  /** The saved trip it was made from, when known (T0.3). */
  tripId?: string;
  title: string;
  from: string;
  to: string;
  durationMin: number;
}

export interface TripChoice {
  key: string;
  title: string;
  /** "Guwahati → Tawang". */
  route: string;
  /** Start a live ride from this trip. Null for a trip saved only on this phone. */
  serverTripId: string | null;
  /** The offline pack, so Ride Mode works with no signal. */
  packId: string | null;
  durationMin: number | null;
}

const norm = (s: string) => shortName(s ?? "").trim().toLowerCase();

/** The offline pack saved for this trip, if any. */
export function packForTrip<P extends PackSummary>(trip: ServerTrip, packs: readonly P[]): P | undefined {
  const byId = packs.find((p) => p.tripId === trip.id);
  if (byId) return byId;
  // Another trip's pack never stands in for this one.
  packs = packs.filter((p) => !p.tripId);
  const title = trip.title.trim();
  if (title) {
    const byTitle = packs.find((p) => p.title.trim() === title);
    if (byTitle) return byTitle;
  }
  const from = norm(trip.start_location);
  const to = norm(trip.end_location);
  if (!from || !to) return undefined;
  return packs.find((p) => norm(p.from) === from && norm(p.to) === to);
}

const routeText = (from: string, to: string) => {
  const a = shortName(from ?? "").trim();
  const b = shortName(to ?? "").trim();
  return a && b ? `${a} → ${b}` : a || b;
};

/** Server trips first (newest first, as given), then trips only on this phone. */
export function tripChoices(server: readonly ServerTrip[], packs: readonly PackSummary[]): TripChoice[] {
  const used = new Set<string>();
  const rows: TripChoice[] = server.map((t) => {
    const pack = packForTrip(t, packs.filter((p) => !used.has(p.id)));
    if (pack) used.add(pack.id);
    const minutes = typeof t.duration === "number" && t.duration > 0 ? t.duration : pack && pack.durationMin > 0 ? pack.durationMin : null;
    return {
      key: `trip:${t.id}`,
      title: t.title.trim() || routeText(t.start_location, t.end_location) || "Untitled trip",
      route: routeText(t.start_location, t.end_location),
      serverTripId: t.id,
      packId: pack?.id ?? null,
      durationMin: minutes,
    };
  });
  for (const p of packs) {
    if (used.has(p.id)) continue;
    rows.push({
      key: `pack:${p.id}`,
      title: p.title,
      route: routeText(p.from, p.to),
      serverTripId: null,
      packId: p.id,
      durationMin: p.durationMin > 0 ? p.durationMin : null,
    });
  }
  return rows;
}

/** "17:30" for a time input, in the phone's time. */
export function toTimeInput(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * A suggested "arrive by": the planned riding time plus a fifth for stops, from
 * now, rounded up to the next quarter hour. Null without a riding time.
 */
export function arriveByFor(durationMin: number | null, now = new Date()): Date | null {
  if (!durationMin || durationMin <= 0) return null;
  const at = new Date(now.getTime() + Math.round(durationMin * 1.2) * 60_000);
  const q = 15 * 60_000;
  return new Date(Math.ceil(at.getTime() / q) * q);
}

/** Longest ride a single "arrive by" can cover (the server allows 3 days). */
const MAX_AHEAD_MS = 3 * 24 * 60 * 60_000;

/**
 * "17:30" → the next time it's 17:30: today, or tomorrow if that's already
 * passed (a few minutes' grace for a slow tap). Null for an empty or bad value.
 */
export function arriveByFrom(value: string, now = new Date()): Date | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const at = new Date(now);
  at.setHours(h, min, 0, 0);
  if (at.getTime() < now.getTime() - 5 * 60_000) at.setDate(at.getDate() + 1);
  return at.getTime() - now.getTime() <= MAX_AHEAD_MS ? at : null;
}

/** "Today, 5:30 pm" / "Tomorrow, 9:00 am", for under the time box. */
export function arriveByLabel(at: Date, now = new Date()): string {
  const time = at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const diffDays = Math.round((new Date(at).setHours(0, 0, 0, 0) - day.getTime()) / 86_400_000);
  return `${diffDays === 0 ? "Today" : diffDays === 1 ? "Tomorrow" : at.toLocaleDateString([], { weekday: "long" })}, ${time}`;
}

/** The ride's name the server will use, so the button can say it. */
export function rideTitleFor(choice: TripChoice | null, destName: string | null): string {
  if (choice) return choice.title;
  return destName ? `Riding to ${shortName(destName)}` : "My ride";
}

/** "1h 12m" / "8 min". */
export function ridingForText(startedAt: string, now = Date.now()): string {
  const min = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 60_000));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}m`;
}
