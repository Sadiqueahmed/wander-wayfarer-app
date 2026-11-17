import { describe, expect, it } from "vitest";
import { NE_STATE_BORDERS } from "@/data/neStates";
import { computeStamps, makeStateAt, tripPoints, type PassportTrip } from "../passport";

const stateAt = makeStateAt(NE_STATE_BORDERS);

const TAWANG = { lat: 27.586, lng: 91.859 };
const SHILLONG = { lat: 25.578, lng: 91.893 };
const GUWAHATI = { lat: 26.144, lng: 91.736 };

const trip = (over: Partial<PassportTrip> = {}): PassportTrip => ({
  id: "t1",
  title: "Tawang run",
  status: "completed",
  end_date: "2026-10-05",
  updated_at: "2026-10-06T10:00:00Z",
  trip_data: { waypoints: [{ ...GUWAHATI, name: "Guwahati" }, { ...TAWANG, name: "Tawang" }] },
  ...over,
});

describe("stateAt", () => {
  it.each([
    ["Tawang", TAWANG, "AR"],
    ["Shillong", SHILLONG, "ML"],
    ["Guwahati", GUWAHATI, "AS"],
    ["Gangtok", { lat: 27.338, lng: 88.612 }, "SK"],
    ["Kohima", { lat: 25.674, lng: 94.11 }, "NL"],
    ["Imphal", { lat: 24.817, lng: 93.937 }, "MN"],
    ["Aizawl", { lat: 23.727, lng: 92.718 }, "MZ"],
    ["Agartala", { lat: 23.831, lng: 91.287 }, "TR"],
    ["Siliguri (West Bengal)", { lat: 26.727, lng: 88.396 }, null],
    ["Thimphu (Bhutan)", { lat: 27.472, lng: 89.639 }, null],
  ])("%s", (_name, p, code) => {
    expect(stateAt(p)).toBe(code);
  });
});

describe("tripPoints", () => {
  it("skips missing and zero points", () => {
    expect(tripPoints({ trip_data: { waypoints: [{ lat: 0, lng: 0 }, { lat: "x" }, TAWANG] } })).toEqual([TAWANG]);
    expect(tripPoints({ trip_data: null })).toEqual([]);
  });
});

describe("computeStamps", () => {
  it("a completed trip stamps the states its stops are in", () => {
    const s = computeStamps({ trips: [trip()], places: [], stateAt });
    expect(Object.keys(s).sort()).toEqual(["AR", "AS"]);
    expect(s.AR).toMatchObject({ date: "2026-10-05", trips: ["Tawang run"] });
  });

  it("a trip that isn't marked done stamps nothing", () => {
    expect(computeStamps({ trips: [trip({ status: "draft" })], places: [], stateAt })).toEqual({});
  });

  it("falls back to updated_at when there's no end date", () => {
    const s = computeStamps({ trips: [trip({ end_date: null })], places: [], stateAt });
    expect(s.AR?.date).toBe("2026-10-06");
  });

  it("the earliest trip sets the date and every trip is listed", () => {
    const s = computeStamps({
      trips: [trip(), trip({ id: "t2", title: "Spring ride", end_date: "2026-04-02" })],
      places: [],
      stateAt,
    });
    expect(s.AR).toMatchObject({ date: "2026-04-02", trips: ["Tawang run", "Spring ride"] });
  });

  it("stamps places within 1 km, not further", () => {
    const near = { id: "p1", slug: "tawang-monastery", name: "Tawang Monastery", lngLat: [TAWANG.lng + 0.005, TAWANG.lat] as [number, number] };
    const far = { id: "p2", slug: "sela-pass", name: "Sela Pass", lngLat: [92.103, 27.505] as [number, number] };
    const noCoords = { id: "p3", slug: "x", name: "X", lngLat: null };
    const s = computeStamps({ trips: [trip()], places: [near, far, noCoords], stateAt });
    expect(s.AR?.places).toEqual([{ slug: "tawang-monastery", name: "Tawang Monastery", date: "2026-10-05" }]);
  });
});
