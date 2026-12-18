/**
 * Cafe stops (R1.45): a cafe is a kind of place. These pure helpers turn a
 * cafe_details row into the short lines riders read before riding out.
 * Honest rules: no ratings, menus or prices; every cafe says when a rider
 * last confirmed it's open, and one not confirmed for a year counts as stale.
 */
import type { Tables } from "@/integrations/supabase/types";

export type CafeDetails = Tables<"cafe_details">;
export type CafeStatus = "open" | "closed_for_now" | "closed_for_good";
export type CafeAnswer = CafeStatus;
export type CafeChange = "new_hours" | "no_bike_parking" | "road_bad";
export type BikeParking = "none" | "few" | "plenty";

export const CAFE_ANSWERS: { value: CafeAnswer; label: string; hint: string }[] = [
  { value: "open", label: "Yes, it's open", hint: "Riders will see \"Rider confirmed · today\"." },
  { value: "closed_for_now", label: "Closed for now", hint: "Hidden from Home until someone confirms it again." },
  { value: "closed_for_good", label: "Closed for good", hint: "We check it, then take it off." },
];

export const CAFE_CHANGES: { value: CafeChange; label: string }[] = [
  { value: "new_hours", label: "New hours" },
  { value: "no_bike_parking", label: "No bike parking" },
  { value: "road_bad", label: "Road is bad" },
];

/** A cafe nobody confirmed for this long drops off the Home row. */
export const CAFE_STALE_DAYS = 365;

const DAY_LABELS: Record<string, string> = {
  mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun",
};

/** "07:00:00" → "7 am", "16:30:00" → "4:30 pm". Null for anything unreadable. */
export function formatCafeTime(value: string | null | undefined): string | null {
  const m = value?.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const suffix = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return min === 0 ? `${h12} ${suffix}` : `${h12}:${String(min).padStart(2, "0")} ${suffix}`;
}

/** "7 am – 6 pm · closed Mon", "Opens 7 am", or null when nothing is known. */
export function cafeHoursLine(d: Pick<CafeDetails, "opens_at" | "closes_at" | "closed_day"> | null | undefined): string | null {
  if (!d) return null;
  const opens = formatCafeTime(d.opens_at);
  const closes = formatCafeTime(d.closes_at);
  const day = d.closed_day ? DAY_LABELS[d.closed_day] : null;
  const hours = opens && closes ? `${opens} – ${closes}` : opens ? `Opens ${opens}` : closes ? `Closes ${closes}` : null;
  const parts = [hours, day ? `closed ${day}` : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

export function bikeParkingLabel(value: string | null | undefined): string | null {
  switch (value) {
    case "plenty":
      return "Plenty of bike parking";
    case "few":
      return "Room for a few bikes";
    case "none":
      return "No bike parking";
    default:
      return null;
  }
}

const DAY_MS = 86_400_000;

/** "Rider confirmed · 3 wk ago", or "Not confirmed by a rider yet". */
export function confirmedLine(lastConfirmedAt: string | null | undefined, now: Date = new Date()): string {
  if (!lastConfirmedAt) return "Not confirmed by a rider yet";
  const days = Math.floor((now.getTime() - new Date(lastConfirmedAt).getTime()) / DAY_MS);
  let when: string;
  if (days <= 0) when = "today";
  else if (days === 1) when = "yesterday";
  else if (days < 14) when = `${days} days ago`;
  else if (days < 60) when = `${Math.floor(days / 7)} wk ago`;
  else if (days < CAFE_STALE_DAYS) when = `${Math.floor(days / 30)} mo ago`;
  else when = "over a year ago";
  return `Rider confirmed · ${when}`;
}

/** Never confirmed, or not for a year: stays on Explore, drops off Home. */
export function isStale(lastConfirmedAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!lastConfirmedAt) return true;
  return now.getTime() - new Date(lastConfirmedAt).getTime() > CAFE_STALE_DAYS * DAY_MS;
}

/** The note riders see when a cafe isn't simply open. Null when it is. */
export function cafeStatusNote(status: string | null | undefined): string | null {
  if (status === "closed_for_now") return "A rider said it's closed for now. Check locally before you ride out.";
  if (status === "closed_for_good") return "This cafe has closed for good.";
  return null;
}
