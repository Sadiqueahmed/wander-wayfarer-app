import { describe, expect, it } from "vitest";
import {
  AHEAD_MAX_KM,
  MAX_ROUTE_CELLS,
  addFix,
  ahead,
  aheadKm,
  angleDiff,
  bearingDeg,
  headingFromFixes,
  makeAnchor,
  makeFrame,
  nearRoute,
  needsRefresh,
  routeBox,
  routeCells,
  signalAhead,
  unionBy,
  type Fix,
} from "@/lib/ride";
import type { NetworkReport } from "@/lib/network";

// ~1.11 km per 0.01° of latitude. A straight road due north from Tezpur.
const at = (lat: number, lng = 92.8) => ({ lat, lng });
const ROAD = Array.from({ length: 101 }, (_, i) => at(26.6 + i * 0.01)); // ~111 km north
const fix = (lat: number, t: number, accuracy = 10, lng = 92.8): Fix => ({ lat, lng, t, accuracy });

describe("bearings", () => {
  it("points north, east, south and west", () => {
    expect(bearingDeg(at(26), at(27))).toBeCloseTo(0, 0);
    expect(bearingDeg(at(26), at(26, 93))).toBeCloseTo(90, 0);
    expect(bearingDeg(at(27), at(26))).toBeCloseTo(180, 0);
    expect(bearingDeg(at(26, 93), at(26))).toBeCloseTo(270, 0);
  });

  it("measures the smaller angle across north", () => {
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(10, 190)).toBe(180);
  });
});

describe("heading from GPS fixes", () => {
  it("is unknown until the rider has moved 200 m", () => {
    let fixes: Fix[] = [];
    fixes = addFix(fixes, fix(26.6, 0));
    fixes = addFix(fixes, fix(26.601, 10_000)); // ~110 m
    expect(headingFromFixes(fixes)).toBeNull();
    fixes = addFix(fixes, fix(26.603, 20_000)); // ~330 m
    expect(headingFromFixes(fixes)).toBeCloseTo(0, 0);
  });

  it("ignores poor fixes and forgets old ones", () => {
    let fixes = addFix([], fix(26.6, 0));
    fixes = addFix(fixes, fix(26.0, 1_000, 500)); // 500 m accuracy: dropped
    expect(fixes).toHaveLength(1);
    fixes = addFix(fixes, fix(26.61, 4 * 60_000)); // the first is now > 3 min old
    expect(fixes).toHaveLength(1);
    expect(headingFromFixes(fixes)).toBeNull();
  });
});

describe("what's ahead", () => {
  it("uses the route when the rider is on it, with distance along the road", () => {
    const frame = makeFrame(at(26.7), 0, ROAD);
    expect(frame.mode).toBe("route");
    expect(aheadKm(frame, at(26.8))).toBeCloseTo(11.06, 1);
    expect(aheadKm(frame, at(26.6))).toBeNull(); // behind
    expect(aheadKm(frame, at(26.8, 92.9))).toBeNull(); // ~10 km off the road
    expect(aheadKm(frame, at(26.8, 92.82))).toBeCloseTo(11.06 + 2, 0); // 2 km off: along + off
  });

  it("falls back to the heading when the rider is well off the route", () => {
    const frame = makeFrame(at(26.7, 93.0), 0, ROAD); // ~20 km east of the road
    expect(frame.mode).toBe("heading");
  });

  it("keeps a cone around the heading, and anything right here", () => {
    const frame = makeFrame(at(26.7), 0, null);
    expect(frame.mode).toBe("heading");
    expect(aheadKm(frame, at(26.8, 92.83))).not.toBeNull(); // slightly east of north
    expect(aheadKm(frame, at(26.7, 92.9))).toBeNull(); // due east
    expect(aheadKm(frame, at(26.6))).toBeNull(); // behind
    expect(aheadKm(frame, at(26.698))).not.toBeNull(); // 220 m behind: you're there
  });

  it("is everything nearby when there's no direction", () => {
    const frame = makeFrame(at(26.7), null, null);
    expect(frame.mode).toBe("nearby");
    expect(aheadKm(frame, at(26.6))).toBeCloseTo(11.12, 1); // straight-line
  });

  it(`stops at ${AHEAD_MAX_KM} km and sorts nearest first`, () => {
    const frame = makeFrame(at(26.6), 0, ROAD);
    const list = ahead(frame, [at(26.9), at(26.65), at(27.4)]);
    expect(list.map((p) => p.lat)).toEqual([26.65, 26.9]);
  });
});

describe("refreshing", () => {
  it("refreshes after 1 km, on a new grid cell, or when a direction appears; not on every fix", () => {
    const a = makeAnchor(at(26.61), null);
    expect(needsRefresh(null, at(26.61), null)).toBe(true);
    expect(needsRefresh(a, at(26.612), null)).toBe(false); // ~220 m, same cell
    expect(needsRefresh(a, at(26.612), 0)).toBe(true); // direction now known
    expect(needsRefresh(makeAnchor(at(26.61), 0), at(26.62), 0)).toBe(true); // ~1.1 km
    expect(needsRefresh(makeAnchor(at(26.624), 0), at(26.626), 0)).toBe(true); // crosses 26.625: new cell
  });
});

describe("saving a trip", () => {
  it("samples grid cells every ~30 km, start and end included, without repeats", () => {
    const { cells, truncated } = routeCells(ROAD);
    expect(cells[0]).toEqual({ lat: 26.6, lng: 92.8 });
    expect(cells[cells.length - 1]).toEqual({ lat: 27.6, lng: 92.8 });
    expect(cells.length).toBe(5); // 0, ~30, ~60, ~90 km and the end
    expect(truncated).toBe(false);
  });

  it(`caps a long route at ${MAX_ROUTE_CELLS} cells`, () => {
    const long = Array.from({ length: 801 }, (_, i) => at(20 + i * 0.01)); // ~890 km
    const { cells, truncated } = routeCells(long);
    expect(cells).toHaveLength(MAX_ROUTE_CELLS);
    expect(truncated).toBe(true);
  });

  it("keeps places within 5 km of the route and boxes the route", () => {
    expect(nearRoute([at(26.7, 92.82), at(26.7, 92.9)], ROAD).map((p) => p.lng)).toEqual([92.82]);
    const box = routeBox(ROAD);
    expect(box.minLat).toBeCloseTo(26.55);
    expect(box.maxLng).toBeCloseTo(92.85);
  });

  it("joins live and saved lists, live winning", () => {
    const joined = unionBy([{ id: "a", v: "live" }], [{ id: "a", v: "saved" }, { id: "b", v: "saved" }], (x) => x.id);
    expect(joined).toEqual([{ id: "a", v: "live" }, { id: "b", v: "saved" }]);
  });
});

describe("signal ahead", () => {
  const now = Date.parse("2026-11-09T12:00:00Z");
  const r = (id: string, lat: number, carrier: string, signal: string, observed_at = "2026-11-01T00:00:00Z"): NetworkReport => ({
    id,
    lat,
    lng: 92.8,
    carrier,
    signal,
    observed_at,
  });

  it("groups reports ahead into stretches and flags no-signal ones", () => {
    const frame = makeFrame(at(26.6), 0, ROAD);
    const spots = signalAhead(
      frame,
      [
        r("here", 26.61, "jio", "data"), // ~1 km: "here", not ahead
        r("a", 26.75, "jio", "none"),
        r("b", 26.76, "bsnl", "calls"),
        r("c", 26.751, "jio", "data", "2026-11-05T00:00:00Z"), // newer Jio report in the same stretch wins
        r("d", 26.9, "airtel", "none"),
        r("old", 26.95, "vi", "none", "2025-01-01T00:00:00Z"), // older than 180 days
        r("bad", 26.8, "mtnl", "none"), // unknown carrier
      ],
      now,
    );
    expect(spots).toHaveLength(2);
    expect(spots[0].km).toBeCloseTo(16.6, 0);
    expect(spots[0].carriers).toEqual([
      { carrier: "jio", label: "Jio", signal: "data", at: "2026-11-05T00:00:00Z" },
      { carrier: "bsnl", label: "BSNL", signal: "calls", at: "2026-11-01T00:00:00Z" },
    ]);
    expect(spots[0].dead).toBe(false);
    expect(spots[1]).toMatchObject({ dead: true, carriers: [{ carrier: "airtel", signal: "none" }] });
  });
});
