/**
 * "Back to your trip": a page opened from Plan (Permits, Stays, rentals) gets
 * the planner's address in the link's router state, and shows a bar back to it.
 * The address carries ?trip=<id> once the trip is saved, so the same trip opens.
 */
import { useLocation } from "react-router-dom";

export interface BackToTripState {
  backTo: string;
}

/** Router state for a link that leaves Plan: come back here. */
export function useBackToHere(): BackToTripState {
  const { pathname, search } = useLocation();
  return { backTo: `${pathname}${search}` };
}

/** The planner address a page was opened from, if it was opened from Plan. */
export function backToTripOf(state: unknown): string | null {
  const backTo = (state as Partial<BackToTripState> | null)?.backTo;
  return typeof backTo === "string" && backTo.startsWith("/plan") ? backTo : null;
}
