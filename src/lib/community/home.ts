/** Small helpers for the Community home's side column (redesign slice a). */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The calendar tile ("Nov" / "27"). A plain date ("2026-12-01") is read as that
 * day, with no time-zone shift; a timestamp is shown in the rider's own zone.
 */
export function dateTile(value: string): { month: string; day: string } {
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (plain) return { month: MONTHS[Number(plain[2]) - 1] ?? "", day: String(Number(plain[3])) };
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { month: "", day: "" };
  return { month: MONTHS[d.getMonth()], day: String(d.getDate()) };
}

/** How many upcoming convoys ride to each festival, keyed by festival id. */
export function convoysByFestival(convoys: { festival_id: string | null }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of convoys) {
    if (c.festival_id) out.set(c.festival_id, (out.get(c.festival_id) ?? 0) + 1);
  }
  return out;
}

/** "1 convoy" / "3 convoys". */
export const convoyCount = (n: number) => `${n} ${n === 1 ? "convoy" : "convoys"}`;

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "today", "tomorrow", "in 12 days" (calendar days in the rider's zone); null once it's past. */
export function inDays(value: string, now: Date = new Date()): string | null {
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const d = plain ? new Date(Number(plain[1]), Number(plain[2]) - 1, Number(plain[3])) : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const n = Math.round((dayStart(d) - dayStart(now)) / 86_400_000);
  if (n < 0) return null;
  return n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
}

/** A festival's dates, short: "21 Nov", "1–10 Dec", "28 Nov – 2 Dec". */
export function festivalRange(start: string, end: string): string {
  const a = dateTile(start);
  const b = dateTile(end || start);
  if (!a.day) return "";
  if (!b.day || (a.day === b.day && a.month === b.month)) return `${a.day} ${a.month}`;
  return a.month === b.month ? `${a.day}–${b.day} ${a.month}` : `${a.day} ${a.month} – ${b.day} ${b.month}`;
}

/** This rider's answer on an event, or null (also when signed out). */
export function myRsvp(rsvps: readonly { user_id: string; status: string }[] | null | undefined, userId: string | null | undefined) {
  if (!userId) return null;
  const s = rsvps?.find((r) => r.user_id === userId)?.status;
  return s === "going" || s === "interested" ? s : null;
}

export type RsvpPerson = { full_name: string | null; avatar_url: string | null } | null;

/**
 * The faces shown next to "N going": going riders only, you first, at most
 * `max`. Riders whose profile didn't come back still get an initial.
 */
export function goingFaces<T extends { user_id: string; status: string; profile?: RsvpPerson }>(
  rsvps: readonly T[] | null | undefined,
  userId: string | null | undefined,
  max = 3,
): T[] {
  const going = (rsvps ?? []).filter((r) => r.status === "going");
  const mine = going.filter((r) => r.user_id === userId);
  const others = going.filter((r) => r.user_id !== userId);
  return [...mine, ...others].slice(0, max);
}

/** Convoys I started, or said going or interested to, for "Your convoys" on the profile. */
export function myConvoys<T extends { creator_id: string; rsvps?: readonly { user_id: string; status: string }[] | null }>(
  convoys: readonly T[],
  userId: string | null | undefined,
): T[] {
  if (!userId) return [];
  return convoys.filter((c) => c.creator_id === userId || myRsvp(c.rsvps, userId) !== null);
}
