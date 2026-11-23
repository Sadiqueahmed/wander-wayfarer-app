import { describe, expect, it } from "vitest";
import { buildRouteDayPlans } from "@/lib/planner/routeDayPlans";
import { haltStops, routeDays, splitIntoDays } from "@/lib/route-intel/days";
import { sampleLine } from "@/lib/route-intel/elevation";
import type { LatLng, Waypoint } from "@/types";

// A straight line north, about 111 km per degree of latitude: ~555 km.
const line: LatLng[] = Array.from({ length: 51 }, (_, i) => ({ lat: 26 + i * 0.1, lng: 92 }));
const start: Waypoint = { id: "s", name: "Guwahati, Assam", lat: 26, lng: 92, type: "start" };
const end: Waypoint = { id: "e", name: "Tawang, Arunachal Pradesh", lat: 31, lng: 92, type: "end" };
const at = (id: string, name: string, lat: number): Waypoint => ({ id, name, lat, lng: 92, type: "waypoint" });
const none = new Set<string>();
const today = new Date(2026, 10, 23);

describe("routeDays", () => {
  it("splits exactly like the overview's elevation profile does", () => {
    // The overview splits a real elevation profile of the same line; elevation
    // never moves a day break, so the Days tab can't drift from it.
    const hilly = sampleLine(line, 40).map((p, i) => ({ ...p, elevM: 500 + (i % 7) * 300 }));
    const halts = haltStops([start, at("halt-dirang", "Night halt: Dirang", 28.2), end], line, none);
    const overview = splitIntoDays(hilly, 900, halts.map((h) => h.km));
    const days = routeDays(line, 900, halts);
    expect(days.map((d) => [d.startKm, d.endKm, d.driveMin, d.endsAtChosenHalt])).toEqual(
      overview.map((d) => [d.startKm, d.endKm, d.driveMin, d.endsAtChosenHalt]),
    );
  });

  it("is empty without a route or a riding time", () => {
    expect(routeDays(undefined, 600, [])).toEqual([]);
    expect(routeDays(line, null, [])).toEqual([]);
  });
});

describe("buildRouteDayPlans", () => {
  it("ends days at the rider's night halt and at the destination", () => {
    const plans = buildRouteDayPlans({
      waypoints: [start, at("halt-dirang", "Night halt: Dirang", 28.2), end],
      line,
      totalMin: 900,
      overnightIds: none,
      today,
    });
    expect(plans).toHaveLength(2);
    expect(plans[0].items[0].title).toBe("Guwahati to Dirang");
    expect(plans[1].items[0].title).toBe("Dirang to Tawang");
    const total = plans.reduce((a, d) => a + d.summary.durationMin, 0);
    expect(total).toBeCloseTo(900);
  });

  it("splits on a stop marked overnight, and not on a plain stop", () => {
    const tezpur = at("wp-1", "Tezpur", 26.6);
    const args = { waypoints: [start, tezpur, end], line, totalMin: 400, today };
    expect(buildRouteDayPlans({ ...args, overnightIds: none })).toHaveLength(1);
    const plans = buildRouteDayPlans({ ...args, overnightIds: new Set(["wp-1"]) });
    expect(plans.map((d) => d.items[0].title)).toEqual(["Guwahati to Tezpur", "Tezpur to Tawang"]);
  });

  it("names an automatic split by its km and asks for a halt there", () => {
    // 15 h of riding with no halts → two equal days.
    const plans = buildRouteDayPlans({ waypoints: [start, end], line, totalMin: 900, overnightIds: none, today });
    expect(plans).toHaveLength(2);
    expect(plans[0].items[0].title).toMatch(/^Guwahati to Overnight near km \d+$/);
    expect(plans[0].items[1]).toMatchObject({ type: "note", title: "Pick a night halt" });
    expect(plans[1].items[1]).toMatchObject({ type: "poi", title: "Explore Tawang" });
  });

  it("dates days from the trip start, or today", () => {
    const base = { waypoints: [start, end], line, totalMin: 900, overnightIds: none, today };
    expect(buildRouteDayPlans({ ...base, startDate: "2026-12-30" }).map((d) => d.date)).toEqual(["2026-12-30", "2026-12-31"]);
    expect(buildRouteDayPlans(base)[0].date).toBe("2026-11-23");
  });
});
