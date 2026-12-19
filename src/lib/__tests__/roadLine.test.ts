import { beforeEach, describe, expect, it, vi } from "vitest";

// The tests run in node: a small in-memory localStorage.
const mem = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
});
import { simplifyLine, simplifyToMax } from "@/lib/geo/simplify";
import { MAX_WAYPOINTS, drawableRoad, joinRoads, readRoad, routeKey, sameRoute, saveRoad, waypointChunks } from "@/lib/roadLine";
import { thinRoute } from "@/lib/liveRide";
import { simplify } from "@/lib/offline/pack";
import type { LatLng } from "@/types";

// ~0.009° lat ≈ 1 km; at 26° N, ~0.01° lng ≈ 1 km.
const KM_LAT = 1 / 110.574;
const KM_LNG = 1 / (111.32 * Math.cos((26 * Math.PI) / 180));

/** A town grid: east 1 km, north 1 km, east, north… with a point every 10 m. */
function zigzag(blocks: number): LatLng[] {
  const out: LatLng[] = [];
  let lat = 26, lng = 92;
  out.push({ lat, lng });
  for (let b = 0; b < blocks; b++) {
    for (let i = 0; i < 100; i++) {
      if (b % 2 === 0) lng += KM_LNG / 100;
      else lat += KM_LAT / 100;
      out.push({ lat, lng });
    }
  }
  return out;
}
const corners = (blocks: number) => Array.from({ length: blocks + 1 }, (_, b) => b * 100);

describe("simplifyToMax", () => {
  it("keeps every corner of a town grid and drops the points on straight stretches", () => {
    const line = zigzag(20); // 2,001 points, 21 corners (ends included)
    const out = simplifyToMax(line, 40);
    expect(out.length).toBeLessThanOrEqual(40);
    for (const i of corners(20)) expect(out).toContainEqual(line[i]);
    expect(out[0]).toEqual(line[0]);
    expect(out[out.length - 1]).toEqual(line[line.length - 1]);
  });

  it("never goes over the cap, keeps order, and leaves a short line alone", () => {
    const line = zigzag(60);
    const out = simplifyToMax(line, 25);
    expect(out).toHaveLength(25);
    const idx = out.map((p) => line.indexOf(p));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
    expect(simplifyToMax(line.slice(0, 10), 25)).toHaveLength(10);
  });

  it("the old every-Nth thinning missed corners; thinRoute and the offline sketch now keep them", () => {
    const line = zigzag(300); // 30,001 points, 301 corners: under the 400-point cap
    for (const thin of [thinRoute(line), simplify(line)]) {
      expect(thin.length).toBeLessThanOrEqual(400);
      // Every corner is on the thinned line (within rounding).
      for (const i of corners(300)) {
        expect(thin.some((p) => Math.abs(p.lat - line[i].lat) < 2e-5 && Math.abs(p.lng - line[i].lng) < 2e-5)).toBe(true);
      }
    }
  });
});

describe("simplifyLine", () => {
  it("keeps bends over the tolerance only", () => {
    const line = zigzag(4);
    expect(simplifyLine(line, 0.005)).toHaveLength(5);
  });
});

describe("road line", () => {
  beforeEach(() => localStorage.clear());

  it("plans through waypoints where the route bends, 25 a request, chunks sharing their ends", () => {
    const stored = simplifyToMax(zigzag(60), 400);
    const chunks = waypointChunks(stored);
    expect(chunks).toHaveLength(2);
    expect(chunks.every((c) => c.length <= MAX_WAYPOINTS)).toBe(true);
    expect(chunks[1][0]).toEqual(chunks[0][chunks[0].length - 1]);
    expect(chunks[0][0]).toEqual({ lat: stored[0].lat, lng: stored[0].lng });
    expect(waypointChunks([stored[0]])).toEqual([]);
  });

  it("joins the planned pieces without repeating the shared point", () => {
    const a = [{ lat: 1, lng: 1 }, { lat: 2, lng: 2 }];
    const b = [{ lat: 2, lng: 2 }, { lat: 3, lng: 3 }];
    expect(joinRoads([a, b])).toEqual([...a, b[1]]);
  });

  it("accepts the same route and refuses one that goes another way", () => {
    const road = zigzag(10);
    const stored = simplifyToMax(road, 12);
    expect(sameRoute(road, stored)).toBe(true);
    // The planned road takes a different way: 3 km north in the middle.
    const detour = road.map((p, i) => (i > 400 && i < 600 ? { ...p, lat: p.lat + 3 * KM_LAT } : p));
    expect(sameRoute(detour, stored)).toBe(false);
    // The stored line goes somewhere the road doesn't (the lead rode off it).
    expect(sameRoute(road.slice(0, 500), stored)).toBe(false);
  });

  it("accepts a winding road under long straight stored chords (owner's Kaziranga ride: 8 km chords, road 1.4 km off them)", () => {
    // A road bending 1.4 km off the straight line between points 8 km apart, for 80 km; stored as those points.
    const road = Array.from({ length: 801 }, (_, i) => ({ lat: 26 + 1.4 * KM_LAT * Math.sin((i / 80) * Math.PI), lng: 92 + (i / 10) * KM_LNG }));
    const stored = road.filter((_, i) => i % 80 === 0);
    expect(sameRoute(road, stored)).toBe(true);
  });

  it("refuses a road with a loop the stored line doesn't have", () => {
    const road = zigzag(10);
    const stored = simplifyToMax(road, 12);
    // A 10 km out-and-back spur from the corner at 500.
    const spur = Array.from({ length: 50 }, (_, i) => ({ lat: road[500].lat + (i / 10) * KM_LAT, lng: road[500].lng }));
    const looped = [...road.slice(0, 501), ...spur, ...spur.slice().reverse(), ...road.slice(501)];
    expect(sameRoute(looped, stored)).toBe(false);
  });

  it("draws the bends, not every point", () => {
    const parts = [zigzag(3), zigzag(3).map((p) => ({ lat: p.lat + 3 * KM_LAT, lng: p.lng }))];
    expect(drawableRoad(parts).length).toBeLessThan(20);
  });

  it("keeps the last 3 roads on the device", () => {
    const line = zigzag(2);
    for (const k of ["a", "b", "c", "d"]) saveRoad(k, line);
    expect(readRoad("a")).toBeNull();
    expect(readRoad("d")).toHaveLength(line.length);
    expect(routeKey(line)).toBe(routeKey([...line]));
    expect(routeKey(line)).not.toBe(routeKey(line.slice(1)));
  });
});
