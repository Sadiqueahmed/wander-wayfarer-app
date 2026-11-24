/**
 * When the website looks for, and switches to, a new version (R1.17).
 *
 * The browser only checks for a new service worker when a page is loaded, and
 * a home-screen app or a long-lived tab is resumed, not reloaded. So riders
 * stayed on an old version until they closed Ridgeloom completely. Now the
 * page asks for updates itself, and applies a downloaded one at a safe moment.
 * Pure rules here; the wiring is components/AppUpdater.tsx.
 */

/** Look for a new version this often while the page stays open. */
export const UPDATE_CHECK_EVERY_MS = 60 * 60 * 1000;
/** And when it comes back to the screen, but not more than this often. */
export const UPDATE_CHECK_MIN_GAP_MS = 5 * 60 * 1000;

/** Says whether to check now; remembers the last check. */
export function createUpdateThrottle(minGapMs = UPDATE_CHECK_MIN_GAP_MS) {
  let last = -Infinity;
  return (now: number): boolean => {
    if (now - last < minGapMs) return false;
    last = now;
    return true;
  };
}

/**
 * A downloaded update is applied (one reload) on the rider's next move to
 * another page, which already redraws the screen, except into or out of
 * Ride Mode: never reload the screen someone is riding with.
 */
export function safeToApplyUpdate(from: string, to: string): boolean {
  if (from === to) return false;
  const riding = (p: string) => p === "/road/ride" || p.startsWith("/road/ride/");
  return !riding(from) && !riding(to);
}
