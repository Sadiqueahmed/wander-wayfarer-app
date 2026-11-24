import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  row: null as unknown,
  updated: null as unknown,
  routes: [] as unknown[],
  calls: [] as unknown[],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: h.row, error: null }) }) }),
      update: (patch: unknown) => {
        h.updated = patch;
        return { eq: async () => ({ error: null }) };
      },
    }),
  },
}));
vi.mock("@/lib/mapbox/directions", () => ({
  getRouteOptions: async (coords: unknown) => {
    h.calls.push(coords);
    return h.routes;
  },
}));

import { isSketchRoute, stopsInOrder } from "@/lib/liveRide";
import { ensureTripRoadLine, ROUTE_REFRESH_ERROR } from "@/lib/routeRepair";

const line = (n: number) => Array.from({ length: n }, (_, i) => ({ lat: 26 + i * 0.01, lng: 91.7 + i * 0.001 }));
// The "Zemithang" trip as the old planner saved it: start and end only.
const guwahati = { id: "s", name: "Guwahati", lat: 26.1158, lng: 91.7086, type: "start" };
const zemithang = { id: "e", name: "Zemithang", lat: 27.7097, lng: 91.7289, type: "end" };
const bomdila = { id: "w", name: "Bomdila", lat: 27.2645, lng: 92.4159, type: "waypoint" };

describe("isSketchRoute", () => {
  it("a start-to-end line is a sketch", () => expect(isSketchRoute(line(2))).toBe(true));
  it("missing or empty is a sketch", () => {
    expect(isSketchRoute(undefined)).toBe(true);
    expect(isSketchRoute([])).toBe(true);
  });
  it("a road line is not", () => expect(isSketchRoute(line(250))).toBe(false));
  it("no more points than stops is a sketch", () => expect(isSketchRoute(line(12), 12)).toBe(true));
});

describe("stopsInOrder", () => {
  it("puts start first and end last, and skips unplaced stops", () => {
    const unplaced = { ...bomdila, id: "x", lat: 0, lng: 0 };
    expect(stopsInOrder([zemithang, bomdila, unplaced, guwahati]).map((w) => w.name)).toEqual(["Guwahati", "Bomdila", "Zemithang"]);
  });
});

describe("ensureTripRoadLine", () => {
  beforeEach(() => {
    h.updated = null;
    h.calls = [];
    h.routes = [{ coordinates: line(300), distance: 510, duration: 840 }];
  });

  it("re-plans a straight-line trip through its stops and saves the road", async () => {
    h.row = { trip_data: { title: "Zemithang", waypoints: [guwahati, zemithang, bomdila], routeData: { coordinates: [guwahati, zemithang], distance: 500.5 } } };
    await ensureTripRoadLine("trip-1");
    expect(h.calls[0]).toEqual([
      [guwahati.lng, guwahati.lat],
      [bomdila.lng, bomdila.lat],
      [zemithang.lng, zemithang.lat],
    ]);
    const saved = h.updated as { trip_data: { title: string; routeData: { coordinates: unknown[] } }; total_distance: number };
    expect(saved.trip_data.routeData.coordinates).toHaveLength(300);
    expect(saved.trip_data.title).toBe("Zemithang");
    expect(saved.total_distance).toBe(510);
  });

  it("leaves a trip that already follows the road alone", async () => {
    h.row = { trip_data: { waypoints: [guwahati, zemithang], routeData: { coordinates: line(300) } } };
    await ensureTripRoadLine("trip-1");
    expect(h.calls).toHaveLength(0);
    expect(h.updated).toBeNull();
  });

  it("refuses when the road can't be planned (no signal), instead of riding a straight line", async () => {
    h.row = { trip_data: { waypoints: [guwahati, zemithang], routeData: { coordinates: [guwahati, zemithang] } } };
    h.routes = [];
    await expect(ensureTripRoadLine("trip-1")).rejects.toMatchObject({ message: ROUTE_REFRESH_ERROR, code: "22023" });
    expect(h.updated).toBeNull();
  });
});
