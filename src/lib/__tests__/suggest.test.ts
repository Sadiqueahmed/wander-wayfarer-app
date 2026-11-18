import { describe, expect, it } from "vitest";
import { suggestPlaces, suggestWithAnchor, type SuggestPlace, type SuggestTrip } from "@/lib/suggest";

const NOV = 10;

let n = 0;
const place = (name: string, over: Partial<SuggestPlace> = {}): SuggestPlace => ({
  id: `id-${name}`,
  slug: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  state: "Meghalaya",
  category: "waterfall",
  best_time: "Oct-Mar",
  images: [`/images/places/${name}.webp`],
  verification: "verified",
  is_featured: false,
  lngLat: null,
  ...over,
});

const trip = (end: { lat: number; lng: number; name?: string }, over: Partial<SuggestTrip> = {}): SuggestTrip => ({
  id: `t${++n}`,
  updated_at: "2026-11-10T00:00:00Z",
  trip_data: {
    waypoints: [
      { id: "start", type: "start", name: "Guwahati", lat: 26.14, lng: 91.74 },
      { id: "end", type: "end", name: end.name ?? "Somewhere", lat: end.lat, lng: end.lng },
    ],
  },
  ...over,
});

// Double Decker Root Bridge, Nongriat (Meghalaya).
const DOUBLE_DECKER = place("Double Decker Root Bridge", { category: "trek", lngLat: [91.6806, 25.2483] });
const NOHKALIKAI = place("Nohkalikai Falls", { lngLat: [91.6869, 25.2756] }); // ~3 km away
const MAWLYNNONG = place("Mawlynnong", { category: "village", lngLat: [91.9157, 25.2018] }); // ~24 km
const TREK_FAR = place("Dzukou Valley Trek", { category: "trek", state: "Nagaland", lngLat: [94.0596, 25.5539] }); // ~240 km
const LAITLUM = place("Laitlum", { category: "viewpoint", best_time: "Apr-May", lngLat: [91.9533, 25.4627] }); // ~36 km, out of season
const TAWANG = place("Tawang", { category: "town", state: "Arunachal Pradesh", best_time: "Mar-Oct", lngLat: [91.8594, 27.5861] });
const ZIRO = place("Ziro Valley", { category: "valley", state: "Arunachal Pradesh", lngLat: [93.8282, 27.5449] });

const ALL = [DOUBLE_DECKER, NOHKALIKAI, MAWLYNNONG, TREK_FAR, LAITLUM, TAWANG, ZIRO];
const toDD = trip({ lat: 25.2483, lng: 91.6806, name: "Double Decker Living Root Bridge, Nongriat, Meghalaya" });

describe("suggestPlaces", () => {
  it("anchors on the place a trip ends at, and never suggests it", () => {
    const out = suggestPlaces({ places: ALL, trips: [toDD], month: NOV });
    expect(out.map((s) => s.place.name)).not.toContain("Double Decker Root Bridge");
    const trek = out.find((s) => s.place.name === "Dzukou Valley Trek");
    expect(trek).toMatchObject({ reason: "Because you planned Double Decker Root Bridge", kind: "similar" });
  });

  it("ranks same-kind and nearby places above places that are only in season", () => {
    const out = suggestPlaces({ places: ALL, trips: [toDD], month: NOV });
    const names = out.map((s) => s.place.name);
    expect(names.indexOf("Mawlynnong")).toBeLessThan(names.indexOf("Ziro Valley"));
    expect(out.find((s) => s.place.name === "Mawlynnong")).toMatchObject({ reason: "Near Double Decker Root Bridge", kind: "nearby" });
    expect(out.find((s) => s.place.name === "Ziro Valley")).toMatchObject({ reason: "Good in November", kind: "season" });
    // Out of season and far isn't a reason; Laitlum is near, so it still comes, with "Near".
    expect(out.find((s) => s.place.name === "Laitlum")?.kind).toBe("nearby");
    expect(names).not.toContain("Tawang");
  });

  it("leaves out places on the rider's trips, saved places and dismissed places", () => {
    const viaFalls = trip(
      { lat: 25.2483, lng: 91.6806 },
      {
        trip_data: {
          waypoints: [
            { type: "start", name: "Shillong", lat: 25.57, lng: 91.88 },
            { type: "waypoint", name: "Nohkalikai", lat: 25.2757, lng: 91.687 },
            { type: "end", name: "Double Decker", lat: 25.2483, lng: 91.6806 },
          ],
        },
      },
    );
    const out = suggestPlaces({
      places: ALL,
      trips: [viaFalls],
      savedIds: [MAWLYNNONG.id],
      dismissed: [ZIRO.id],
      month: NOV,
    });
    const names = out.map((s) => s.place.name);
    expect(names).not.toContain("Nohkalikai Falls");
    expect(names).not.toContain("Mawlynnong");
    expect(names).not.toContain("Ziro Valley");
  });

  it("uses the newest trip, and the state when no known place is at its end", () => {
    const older = trip({ lat: 25.2483, lng: 91.6806 }, { updated_at: "2026-10-01T00:00:00Z" });
    const newer = trip({ lat: 27.3, lng: 92.4, name: "Bomdila, West Kameng" }, { updated_at: "2026-11-15T00:00:00Z" });
    const out = suggestPlaces({ places: ALL, trips: [older, newer], month: NOV, stateOf: () => "Arunachal Pradesh" });
    expect(out[0]).toMatchObject({ reason: "Near Bomdila" });
    expect(out.find((s) => s.place.name === "Ziro Valley")?.reason).toMatch(/^(Near Bomdila|More in Arunachal Pradesh)$/);
    // Meghalaya places are only "Good in November" now.
    expect(out.find((s) => s.place.name === "Mawlynnong")?.kind).toBe("season");
  });

  it("caps one category at two", () => {
    const falls = Array.from({ length: 5 }, (_, i) => place(`Falls ${i}`, { lngLat: [91.7 + i * 0.01, 25.25] }));
    const out = suggestPlaces({ places: [DOUBLE_DECKER, ...falls, MAWLYNNONG, ZIRO], trips: [toDD], month: NOV });
    expect(out.filter((s) => s.place.category === "waterfall")).toHaveLength(2);
    expect(out.length).toBeLessThanOrEqual(6);
  });

  it("with no trips, shows in-season places that have a photo", () => {
    const noPhoto = place("Hidden Lake", { category: "lake", images: ["/placeholder.svg"] });
    const out = suggestPlaces({ places: [...ALL, noPhoto], trips: [], month: NOV });
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((s) => s.kind === "season" && s.reason === "Good in November")).toBe(true);
    const names = out.map((s) => s.place.name);
    expect(names).not.toContain("Hidden Lake");
    expect(names).not.toContain("Tawang"); // Mar-Oct
    expect(names).not.toContain("Laitlum"); // Apr-May
  });

  it("treats an unreadable best time as unknown, not as in season", () => {
    const odd = place("Odd Place", { category: "lake", best_time: "whenever it stops raining" });
    const out = suggestPlaces({ places: [odd], trips: [], month: NOV });
    expect(out).toEqual([]);
  });

  it("skips trips with no usable stops and the same place listed twice", () => {
    const empty = trip({ lat: 0, lng: 0 }, { updated_at: "2026-11-17T00:00:00Z" });
    const out = suggestPlaces({ places: [...ALL, place("Ziro Valley", { id: "dup" })], trips: [empty, toDD], month: NOV });
    expect(out.find((s) => s.place.name === "Dzukou Valley Trek")?.kind).toBe("similar");
    expect(out.filter((s) => s.place.name === "Ziro Valley")).toHaveLength(1);
  });

  it("shows one of two places that share a photo", () => {
    const twin = place("Living Root Bridges", { category: "trek", images: DOUBLE_DECKER.images, lngLat: [93.9, 25.6], state: "Nagaland" });
    const out = suggestPlaces({ places: [DOUBLE_DECKER, twin, MAWLYNNONG, ZIRO], trips: [], month: NOV });
    expect(out.map((s) => s.place.name)).toContain("Double Decker Root Bridge");
    expect(out.map((s) => s.place.name)).not.toContain("Living Root Bridges");
  });

  it("leaves out places without a photo unless asked not to, and names the anchor", () => {
    const bare = place("Bare Falls", { images: [], lngLat: [91.7, 25.26] });
    const withPhotos = suggestWithAnchor({ places: [DOUBLE_DECKER, bare, MAWLYNNONG], trips: [toDD], month: NOV });
    expect(withPhotos.anchorName).toBe("Double Decker Root Bridge");
    expect(withPhotos.items.map((s) => s.place.name)).not.toContain("Bare Falls");
    const any = suggestPlaces({ places: [DOUBLE_DECKER, bare, MAWLYNNONG], trips: [toDD], month: NOV, requirePhoto: false });
    expect(any.map((s) => s.place.name)).toContain("Bare Falls");
  });
});
