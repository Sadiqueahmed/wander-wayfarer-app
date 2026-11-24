import { describe, expect, it } from "vitest";
import { insertStop, MAX_RIDE_STOPS, parseStopParam, placeKey, placeKmText, StopError } from "@/lib/rideStops";
import { parseFood } from "@/lib/osm";

// Due north from Tawang: ~1.1 km per 0.01°.
const LINE = Array.from({ length: 21 }, (_, i) => ({ lat: 27.586 + i * 0.01, lng: 91.859 }));
const tawang = { name: "Tawang", lat: 27.586, lng: 91.859 };
const jang = { name: "Jang", lat: 27.686, lng: 91.859 };
const bumla = { name: "Bum La", lat: 27.786, lng: 91.859 };
const pump = (lat: number) => ({ name: "IOCL", lat, lng: 91.8591 });

describe("insertStop", () => {
  it("puts the place where it falls on the route and shifts regroup points after it", () => {
    const r = insertStop([tawang, jang, bumla], [1, 2], LINE, pump(27.636));
    expect(r.stops.map((s) => s.name)).toEqual(["Tawang", "IOCL", "Jang", "Bum La"]);
    expect(r.index).toBe(1);
    expect(r.regroup).toEqual([2, 3]);
  });

  it("past the last middle stop goes just before the destination, never after it", () => {
    const r = insertStop([tawang, jang, bumla], [1], LINE, pump(27.79));
    expect(r.stops.map((s) => s.name)).toEqual(["Tawang", "Jang", "IOCL", "Bum La"]);
    expect(r.regroup).toEqual([1]);
  });

  it("before the start still goes after it", () => {
    expect(insertStop([tawang, bumla], [], LINE, pump(27.5)).stops.map((s) => s.name)).toEqual(["Tawang", "IOCL", "Bum La"]);
  });

  it("a ride with no stops gets its start and end as stops", () => {
    const r = insertStop([], [], LINE, pump(27.636));
    expect(r.stops.map((s) => s.name)).toEqual(["Start", "IOCL", "Destination"]);
    expect(r.regroup).toEqual([]);
  });

  it("refuses a place that's already a stop, and too many stops", () => {
    expect(() => insertStop([tawang, jang, bumla], [], LINE, { ...jang })).toThrow(StopError);
    const many = Array.from({ length: MAX_RIDE_STOPS }, (_, i) => ({ name: `S${i}`, lat: 27.586 + i * 0.008, lng: 91.859 }));
    expect(() => insertStop(many, [], LINE, pump(27.6))).toThrow(/at most/);
  });
});

describe("the suggest link", () => {
  it("round-trips a place", () => {
    expect(parseStopParam(placeKey({ lat: 27.646, lng: 91.8592 }))).toEqual({ lat: 27.646, lng: 91.8592 });
  });
  it("ignores junk", () => {
    expect(parseStopParam(null)).toBeNull();
    expect(parseStopParam("27.6;91.8")).toBeNull();
    expect(parseStopParam("127.6,91.8")).toBeNull();
  });
});

describe("placeKmText", () => {
  it("reads like the tiles", () => {
    expect(placeKmText(null)).toBe("");
    expect(placeKmText(0.2)).toBe("here");
    expect(placeKmText(4.24)).toBe("4.2 km");
    expect(placeKmText(23.6)).toBe("24 km");
  });
});

describe("parseFood", () => {
  it("names dhabas, tea stalls and restaurants, and skips anything else", () => {
    const out = parseFood({
      elements: [
        { type: "node", id: 1, lat: 27.6, lon: 91.8, tags: { amenity: "restaurant", name: "Jang Dhaba" } },
        { type: "node", id: 2, lat: 27.6, lon: 91.8, tags: { amenity: "cafe", name: "Momo Tea Point" } },
        { type: "way", id: 3, center: { lat: 27.6, lon: 91.8 }, tags: { amenity: "restaurant" } },
        { type: "node", id: 4, lat: 27.6, lon: 91.8, tags: { amenity: "fuel", name: "IOCL" } },
        { type: "node", id: 1, lat: 27.6, lon: 91.8, tags: { amenity: "restaurant", name: "Jang Dhaba" } },
      ],
    });
    expect(out.map((p) => [p.name, p.detail])).toEqual([
      ["Jang Dhaba", "Dhaba"],
      ["Momo Tea Point", "Tea stall"],
      ["Restaurant", "Restaurant"],
    ]);
  });
});
