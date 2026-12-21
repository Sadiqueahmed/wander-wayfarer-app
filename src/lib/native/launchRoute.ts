/**
 * RR13: open straight to a live ride. When the app opens on Home while the
 * rider is in a live ride, take them to Ride Mode instead. Decided in one pure
 * function so it's easy to test.
 *
 * Online, the server's `my_active_live_ride` decides. Offline (no signal on a
 * hill), a local mark that Ride Mode keeps up to date stands in, as long as
 * it's fresh. Deep links and push taps open on another path, so they win.
 */

export const RIDE_MODE_PATH = "/road/ride";
export const LIVE_RIDE_MARK_KEY = "ridgeloom-live-ride";
/** A mark older than this is from a ride long over: don't trust it. */
export const MARK_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export interface LiveRideMark {
  id: string;
  /** When Ride Mode last saw the ride live (ms). */
  at: number;
}

export interface LaunchState {
  pathname: string;
  search: string;
  online: boolean;
  /** The server's answer: a ride id, null for none, undefined if unknown. */
  serverLiveId: string | null | undefined;
  mark: LiveRideMark | null;
  now: number;
}

export function decideLaunch(s: LaunchState): typeof RIDE_MODE_PATH | null {
  if (s.pathname !== "/" || s.search !== "") return null;
  if (s.serverLiveId !== undefined) return s.serverLiveId ? RIDE_MODE_PATH : null;
  if (s.online) return null;
  return s.mark && s.now - s.mark.at >= 0 && s.now - s.mark.at < MARK_MAX_AGE_MS ? RIDE_MODE_PATH : null;
}

export function readLiveRide(): LiveRideMark | null {
  try {
    const raw = localStorage.getItem(LIVE_RIDE_MARK_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<LiveRideMark>;
    return typeof v.id === "string" && typeof v.at === "number" ? { id: v.id, at: v.at } : null;
  } catch {
    return null;
  }
}

export function markLiveRide(id: string, now = Date.now()): void {
  try {
    localStorage.setItem(LIVE_RIDE_MARK_KEY, JSON.stringify({ id, at: now }));
  } catch {
    /* storage full or blocked: the online path still works */
  }
}

export function clearLiveRide(): void {
  try {
    localStorage.removeItem(LIVE_RIDE_MARK_KEY);
  } catch {
    /* nothing to clear */
  }
}
