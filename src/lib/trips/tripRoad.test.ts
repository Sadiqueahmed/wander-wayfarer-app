import { describe, expect, it } from "vitest";
import type { DayPlan } from "@/types";
import type { ProfilePoint } from "@/lib/route-intel/elevation";
import type { Landmark } from "@/lib/route-intel/landmarks";
import { clock, dayLight, firstOpenDay, passHeight, roadLine, span, spareLabel, tripRoad } from "./tripRoad";

const day = (id: string, items: DayPlan["items"], km = 0, min = 0, date?: string): DayPlan => ({
  id,
  date,
  items,
  summary: { distanceKm: km, durationMin: min, estimatedCost: 0 },
});

// Guwahati (50 m) → Dirang (1,500 m) → over Sela (4,170 m) → Tawang (3,050 m), 500 km of profile.
const PROFILE: ProfilePoint[] = [
  [0, 50],
  [100, 200],
  [200, 600],
  [300, 1500],
  [340, 2600],
  [400, 4170],
  [450, 3300],
  [500, 3050],
].map(([alongKm, elevM]) => ({ alongKm, elevM, lat: 26 + alongKm / 250, lng: 92 }));
/** The profile's own spot at `km` (where a day's end point sits). */
const spot = (km: number) => ({ lat: 26 + km / 250, lng: 92 });

const SELA: Landmark = { kind: "pass", name: "Sela Pass", alongKm: 400, elevM: 4170 };
const BOMDILA: Landmark = { kind: "town", name: "Bomdila", alongKm: 250, elevM: 1000 };

const PLANS: DayPlan[] = [
  day("d1", [
    { id: "l1", type: "leg", title: "Guwahati to Dirang" },
    { id: "s1", type: "lodging", title: "Zewa Cottage" },
    { id: "e1", type: "poi", title: "Explore Dirang" },
    { id: "p1", type: "poi", title: "Dirang Dzong" },
  ], 400, 480),
  day("d2", [
    { id: "l2", type: "leg", title: "Dirang to Tawang" },
    { id: "s2", type: "lodging", title: "Find accommodation" },
  ], 270, 360),
  day("d3", [{ id: "s3", type: "lodging", title: "Tara Home Stay" }]),
];

describe("tripRoad", () => {
  const road = tripRoad({ dayPlans: PLANS, startDate: "2027-02-04", profile: PROFILE, landmarks: [SELA, BOMDILA] });

  it("lays each riding day onto the profile, stretched to its length, rest days take no road", () => {
    // Saved km add up to 670 against a 500 km profile: every day is scaled the same.
    const [d1, d2, d3] = road.days;
    expect(d1.fromKm).toBe(0);
    expect(d1.toKm).toBeCloseTo(298.5, 1);
    expect(d2.fromKm).toBeCloseTo(298.5, 1);
    expect(d2.toKm).toBeCloseTo(500, 6);
    expect(d3.rest).toBe(true);
    expect(d3.title).toBe("Rest day");
    expect(d3.light).toBeNull();
    expect(road.totalKm).toBe(670);
  });

  it("a day ends where its end point is on the road, walking on (an out-and-back passes a town twice)", () => {
    // Out to km 300 and back: the profile's spots at 100 and 500 are both near the same town.
    const back = PROFILE.map((p) => ({ ...p, ...spot(p.alongKm <= 300 ? p.alongKm : 600 - p.alongKm) }));
    const plans = [
      day("a", [{ id: "a", type: "leg", title: "A to B", ...spot(300) }], 100, 200),
      day("b", [{ id: "b", type: "leg", title: "B to A", ...spot(100) }], 100, 200),
      day("c", [{ id: "c", type: "leg", title: "A to C", ...spot(0) }], 100, 200),
    ];
    const r = tripRoad({ dayPlans: plans, profile: back });
    expect(r.days.map((d) => d.toKm)).toEqual([300, 500, 500]);
    expect(r.days[0].bedM).toBe(1500);
  });

  it("names the passes a day crosses and the trip's top", () => {
    expect(road.days[0].passes).toEqual([]);
    expect(road.days[1].passes).toEqual([{ name: "Sela", elevM: 4170, alongKm: 400 }]);
    expect(road.days[1].topM).toBe(4170);
    expect(road.top).toEqual({ elevM: 4170, name: "Sela" });
  });

  it("shows only beds the rider picked; the planner's filler is an open night", () => {
    expect(road.days[0].bed).toBe("Zewa Cottage");
    expect(road.days[0].bedOpen).toBe(false);
    expect(road.days[1].bed).toBeNull();
    expect(road.days[1].bedOpen).toBe(true);
    // The rest day keeps the bed it has.
    expect(road.days[2].bed).toBe("Tara Home Stay");
    expect(road.openNights).toBe(1);
  });

  it("keeps the rider's sights, not the planner's Explore filler", () => {
    expect(road.days[0].sights).toEqual(["Dirang Dzong"]);
  });

  it("dates each day from the trip start when the day has none", () => {
    expect(road.days.map((d) => d.dateLabel)).toEqual(["Thu 4 Feb", "Fri 5 Feb", "Sat 6 Feb"]);
  });

  it("the trip start beats a day's stale date; a day's own date only when the trip has none", () => {
    const stale = [day("d1", [{ id: "l1", type: "leg", title: "Guwahati to Kaziranga" }], 186, 200, "2026-12-31")];
    expect(tripRoad({ dayPlans: stale, startDate: "2026-12-28" }).days[0].dateLabel).toBe("Mon 28 Dec");
    expect(tripRoad({ dayPlans: stale }).days[0].dateLabel).toBe("Thu 31 Dec");
  });

  it("names the trip's ends by town when Plan saved a street", () => {
    const plans = [
      day("d1", [{ id: "l1", type: "leg", title: "Arunodoi Path Ghoramara Road 17a to Bokakhat" }], 150, 180),
      day("d2", [{ id: "l2", type: "leg", title: "Bokakhat to Kaziranga" }], 36, 40),
    ];
    const r = tripRoad({
      dayPlans: plans,
      startLocation: "Arunodoi Path Ghoramara Road 17a, Guwahati, Assam 781001, India",
      endLocation: "Kaziranga, Assam",
    });
    expect(r.days.map((d) => d.title)).toEqual(["Guwahati → Bokakhat", "Bokakhat → Kaziranga"]);
    expect(road.days[0].title).toBe("Guwahati → Dirang");
  });

  it("warns of snow on a high pass in winter and of a high bed", () => {
    const kinds = road.days[1].warnings.map((w) => w.kind);
    expect(kinds).toContain("snow");
    expect(road.days[1].warnings.find((w) => w.kind === "snow")!.text).toMatch(/^Sela can close after snow/);
    // Tawang sleeps at ~3,050 m.
    expect(kinds).toContain("altitude");
    expect(road.days[0].warnings.map((w) => w.kind)).not.toContain("altitude");
  });

  it("a day over a high pass that isn't named still gets the snow warning", () => {
    const unnamed = tripRoad({ dayPlans: PLANS, startDate: "2027-02-04", profile: PROFILE });
    expect(unnamed.days[1].warnings.find((w) => w.kind === "snow")!.text).toMatch(/^The road over 4,170 m can close after snow/);
    expect(unnamed.days[0].warnings.map((w) => w.kind)).not.toContain("snow");
  });

  it("no snow warning in summer", () => {
    const summer = tripRoad({ dayPlans: PLANS, startDate: "2027-06-10", profile: PROFILE, landmarks: [SELA] });
    expect(summer.days[1].warnings.map((w) => w.kind)).not.toContain("snow");
  });

  it("without a profile the days still get daylight and beds, but no heights", () => {
    // Plan's days carry where they end; that's where the sun is read.
    const dirang = { lat: 27.36, lng: 92.24 };
    const plans = PLANS.map((d, i) => (i ? d : { ...d, items: d.items.map((it) => (it.type === "leg" ? { ...it, ...dirang } : it)) }));
    const flat = tripRoad({ dayPlans: plans, startDate: "2027-02-04" });
    expect(flat.days[0].fromKm).toBeNull();
    expect(flat.days[0].topM).toBeNull();
    expect(flat.days[0].light).not.toBeNull();
    expect(flat.days[0].bed).toBe("Zewa Cottage");
    expect(flat.top).toBeNull();
  });

  it("no dates: no daylight, no snow guess", () => {
    const undated = tripRoad({ dayPlans: PLANS, profile: PROFILE, landmarks: [SELA] });
    expect(undated.days[1].light).toBeNull();
    expect(undated.days[1].dateLabel).toBeNull();
    expect(undated.days[1].warnings.map((w) => w.kind)).not.toContain("snow");
  });

  it("empty and missing plans", () => {
    expect(tripRoad({ dayPlans: null }).days).toEqual([]);
    expect(firstOpenDay(tripRoad({ dayPlans: [] }))).toBeNull();
  });
});

describe("passHeight", () => {
  it("a known pass keeps its real height when the terrain samples shave its top", () => {
    expect(passHeight({ name: "Sela Pass", elevM: 4050 })).toBe(4170);
    expect(passHeight({ name: "Nowhere Pass", elevM: 2890 })).toBe(2890);
    const shaved = tripRoad({ dayPlans: PLANS, startDate: "2027-02-04", profile: PROFILE.map((p) => ({ ...p, elevM: Math.min(p.elevM, 4050) })), landmarks: [{ ...SELA, elevM: 4050 }] });
    expect(shaved.top).toEqual({ elevM: 4170, name: "Sela" });
    expect(shaved.days[1].topM).toBe(4170);
  });
});

describe("dayLight", () => {
  const feb = new Date(Date.UTC(2027, 1, 5));
  const tawang = { lat: 27.58, lng: 91.86 };

  it("leaves at 8 when the ride fits, and counts the light left", () => {
    const l = dayLight(feb, tawang, 360, true)!;
    expect(l.leaveMin).toBe(480);
    expect(l.arriveMin).toBe(840);
    // Early February sunset in Tawang is close to 5 pm.
    expect(l.sunsetMin).toBeGreaterThan(16 * 60 + 45);
    expect(l.sunsetMin).toBeLessThan(17 * 60 + 15);
    expect(l.spareMin).toBe(l.sunsetMin - 840);
  });

  it("leaves earlier on a long mountain day so you're in by 4:30, never before first light", () => {
    const l = dayLight(feb, tawang, 9 * 60, true)!;
    expect(l.arriveByMin).toBe(16 * 60 + 30);
    expect(l.leaveMin).toBe(7 * 60 + 30);
    const long = dayLight(feb, tawang, 13 * 60, true)!;
    expect(long.leaveMin).toBeGreaterThanOrEqual(Math.round(long.sunriseMin / 5) * 5 - 5);
    expect(long.arriveMin).toBeGreaterThan(long.sunsetMin);
  });

  it("warns in words about a ride into the dark, a late arrival, an early start", () => {
    const plan = (min: number) => [day("x", [{ id: "l", type: "leg", title: "A to B", lat: 27.58, lng: 91.86 }], 300, min), day("y", [], 0, 0)];
    const kind = (min: number) => tripRoad({ dayPlans: plan(min), startDate: "2027-02-05", profile: PROFILE.slice(0, 4) }).days[0].warnings.map((w) => w.kind);
    expect(kind(13 * 60)).toContain("dark");
    expect(kind(10.5 * 60)).toContain("late");
    expect(kind(9.75 * 60)).toContain("early");
    expect(kind(6 * 60)).toEqual([]);
  });
});

describe("words", () => {
  it("clock, span and the line under the title", () => {
    expect(clock(480)).toBe("8:00 am");
    expect(clock(14 * 60)).toBe("2:00 pm");
    expect(clock(12 * 60 + 5)).toBe("12:05 pm");
    expect(span(180)).toBe("3 h");
    expect(span(95)).toBe("1 h 40 min");
    expect(span(40)).toBe("40 min");
    expect(roadLine(tripRoad({ dayPlans: PLANS }))).toBe("3 days · 670 km");
  });

  it("opens the first ride with a warning", () => {
    const road = tripRoad({ dayPlans: PLANS, startDate: "2027-02-04", profile: PROFILE, landmarks: [SELA] });
    expect(firstOpenDay(road)).toBe("d2");
  });
});

describe("tonight's bed from the night halt (owner's phone check)", () => {
  const plans: DayPlan[] = [
    day("h1", [
      { id: "l1", type: "leg", title: "Guwahati to Namfang - Sangti Riverside Homestay" },
      { id: "s1", type: "lodging", title: "Find accommodation" },
    ], 375, 660),
    day("h2", [
      { id: "l2", type: "leg", title: "Namfang - Sangti Riverside Homestay to Dirang" },
      { id: "s2", type: "lodging", title: "Find accommodation" },
    ], 22, 40),
  ];
  const road = tripRoad({ dayPlans: plans, startDate: "2026-12-28" });

  it("a halt put on a homestay is that night's bed, from the halt, not a search", () => {
    expect(road.days[0].bed).toBe("Namfang - Sangti Riverside Homestay");
    expect(road.days[0].bedFromHalt).toBe(true);
    expect(road.days[0].bedOpen).toBe(false);
    expect(road.days[0].bedTown).toBeNull();
    expect(road.openNights).toBe(0);
  });

  it("a town halt with no bed gives the town to search; Plan's own split gives none", () => {
    const r = tripRoad({
      dayPlans: [
        day("a", [{ id: "l", type: "leg", title: "Guwahati to Dirang" }, { id: "s", type: "lodging", title: "Find accommodation" }], 300, 480),
        day("b", [{ id: "l", type: "leg", title: "Dirang to Overnight near km 520" }, { id: "s", type: "lodging", title: "Find accommodation" }], 220, 400),
        day("c", [{ id: "l", type: "leg", title: "Overnight near km 520 to Tawang" }], 100, 200),
      ],
    });
    expect(r.days[0].bedTown).toBe("Dirang");
    expect(r.days[0].bedFromHalt).toBe(false);
    expect(r.days[1].bedTown).toBeNull();
    expect(r.days[1].bedOpen).toBe(true);
  });
});

describe("spareLabel", () => {
  it("exact minutes under an hour, so it matches the times shown", () => {
    expect(spareLabel(-39)).toBe("39 min after dark");
    expect(spareLabel(25)).toBe("25 min of light spare");
    expect(spareLabel(130)).toBe("2 h 10 min of light spare");
    expect(spareLabel(-75)).toBe("1 h 20 min after dark");
  });
});
