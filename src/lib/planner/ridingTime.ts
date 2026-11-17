/**
 * Riding time for a route: one rule for every place the planner shows a time
 * (the "Route calculated" message, the trip summary, the overview, route
 * options, stats). Mapbox's driving time is for a car at road speed; hill
 * roads in the Northeast take riders about half as long again, so routes
 * through the hills get a 1.5× buffer. Tested in src/lib/__tests__/ridingTime.test.ts.
 */

export const HILL_TIME_FACTOR = 1.5;

const HILL_KEYWORDS = [
  "pass", "valley", "tawang", "sela", "shillong", "cherrapunji", "ziro",
  "kohima", "aizawl", "gangtok", "darjeeling", "sikkim", "arunachal",
  "nagaland", "meghalaya", "mizoram", "manipur", "tripura",
];

/** True when any stop on the route is in the hills (by its name or address). */
export function isHillRoute(stops: { name: string; address?: string | null }[]): boolean {
  const text = stops.map((s) => `${s.name} ${s.address ?? ""}`.toLowerCase()).join(" ");
  return HILL_KEYWORDS.some((kw) => text.includes(kw));
}

/** The factor to apply to Mapbox's time: 1.5 on hill routes, else 1. */
export const timeFactor = (hill: boolean) => (hill ? HILL_TIME_FACTOR : 1);

/** Mapbox minutes → riding minutes. */
export function ridingMinutes(mapMinutes: number, hill: boolean): number {
  return mapMinutes * timeFactor(hill);
}

/** 615.6 → "10h 16m". Rounds to the minute first, so it never says "10h 60m". */
export function hoursMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  return `${Math.floor(total / 60)}h ${total % 60}m`;
}
