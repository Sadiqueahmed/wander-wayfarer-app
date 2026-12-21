/**
 * One rule for where a trip stands (trip system T0.2).
 *
 * Before this, Home asked for status "planning" (the database only allows draft, planned,
 * active, completed), so a trip being planned never showed; Me → Trips guessed from dates on
 * its own, and filed a "planned" trip with no dates under Past. Everything now asks here.
 *
 * Stored status (trips.status): draft → planned, kept honest on every save; completed when the
 * rider says "We made it". Stage adds what the dates say: on the road today, or ended but not
 * marked done. Pure, so the edge cases are unit-tested.
 */

export type TripStage = "draft" | "planned" | "riding" | "past" | "done";

type StatusFields = {
  status?: string | null;
  start_location?: string | null;
  end_location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  total_distance?: number | null;
};

/** Today as YYYY-MM-DD in local time (dates in trips are plain days, not instants). */
export const localDay = (now = new Date()): string => {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
};

const dayOf = (s: string | null | undefined) => (s ? s.slice(0, 10) : null);

/** Both ends on the map, a route worked out, and a start date: the plan is made. */
export function isPlanned(trip: StatusFields): boolean {
  return Boolean(trip.start_location?.trim() && trip.end_location?.trim() && dayOf(trip.start_date) && (trip.total_distance ?? 0) > 0);
}

/**
 * The status to write when the trip is saved. Never undoes "We made it" or a ride in progress;
 * otherwise draft until the plan is made, planned once it is (and back to draft if it's emptied).
 */
export function statusToSave(trip: StatusFields): "draft" | "planned" | "active" | "completed" {
  if (trip.status === "completed" || trip.status === "active") return trip.status;
  return isPlanned(trip) ? "planned" : "draft";
}

/** Where the trip stands today. */
export function tripStage(trip: StatusFields, now = new Date()): TripStage {
  if (trip.status === "completed") return "done";
  if (trip.status === "active" || trip.status === "ongoing") return "riding";
  const today = localDay(now);
  const start = dayOf(trip.start_date);
  const end = dayOf(trip.end_date) ?? start;
  if (start && end && start <= today && today <= end) return "riding";
  if (end && end < today) return "past";
  return isPlanned(trip) ? "planned" : "draft";
}

/** Plain words for a stage, for chips. */
export const STAGE_LABEL: Record<TripStage, string> = {
  draft: "Draft",
  planned: "Planned",
  riding: "On the road",
  past: "Past",
  done: "Done",
};

/**
 * The current trip: the one on the road today, else the one touched last that's still ahead
 * (draft or planned). A trip that has ended, or is done, is never current.
 */
export function pickCurrentTrip<T extends StatusFields & { updated_at?: string | null }>(trips: T[], now = new Date()): T | null {
  const byEdit = [...trips].sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""));
  const riding = byEdit.find((t) => tripStage(t, now) === "riding");
  if (riding) return riding;
  return byEdit.find((t) => ["draft", "planned"].includes(tripStage(t, now))) ?? null;
}
