import { describe, expect, it } from "vitest";
import { haversineKm, projectOntoRoute, withinCorridor } from "@/lib/geo/corridor";
import { insertNightHalt, isSamePlace } from "@/lib/geo/nightHalt";
import type { Waypoint } from "@/types";

// Guwahati → Shillong is ~75 km in a straight line.
const GUWAHATI = { lat: 26.1445, lng: 91.7362 };
const SHILLONG = { lat: 25.5788, lng: 91.8933 };

describe("haversineKm", () => {
  it("matches a known distance", () => {
    expect(haversineKm(GUWAHATI, SHILLONG)).toBeGreaterThan(60);
    expect(haversineKm(GUWAHATI, SHILLONG)).toBeLessThan(70);
  });
  it("is 0 for the same point", () => {
    expect(haversineKm(GUWAHATI, GUWAHATI)).toBe(0);
  });
});

describe("projectOntoRoute", () => {
  // A straight east-west line along the equator, 0 → 1° lng (~111 km).
  const line = [{ lat: 0, lng: 0 }, { lat: 0, lng: 1 }];

  it("returns null for an empty route", () => {
    expect(projectOntoRoute({ lat: 0, lng: 0 }, [])).toBeNull();
  });
  it("finds the perpendicular distance and the along-route position", () => {
    const hit = projectOntoRoute({ lat: 0.1, lng: 0.5 }, line)!;
    expect(hit.distanceKm).toBeCloseTo(11.06, 1);
    expect(hit.alongKm).toBeCloseTo(55.66, 0);
  });
  it("clamps to the route ends", () => {
    expect(projectOntoRoute({ lat: 0, lng: -0.5 }, line)!.alongKm).toBe(0);
  });
});

describe("withinCorridor", () => {
  it("keeps items inside the radius, sorted along the route", () => {
    const line = [{ lat: 0, lng: 0 }, { lat: 0, lng: 1 }];
    const items = [
      { name: "far", p: { lat: 1, lng: 0.5 } },
      { name: "late", p: { lat: 0.01, lng: 0.9 } },
      { name: "early", p: { lat: -0.01, lng: 0.1 } },
      { name: "no coords", p: null },
    ];
    const hits = withinCorridor(items, (i) => i.p, line, 5);
    expect(hits.map((h) => h.item.name)).toEqual(["early", "late"]);
  });
});

const wp = (id: string, type: Waypoint["type"], lat: number, lng: number): Waypoint => ({ id, type, lat, lng, name: id });

describe("insertNightHalt", () => {
  const route = [{ lat: 0, lng: 0 }, { lat: 0, lng: 1 }, { lat: 0, lng: 2 }];
  const stops = [wp("start", "start", 0, 0), wp("mid", "waypoint", 0, 1), wp("end", "end", 0, 2)];

  it("inserts the halt before the first stop further along the route", () => {
    const out = insertNightHalt(stops, wp("halt-1", "waypoint", 0, 0.5), route);
    expect(out.map((w) => w.id)).toEqual(["start", "halt-1", "mid", "end"]);
  });
  it("inserts before the end when it lies past every intermediate stop", () => {
    const out = insertNightHalt(stops, wp("halt-1", "waypoint", 0, 1.5), route);
    expect(out.map((w) => w.id)).toEqual(["start", "mid", "halt-1", "end"]);
  });
  it("does nothing when a stop already exists at that place", () => {
    expect(insertNightHalt(stops, wp("halt-1", "waypoint", 0, 1.0001), route)).toBe(stops);
  });
  it("isSamePlace uses a ~100 m threshold", () => {
    expect(isSamePlace({ lat: 0, lng: 0 }, { lat: 0, lng: 0.0005 })).toBe(true);
    expect(isSamePlace({ lat: 0, lng: 0 }, { lat: 0, lng: 0.01 })).toBe(false);
  });
});
