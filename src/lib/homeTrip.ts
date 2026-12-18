/**
 * Words for the trip block on the app's Home hero (P11.8 B2, 02-home mockup):
 * "Next trip · in 13 days", "On the road", the route line under the title.
 * Pure, so the edge cases (today, tomorrow, no dates, a past start) are unit-tested.
 */
import type { ActiveTrip } from "@/hooks/useHome";
import { formatDateRange, formatDistance } from "@/lib/format";

const DAY = 86_400_000;

/** Midnight of a YYYY-MM-DD in local time, or null. */
const day = (s: string | null | undefined): number | null => {
  if (!s) return null;
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d).getTime();
};

/** The amber line above the trip title. */
export function tripEyebrow(trip: Pick<ActiveTrip, "status" | "start_date" | "end_date">, now = new Date()): string {
  if (trip.status === "active") return "On the road";
  const start = day(trip.start_date);
  if (start === null) return "Your next trip";
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((start - today) / DAY);
  if (days > 1) return `Next trip · in ${days} days`;
  if (days === 1) return "Next trip · tomorrow";
  if (days === 0) return "Next trip · today";
  // Started already but not switched to riding: still the trip they're working on.
  return "Your trip";
}

/** The title riders gave it, else "Start to End". */
export function tripTitle(trip: Pick<ActiveTrip, "title" | "start_location" | "end_location">): string {
  const title = trip.title?.trim();
  if (title) return title;
  return [trip.start_location, trip.end_location].filter(Boolean).join(" to ") || "Your trip";
}

/** The facts under the title: route (when the title doesn't already say it), dates, distance. */
export function tripFacts(trip: Pick<ActiveTrip, "title" | "start_location" | "end_location" | "start_date" | "end_date" | "total_distance">): string[] {
  const facts: string[] = [];
  const route = [trip.start_location, trip.end_location].filter(Boolean).join(" to ");
  if (route && trip.title?.trim()) facts.push(short(route));
  const dates = formatDateRange(trip.start_date, trip.end_date);
  if (dates) facts.push(dates.replace(/ \d{4}/g, ""));
  if (trip.total_distance && trip.total_distance > 0) facts.push(formatDistance(trip.total_distance));
  return facts;
}

/** "Guwahati, Assam to Tawang, Arunachal Pradesh" → "Guwahati to Tawang". */
const short = (route: string) =>
  route
    .split(" to ")
    .map((p) => p.split(",")[0].trim())
    .join(" to ");

/** The first part of a place name, to look up its photo ("Tawang, Arunachal Pradesh" → "Tawang"). */
export function placeKeyword(location: string | null | undefined): string | null {
  const first = (location ?? "").split(",")[0].trim();
  return first.length >= 3 ? first : null;
}

/** "Good morning / afternoon / evening" by the hour in India. */
export function greeting(now = new Date()): string {
  const h = Number(now.toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
