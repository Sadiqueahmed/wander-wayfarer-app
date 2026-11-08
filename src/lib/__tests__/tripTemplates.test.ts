import { describe, expect, it } from "vitest";
import {
  TRIP_TEMPLATES,
  templateById,
  templateDistanceKm,
  templatePlanLink,
  templateToDays,
  templateToWaypoints,
  withRiderStart,
} from "@/data/tripTemplates";
import { readPrefill } from "@/lib/planner/prefill";

// Rough box around Northeast India (plus a margin).
const inNortheast = (lat: number, lng: number) => lat > 21.5 && lat < 29.8 && lng > 88 && lng < 97.5;

describe("trip templates", () => {
  it("has 5 templates with unique ids and credited photos", () => {
    expect(TRIP_TEMPLATES).toHaveLength(5);
    expect(new Set(TRIP_TEMPLATES.map((t) => t.id)).size).toBe(5);
    for (const t of TRIP_TEMPLATES) expect(t.image.credit?.author, t.id).toBeTruthy();
  });

  it("each route starts and ends where it says, with stops in the Northeast", () => {
    for (const t of TRIP_TEMPLATES) {
      expect(t.stops.length, t.id).toBeGreaterThanOrEqual(3);
      expect(t.stops[0].name, t.id).toBe(t.from);
      expect(t.stops[t.stops.length - 1].name, t.id).toBe(t.to);
      for (const s of t.stops) expect(inNortheast(s.lat, s.lng), `${t.id}: ${s.name}`).toBe(true);
    }
  });

  it("each day ends at a stop on the route, and the last day at the end", () => {
    for (const t of TRIP_TEMPLATES) {
      const names = new Set(t.stops.map((s) => s.name));
      expect(t.days.length, t.id).toBeGreaterThan(0);
      for (const d of t.days) expect(names.has(d.to), `${t.id}: ${d.to}`).toBe(true);
      expect(t.days[t.days.length - 1].to, t.id).toBe(t.to);
      expect(templateDistanceKm(t), t.id).toBeGreaterThan(0);
    }
  });

  it("turns stops into start, waypoints and end", () => {
    const t = templateById("tawang-sela")!;
    const wps = templateToWaypoints(t);
    expect(wps.map((w) => w.type)).toEqual(["start", "waypoint", "waypoint", "waypoint", "waypoint", "end"]);
    expect(wps[0].id).toBe("start");
    expect(wps[wps.length - 1].id).toBe("end");
    expect(new Set(wps.map((w) => w.id)).size).toBe(wps.length);
  });

  it("turns days into the Days shape, with no ride on a rest day and no night after the last", () => {
    const t = templateById("tawang-sela")!;
    const days = templateToDays(t);
    expect(days).toHaveLength(t.days.length);
    expect(days[0].items[0]).toMatchObject({ type: "leg", title: "Guwahati to Bhalukpong", distanceKm: 230 });
    expect(days[0].items.at(-1)).toMatchObject({ type: "lodging", title: "Night in Bhalukpong" });
    expect(days[3].items.some((i) => i.type === "leg")).toBe(false);
    expect(days[3].summary.distanceKm).toBe(0);
    expect(days[days.length - 1].items.some((i) => i.type === "lodging")).toBe(false);
  });

  it("links to the planner with the template id the prefill reads", () => {
    const url = new URL(templatePlanLink({ id: "meghalaya-loop" }), "https://x.test");
    expect(url.pathname).toBe("/plan");
    const prefill = readPrefill(url.searchParams);
    expect(prefill).toMatchObject({ templateId: "meghalaya-loop", locate: false });
    expect(templateById(prefill?.templateId)?.title).toMatch(/Meghalaya/);
    expect(templateById("nope")).toBeUndefined();
  });

  describe("starting from the rider's location", () => {
    const tawang = templateById("tawang-sela")!;
    const kolkata = { name: "Kolkata", lat: 22.5726, lng: 88.3639 };

    it("puts the rider first and keeps the template's start as the next stop", () => {
      const next = withRiderStart(tawang, kolkata)!;
      expect(next.waypoints[0]).toMatchObject({ id: "start", type: "start", name: "Kolkata" });
      expect(next.waypoints[1]).toMatchObject({ type: "waypoint", name: "Guwahati" });
      expect(next.waypoints.at(-1)).toMatchObject({ id: "end", type: "end", name: "Guwahati" });
      expect(new Set(next.waypoints.map((w) => w.id)).size).toBe(next.waypoints.length);
    });

    it("adds a ride-in day and leaves the template days as they were", () => {
      const next = withRiderStart(tawang, kolkata)!;
      expect(next.days).toHaveLength(tawang.days.length + 1);
      expect(next.days[0].items[0]).toMatchObject({ type: "leg", title: "Kolkata to Guwahati" });
      expect(next.days[0].items.at(-1)).toMatchObject({ type: "lodging", title: "Night in Guwahati" });
      expect(next.days[0].summary.distanceKm).toBeGreaterThan(400);
      expect(next.days.slice(1)).toEqual(templateToDays(tawang));
    });

    it("changes nothing when the rider is already near the start", () => {
      expect(withRiderStart(tawang, { name: "Dispur", lat: 26.1433, lng: 91.7898 })).toBeNull();
    });
  });
});
