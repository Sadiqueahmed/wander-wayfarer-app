import { describe, expect, it } from "vitest";
import { routeTitle, tripTitle } from "@/lib/planner/tripTitle";
import type { Waypoint } from "@/types";

const s: Waypoint = { id: "s", name: "Guwahati, Assam", lat: 26.1, lng: 91.7, type: "start" };
const e: Waypoint = { id: "e", name: "Tawang, Arunachal Pradesh", lat: 27.6, lng: 91.9, type: "end" };
const blank = (w: Waypoint): Waypoint => ({ ...w, name: "", lat: 0, lng: 0 });

describe("trip title", () => {
  it("names the trip by its route", () => {
    expect(routeTitle([s, e])).toBe("Guwahati to Tawang");
    expect(routeTitle([blank(s), e])).toBe("Trip to Tawang");
    expect(routeTitle([blank(s), blank(e)])).toBe("");
  });
  it("uses the town, not the street", () => {
    const street = { ...s, name: "Arunodoi Path Ghoramara Road 17a, Guwahati, Assam 781001, India" };
    expect(routeTitle([street, { ...e, name: "Kohima, Nagaland" }])).toBe("Guwahati to Kohima");
  });
  it("keeps the rider's own title", () => {
    expect(tripTitle("Diwali ride", [s, e])).toBe("Diwali ride");
    expect(tripTitle("  ", [s, e])).toBe("Guwahati to Tawang");
  });
});
