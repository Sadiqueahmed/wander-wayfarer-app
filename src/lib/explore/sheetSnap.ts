/**
 * Explore's phone list as a real draggable sheet (R1.52, owner 2026-12-19:
 * "I cannot drag down even more than half of the map"). The map's height is
 * what moves: up (the strip), middle (about half the screen) and down (mostly
 * map, the list's title still peeking so it can come back up).
 */

export type SnapId = "up" | "mid" | "down";

export interface Snaps {
  up: number;
  mid: number;
  down: number;
}

/** What of the list stays on screen when the sheet is down: the grip and the title. */
export const PEEK = 150;

/**
 * Map heights for each resting point.
 * @param strip the strip's normal height (14rem, or 18rem from 640px)
 * @param room viewport height under the top bar and above the bottom nav
 */
export function snapHeights(strip: number, room: number): Snaps {
  const down = Math.max(strip, Math.round(room - PEEK));
  const mid = Math.min(down, Math.max(strip, Math.round(room * 0.5)));
  return { up: strip, mid, down };
}

export const clampHeight = (h: number, s: Snaps) => Math.min(s.down, Math.max(s.up, h));

/**
 * Where a let-go sheet rests. A quick flick (|velocity| > 0.5 px/ms) goes one
 * step in its direction; otherwise the nearest resting point wins.
 * Velocity is the map's growth: positive = dragged down (more map).
 */
export function restingSnap(height: number, velocity: number, s: Snaps): SnapId {
  const order: SnapId[] = ["up", "mid", "down"];
  const nearest = order.reduce((best, id) => (Math.abs(s[id] - height) < Math.abs(s[best] - height) ? id : best), "up" as SnapId);
  if (Math.abs(velocity) <= 0.5) return nearest;
  if (velocity > 0) return order.find((id) => s[id] > height + 4) ?? "down";
  return [...order].reverse().find((id) => s[id] < height - 4) ?? "up";
}
