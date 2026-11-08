import { describe, expect, it } from "vitest";
import { bestStopOrder, orderKey } from "@/lib/planner/stopOrder";
import type { Waypoint } from "@/types";

const wp = (id: string, lat: number, lng: number, type: Waypoint["type"] = "waypoint"): Waypoint => ({ id, name: id, lat, lng, type });

// Real towns roughly west → east along NH-27/NH-15.
const GUWAHATI = wp("guwahati", 26.1445, 91.7362, "start");
const NAGAON = wp("nagaon", 26.3464, 92.684);
const JORHAT = wp("jorhat", 26.7509, 94.2037);
const SIVASAGAR = wp("sivasagar", 26.9826, 94.6425);
const DIBRUGARH = wp("dibrugarh", 27.4728, 94.912, "end");

describe("bestStopOrder", () => {
  it("puts zig-zagging stops back in road order, keeping start and end", () => {
    const out = bestStopOrder([GUWAHATI, SIVASAGAR, NAGAON, JORHAT, DIBRUGARH]);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.waypoints.map((w) => w.id)).toEqual(["guwahati", "nagaon", "jorhat", "sivasagar", "dibrugarh"]);
    expect(out.changed).toBe(true);
    expect(out.afterKm).toBeLessThan(out.beforeKm);
  });

  it("leaves an already-good order alone", () => {
    const out = bestStopOrder([GUWAHATI, NAGAON, JORHAT, SIVASAGAR, DIBRUGARH]);
    expect(out.ok && out.changed).toBe(false);
    if (out.ok) expect(out.afterKm).toBe(out.beforeKm);
  });

  it("matches the exact answer with the heuristic on long lists", () => {
    // 10 stops on a line, shuffled: the best order is the sorted one.
    const start = wp("s", 26, 90, "start");
    const end = wp("e", 26, 91.1, "end");
    const middle = [3, 9, 1, 7, 5, 10, 2, 8, 4, 6].map((n) => wp(`m${n}`, 26, 90 + n / 10));
    const out = bestStopOrder([start, ...middle, end]);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.waypoints.map((w) => w.id)).toEqual(["s", ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `m${n}`), "e"]);
  });

  it("explains why it can't reorder", () => {
    expect(bestStopOrder([NAGAON, JORHAT])).toEqual({ ok: false, reason: "no-ends" });
    expect(bestStopOrder([GUWAHATI, NAGAON, DIBRUGARH])).toEqual({ ok: false, reason: "too-few" });
    expect(bestStopOrder([GUWAHATI, NAGAON, wp("Ziro", 0, 0), DIBRUGARH])).toEqual({ ok: false, reason: "unplaced", unplaced: ["Ziro"] });
  });

  it("orderKey changes when the order does", () => {
    expect(orderKey([GUWAHATI, NAGAON])).not.toBe(orderKey([NAGAON, GUWAHATI]));
  });
});
