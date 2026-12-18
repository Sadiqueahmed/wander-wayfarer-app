import { describe, expect, it } from "vitest";
import { addStopLink, planLink, readPrefill, withLocatedStart, withPrefilledEnds } from "@/lib/planner/prefill";
import type { Waypoint } from "@/types";

const read = (url: string) => readPrefill(new URL(url, "https://x.test").searchParams);

describe("planLink", () => {
  it("sends the destination's coordinates when known", () => {
    expect(planLink({ to: "Ziro Valley", lat: 27.5449, lng: 93.8197 })).toBe("/plan?to=Ziro+Valley&toLat=27.54490&toLng=93.81970");
  });
  it("leaves out missing, zero or impossible coordinates and bad dates", () => {
    expect(planLink({ to: "Ziro", lat: null, lng: 93.8 })).toBe("/plan?to=Ziro");
    expect(planLink({ to: "Ziro", lat: 0, lng: 0 })).toBe("/plan?to=Ziro");
    expect(planLink({ to: "Ziro", lat: 200, lng: 93 })).toBe("/plan?to=Ziro");
    expect(planLink({ to: "Ziro", startDate: "July 5" })).toBe("/plan?to=Ziro");
  });
});

describe("readPrefill", () => {
  it("reads a place link and asks for the rider's location", () => {
    expect(read("/plan?to=Ziro+Valley&toLat=27.5449&toLng=93.8197")).toEqual({
      to: { name: "Ziro Valley", lat: 27.5449, lng: 93.8197 },
      from: undefined,
      tripId: undefined,
      startDate: undefined,
      endDate: undefined,
      title: undefined,
      travelers: undefined,
      locate: true,
    });
  });
  it("round-trips a festival link with dates and title", () => {
    const p = read(planLink({ to: "Kohima", lat: 25.6, lng: 94.1, startDate: "2026-12-01", endDate: "2026-12-10", title: "Hornbill trip" }));
    expect(p).toMatchObject({ to: { name: "Kohima", lat: 25.6, lng: 94.1 }, startDate: "2026-12-01", endDate: "2026-12-10", title: "Hornbill trip", locate: true });
  });
  it("doesn't locate when a start is given, and keeps the old date/travelers params", () => {
    expect(read("/plan?from=Guwahati&to=Tawang&date=2026-12-01&travelers=4%2B")).toMatchObject({
      from: { name: "Guwahati" },
      to: { name: "Tawang" },
      startDate: "2026-12-01",
      travelers: 4,
      locate: false,
    });
  });
  it("reads a saved-trip link, and nothing from a bare /plan", () => {
    expect(read("/plan?trip=abc")).toMatchObject({ tripId: "abc", locate: false });
    expect(read("/plan")).toBeNull();
    expect(read("/plan?to=%20%20")).toBeNull();
  });
});

describe("waypoint helpers", () => {
  const start: Waypoint = { id: "start", name: "", lat: 0, lng: 0, type: "start" };
  const end: Waypoint = { id: "end", name: "", lat: 0, lng: 0, type: "end" };

  it("fills the destination (and an empty route gets start and end)", () => {
    const wps = withPrefilledEnds([], { to: { name: "Ziro", lat: 27.5, lng: 93.8 } });
    expect(wps.map((w) => [w.type, w.name, w.lat, w.lng])).toEqual([
      ["start", "", 0, 0],
      ["end", "Ziro", 27.5, 93.8],
    ]);
  });

  it("puts the rider's location in an empty start only", () => {
    const here = { name: "Shillong", lat: 25.57, lng: 91.88 };
    expect(withLocatedStart([start, end], here)[0]).toMatchObject({ name: "Shillong", lat: 25.57 });
    const typed = [{ ...start, name: "Guwahati" }, end];
    expect(withLocatedStart(typed, here)).toBe(typed);
  });
});

describe("via stop (a cafe's Add as stop)", () => {
  it("round-trips through addStopLink", () => {
    const link = addStopLink("trip-1", { name: "Pine Window Cafe", lat: 25.27, lng: 91.73, id: "cafe-1" });
    expect(link.startsWith("/plan?trip=trip-1&")).toBe(true);
    const p = readPrefill(new URLSearchParams(link.split("?")[1]));
    expect(p?.tripId).toBe("trip-1");
    expect(p?.via).toEqual({ name: "Pine Window Cafe", lat: 25.27, lng: 91.73, id: "cafe-1" });
    expect(p?.locate).toBe(false);
  });

  it("ignores a via without good coordinates", () => {
    expect(readPrefill(new URLSearchParams("trip=t&via=Cafe&viaLat=abc&viaLng=91"))?.via).toBeUndefined();
    expect(readPrefill(new URLSearchParams("trip=t&viaLat=25&viaLng=91"))?.via).toBeUndefined();
  });
});
