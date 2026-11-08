import { haversineKm } from "@/lib/geo/corridor";
import type { Waypoint } from "@/types";

/**
 * Reorder the stops between a fixed start and end so the trip covers the least
 * straight-line distance. Up to EXACT_LIMIT middle stops are solved exactly;
 * more use nearest-neighbour plus 2-opt, which is close to best for trip-sized
 * lists. Straight-line distance is only a guide in the hills, so the caller
 * shows the road km once the route redraws.
 */

const EXACT_LIMIT = 8;

const placed = (wp: Waypoint) => wp.lat !== 0 && wp.lng !== 0;

const pathKm = (points: Waypoint[]) => {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += haversineKm(points[i - 1], points[i]);
  return km;
};

export type StopOrderResult =
  | { ok: true; waypoints: Waypoint[]; beforeKm: number; afterKm: number; changed: boolean }
  | { ok: false; reason: "no-ends" | "too-few" | "unplaced"; unplaced?: string[] };

function exactOrder(start: Waypoint, middle: Waypoint[], end: Waypoint): Waypoint[] {
  let best = middle;
  let bestKm = Infinity;
  const used = new Array(middle.length).fill(false);
  const current: Waypoint[] = [];

  const walk = (km: number, last: Waypoint) => {
    if (km >= bestKm) return;
    if (current.length === middle.length) {
      const total = km + haversineKm(last, end);
      if (total < bestKm) {
        bestKm = total;
        best = [...current];
      }
      return;
    }
    for (let i = 0; i < middle.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      current.push(middle[i]);
      walk(km + haversineKm(last, middle[i]), middle[i]);
      current.pop();
      used[i] = false;
    }
  };

  walk(0, start);
  return best;
}

function heuristicOrder(start: Waypoint, middle: Waypoint[], end: Waypoint): Waypoint[] {
  // Nearest neighbour from the start…
  const left = [...middle];
  const order: Waypoint[] = [];
  let last = start;
  while (left.length) {
    let pick = 0;
    for (let i = 1; i < left.length; i++) {
      if (haversineKm(last, left[i]) < haversineKm(last, left[pick])) pick = i;
    }
    last = left.splice(pick, 1)[0];
    order.push(last);
  }

  // …then 2-opt: reverse any stretch that shortens the whole path.
  const path = [start, ...order, end];
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 1; i < path.length - 2; i++) {
      for (let j = i + 1; j < path.length - 1; j++) {
        const before = haversineKm(path[i - 1], path[i]) + haversineKm(path[j], path[j + 1]);
        const after = haversineKm(path[i - 1], path[j]) + haversineKm(path[i], path[j + 1]);
        if (after < before - 1e-9) {
          path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse());
          improved = true;
        }
      }
    }
  }
  return path.slice(1, -1);
}

export function bestStopOrder(waypoints: Waypoint[]): StopOrderResult {
  const start = waypoints.find((wp) => wp.type === "start");
  const end = waypoints.find((wp) => wp.type === "end");
  if (!start || !end || !placed(start) || !placed(end)) return { ok: false, reason: "no-ends" };

  const middle = waypoints.filter((wp) => wp.type === "waypoint");
  const unplaced = middle.filter((wp) => !placed(wp)).map((wp) => wp.name || "an empty stop");
  if (unplaced.length) return { ok: false, reason: "unplaced", unplaced };
  if (middle.length < 2) return { ok: false, reason: "too-few" };

  const ordered = middle.length <= EXACT_LIMIT ? exactOrder(start, middle, end) : heuristicOrder(start, middle, end);
  const beforeKm = pathKm([start, ...middle, end]);
  const afterKm = pathKm([start, ...ordered, end]);
  // Keep the rider's order unless the new one is meaningfully shorter.
  const changed = afterKm < beforeKm - 0.5 && ordered.some((wp, i) => wp.id !== middle[i].id);

  return {
    ok: true,
    waypoints: changed ? [start, ...ordered, end] : [start, ...middle, end],
    beforeKm,
    afterKm: changed ? afterKm : beforeKm,
    changed,
  };
}

/** The ids of a waypoint list, in order: used to tell whether the route changed since. */
export const orderKey = (waypoints: Waypoint[]) => waypoints.map((wp) => wp.id).join("|");
