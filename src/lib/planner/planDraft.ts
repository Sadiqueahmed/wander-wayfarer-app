/**
 * The plan in progress, kept on the device ("Plan never forgets").
 *
 * Plan used to live only on the open screen: tap the permit link, come back,
 * and the route, dates and riders were gone. Now every edit is copied here, so
 * coming back to /plan (or reopening the app) picks up where the rider left.
 *
 * `synced` says the account already holds this exact plan; then the planner
 * opens the saved trip instead (it may have changed since, e.g. "Add this
 * night"). An unsynced copy (no signal, or not signed in) is restored as is.
 */
import type { DayPlan, TripData, Waypoint } from "@/types";

export const PLAN_DRAFT_KEY = "ridgeloom-plan-draft";

export interface PlanDraft {
  /** The saved trip this plan is, once it has one. */
  tripId: string | null;
  /** Whose plan it is (null: signed out). Another account's copy is ignored. */
  userId: string | null;
  tripData: TripData;
  waypoints: Waypoint[];
  dayPlans: DayPlan[];
  /** The account holds exactly this plan. */
  synced: boolean;
  savedAt: string;
}

/** A plan worth keeping: at least one end has a place. */
export const hasPlan = (waypoints: Waypoint[]): boolean => waypoints.some((w) => w.name.trim() !== "");

const storage = (): Storage | null => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

export function readPlanDraft(userId: string | null): PlanDraft | null {
  try {
    const raw = storage()?.getItem(PLAN_DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as PlanDraft;
    if (!d || !Array.isArray(d.waypoints) || !d.tripData || !hasPlan(d.waypoints)) return null;
    // A signed-out copy is fine to pick up after signing in; another account's isn't.
    if (d.userId && d.userId !== userId) return null;
    return { ...d, dayPlans: Array.isArray(d.dayPlans) ? d.dayPlans : [] };
  } catch {
    return null;
  }
}

export function writePlanDraft(draft: Omit<PlanDraft, "savedAt">): void {
  try {
    storage()?.setItem(PLAN_DRAFT_KEY, JSON.stringify({ ...draft, savedAt: new Date().toISOString() }));
  } catch {
    // Full or blocked storage: the account copy still works.
  }
}

/**
 * After a save: the kept copy belongs to this trip. `synced` is false when the
 * rider changed something while the save was on its way.
 */
export function notePlanDraftSaved(tripId: string, userId: string | null, synced: boolean): void {
  const d = readPlanDraft(userId);
  if (!d) return;
  writePlanDraft({ ...d, tripId, userId, synced });
}

export function clearPlanDraft(): void {
  try {
    storage()?.removeItem(PLAN_DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}

/**
 * What the planner does with a kept plan when it opens.
 *  - "open":    open the saved trip from the account (the copy is in sync).
 *  - "restore": put the kept copy back on screen (unsynced edits win).
 *  - "none":    nothing to pick up.
 * `linkedTripId` is a trip the link asked for (/plan?trip=…).
 */
export type DraftPickup = { kind: "open"; tripId: string } | { kind: "restore"; draft: PlanDraft } | { kind: "none" };

export function draftPickup(draft: PlanDraft | null, linkedTripId: string | undefined, hasOtherLink: boolean): DraftPickup {
  if (linkedTripId) {
    // The link's own trip, but this device holds newer, unsent edits to it.
    if (draft && draft.tripId === linkedTripId && !draft.synced) return { kind: "restore", draft };
    return { kind: "none" };
  }
  // A place, template or shared trip link starts a new plan.
  if (hasOtherLink || !draft) return { kind: "none" };
  if (draft.tripId && draft.synced) return { kind: "open", tripId: draft.tripId };
  return { kind: "restore", draft };
}
