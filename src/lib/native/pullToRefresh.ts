/**
 * Pull to refresh in the app (P11.8 A2b): the maths and the "may it start
 * here?" rule, kept apart from the DOM so they can be unit-tested.
 */

/** How far (after resistance) the rider must pull before letting go refreshes. */
export const PULL_TRIGGER = 64;
/** The spinner never travels further than this. */
export const PULL_MAX = 96;

/** Finger distance → spinner distance: half the pull, capped, so it feels weighted. */
export function pullDistance(dy: number): number {
  if (dy <= 0) return 0;
  return Math.min(dy * 0.5, PULL_MAX);
}

/** A mostly vertical, downward drag. Sideways swipes (photo rows, chips) never refresh. */
export function isPullGesture(dx: number, dy: number): boolean {
  return dy > 0 && Math.abs(dy) > Math.abs(dx) * 1.5;
}

/** Screens where a downward drag means something else: maps, the planner, Ride Mode, open chats. */
const NO_PULL_PREFIXES = ["/plan", "/road/ride", "/ride/join", "/watch/", "/messages", "/auth", "/welcome"];

/** Elements inside which a drag belongs to them (maps, sheets, their own scrolling). */
const NO_PULL_SELECTOR = ".mapboxgl-map, [role='dialog'], [data-no-pull], textarea, input, [contenteditable='true']";

export function pullAllowed({
  pathname,
  scrollY,
  overlayOpen,
  target,
}: {
  pathname: string;
  scrollY: number;
  overlayOpen: boolean;
  target: Element | null;
}): boolean {
  if (scrollY > 0 || overlayOpen) return false;
  const under = (p: string) => (p.endsWith("/") ? pathname.startsWith(p) : pathname === p || pathname.startsWith(`${p}/`));
  if (NO_PULL_PREFIXES.some(under)) return false;
  if (target?.closest(NO_PULL_SELECTOR)) return false;
  return true;
}
