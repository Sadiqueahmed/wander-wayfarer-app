import { describe, expect, it } from "vitest";
import { assessAms } from "@/lib/route-intel/ams";
import type { DrivingDay } from "@/lib/route-intel/days";
import { buildGpx } from "@/lib/route-intel/gpx";
import type { Waypoint } from "@/types";

const drivingDay = (index: number, startElevM: number, endElevM: number): DrivingDay => ({
  index,
  startKm: index * 100,
  endKm: (index + 1) * 100,
  driveMin: 240,
  startElevM,
  endElevM,
  maxElevM: Math.max(startElevM, endElevM),
  maxElevKm: index * 100 + 50,
  end: { lat: 0, lng: 0 },
  endsAtChosenHalt: false,
});

describe("assessAms", () => {
  it("flags rapid ascent from the plains to a high sleep", () => {
    // Guwahati (~55 m) straight to Tawang (~3,050 m) in one day.
    const w = assessAms([drivingDay(0, 55, 3050)], []);
    expect(w).toHaveLength(1);
    expect(w[0].kind).toBe("rapid_ascent");
    expect(w[0].gainM).toBe(2995);
  });
  it("flags sleeping more than 500 m higher above 3,000 m", () => {
    const w = assessAms([drivingDay(0, 1500, 2700), drivingDay(1, 2700, 3400)], []);
    expect(w.map((x) => [x.dayIndex, x.kind])).toEqual([[1, "sleep_altitude"]]);
  });
  it("is fine to cross a high pass and sleep low", () => {
    const d = { ...drivingDay(0, 1500, 1500), maxElevM: 4170 }; // e.g. over Sela, sleep in Dirang
    expect(assessAms([d], [])).toEqual([]);
  });
  it("returns nothing for no days", () => {
    expect(assessAms([], [])).toEqual([]);
  });
});

describe("buildGpx", () => {
  const stops: Waypoint[] = [
    { id: "a", type: "start", name: "Guwahati", lat: 26.1445, lng: 91.7362 },
    { id: "x", type: "waypoint", name: "", lat: 0, lng: 0 }, // unset stop: skipped
    { id: "b", type: "end", name: "Shillong & <Co>", lat: 25.5788, lng: 91.8933 },
  ];
  const gpx = buildGpx({
    name: "NE loop",
    stops,
    track: [{ lat: 26.1, lng: 91.7 }, { lat: 25.6, lng: 91.9 }],
    trackElevM: [55, 1500],
    createdAt: new Date("2026-11-06T00:00:00Z"),
  });

  it("writes waypoints, a route and a track", () => {
    expect(gpx.match(/<wpt /g)).toHaveLength(2);
    expect(gpx).toContain("<rte>");
    expect(gpx).toContain("<ele>1500.0</ele>");
    expect(gpx).toContain("<time>2026-11-06T00:00:00.000Z</time>");
  });
  it("skips unset (0,0) stops and escapes names", () => {
    expect(gpx).not.toContain('lat="0.000000"');
    expect(gpx).toContain("Shillong &amp; &lt;Co&gt;");
  });
  it("omits the route and track when there is not enough data", () => {
    const small = buildGpx({ name: "", stops: [stops[0]], track: [] });
    expect(small).not.toContain("<rte>");
    expect(small).not.toContain("<trk>");
    expect(small).toContain("<name>TripWeave route</name>");
  });
});
