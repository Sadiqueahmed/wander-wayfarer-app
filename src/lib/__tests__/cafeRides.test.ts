import { describe, expect, it } from "vitest";
import {
  busiestHub,
  hubBySlug,
  inCafeGuide,
  istTimeLabel,
  leaveLabel,
  leaveOptions,
  leaveTime,
  openOnArrival,
  rideFrom,
} from "@/lib/cafes";

// Friday 11 Dec 2026, 10 am in India.
const FRI = new Date("2026-12-11T10:00:00+05:30");
const at = (iso: string) => new Date(`${iso}+05:30`);
const hours = { opens_at: "08:00:00", closes_at: "18:00:00", closed_day: null };

describe("leaveTime", () => {
  it("is now for now", () => {
    expect(leaveTime("now", FRI)).toEqual(FRI);
  });
  it("is 7 am IST tomorrow, Saturday or Sunday", () => {
    expect(leaveTime("tomorrow", FRI)).toEqual(at("2026-12-12T07:00:00"));
    expect(leaveTime("sat", FRI)).toEqual(at("2026-12-12T07:00:00"));
    expect(leaveTime("sun", FRI)).toEqual(at("2026-12-13T07:00:00"));
  });
  it("is today on the day before 7 am, next week after", () => {
    expect(leaveTime("sun", at("2026-12-13T06:00:00"))).toEqual(at("2026-12-13T07:00:00"));
    expect(leaveTime("sun", at("2026-12-13T09:00:00"))).toEqual(at("2026-12-20T07:00:00"));
  });
  it("works late at night IST, when the UTC date is a day behind", () => {
    // 1 am Saturday IST = 19:30 Friday UTC.
    expect(leaveTime("tomorrow", at("2026-12-12T01:00:00"))).toEqual(at("2026-12-13T07:00:00"));
  });
});

describe("leave labels and options", () => {
  it("names the day", () => {
    expect(leaveLabel("now", FRI)).toBe("Now");
    expect(leaveLabel("tomorrow", FRI)).toBe("Tomorrow 7 am");
    expect(leaveLabel("sun", FRI)).toBe("Sun 7 am");
    expect(leaveLabel("sun", at("2026-12-13T06:00:00"))).toBe("Today 7 am");
  });
  it("shows a Saturday that is tomorrow once", () => {
    expect(leaveOptions(FRI).map((o) => o.value)).toEqual(["now", "tomorrow", "sun"]);
    expect(leaveOptions(at("2026-12-09T10:00:00")).map((o) => o.value)).toEqual(["now", "tomorrow", "sat", "sun"]);
  });
  it("prints IST clock times", () => {
    expect(istTimeLabel(at("2026-12-13T08:40:00"))).toBe("8:40 am");
    expect(istTimeLabel(at("2026-12-13T13:05:00"))).toBe("1:05 pm");
  });
});

describe("openOnArrival", () => {
  const sun7 = at("2026-12-13T07:00:00");
  it("is open when you arrive inside the hours", () => {
    const a = openOnArrival(hours, sun7, 100);
    expect(a.state).toBe("open");
    expect(a.label).toBe("Open on arrival");
    expect(istTimeLabel(a.arrive)).toBe("8:40 am");
  });
  it("warns when you'd arrive before it opens", () => {
    expect(openOnArrival(hours, sun7, 30)).toMatchObject({ state: "opens_later", label: "Opens 8 am" });
  });
  it("knows when it has closed", () => {
    expect(openOnArrival(hours, at("2026-12-13T17:00:00"), 90)).toMatchObject({ state: "closed_by_then", label: "Closed by then" });
  });
  it("checks the closed day on the arrival day, not the leaving day", () => {
    // Leave Saturday 11 pm, arrive Sunday 1 am... closed Sundays wins.
    const d = { ...hours, closed_day: "sun" };
    expect(openOnArrival(d, at("2026-12-12T23:00:00"), 120)).toMatchObject({ state: "closed_day", label: "Closed Sundays" });
    expect(openOnArrival(d, at("2026-12-12T09:00:00"), 60).state).toBe("open");
  });
  it("treats a midnight close as late, not closed", () => {
    expect(openOnArrival({ ...hours, closes_at: "00:00:00" }, at("2026-12-13T21:00:00"), 30).state).toBe("open");
  });
  it("says so when hours are unknown", () => {
    expect(openOnArrival({ opens_at: null, closes_at: null, closed_day: null }, sun7, 30)).toMatchObject({ state: "unknown" });
  });
});

describe("guides", () => {
  it("breakfast = opens by 8 and under 2 hours", () => {
    expect(inCafeGuide("breakfast", 100, { opens_at: "07:30:00" })).toBe(true);
    expect(inCafeGuide("breakfast", 100, { opens_at: "09:00:00" })).toBe(false);
    expect(inCafeGuide("breakfast", 150, { opens_at: "07:00:00" })).toBe(false);
    expect(inCafeGuide("breakfast", 30, { opens_at: null })).toBe(false);
  });
  it("near and long split by ride time", () => {
    expect(inCafeGuide("near", 60, { opens_at: null })).toBe(true);
    expect(inCafeGuide("near", 65, { opens_at: null })).toBe(false);
    expect(inCafeGuide("long", 120, { opens_at: null })).toBe(false);
    expect(inCafeGuide("long", 240, { opens_at: null })).toBe(true);
    expect(inCafeGuide("long", 400, { opens_at: null })).toBe(false);
  });
});

describe("hubs", () => {
  it("picks the hub with most cafes within 3 hours", () => {
    const nearShillong = [
      { lat: 25.6714, lng: 91.8846 },
      { lat: 25.2843, lng: 91.7302 },
      { lat: 25.2016, lng: 91.9387 },
    ];
    expect(busiestHub(nearShillong).name).toBe("Shillong");
  });
  it("finds a hub by slug", () => {
    expect(hubBySlug("kohima")?.name).toBe("Kohima");
    expect(hubBySlug("nowhere")).toBeNull();
  });
  it("names the ride from the chosen hub", () => {
    const shillong = hubBySlug("shillong")!;
    expect(rideFrom({ lat: 25.6714, lng: 91.8846 }, shillong, "Shillong").fromName).toBe("Shillong");
  });
});

import { closedDayPlural, nearbyCafes, openNowLabel, sameLeave } from "@/lib/cafes";

describe("leave options order", () => {
  it("lists choices in time order, with today before tomorrow", () => {
    // Saturday 1 am: today 7 am comes before tomorrow (Sunday) 7 am.
    expect(leaveOptions(at("2026-12-12T01:00:00")).map((o) => o.label)).toEqual(["Now", "Today 7 am", "Tomorrow 7 am"]);
  });
  it("knows when two choices are the same moment", () => {
    expect(sameLeave("sat", "tomorrow", FRI)).toBe(true);
    expect(sameLeave("sun", "tomorrow", FRI)).toBe(false);
    expect(sameLeave("now", "now", FRI)).toBe(true);
  });
});

describe("openNowLabel", () => {
  const d = { opens_at: "08:00:00", closes_at: "18:00:00", closed_day: "tue" };
  it("reads the hours right now (IST)", () => {
    expect(openNowLabel(d, at("2026-12-13T10:00:00"))).toEqual({ open: true, label: "Open till 6 pm" });
    expect(openNowLabel(d, at("2026-12-13T07:00:00"))).toEqual({ open: false, label: "Opens 8 am" });
    expect(openNowLabel(d, at("2026-12-13T19:00:00"))).toEqual({ open: false, label: "Closed now · opens 8 am" });
    expect(openNowLabel(d, at("2026-12-15T10:00:00"))).toEqual({ open: false, label: "Closed today" });
  });
  it("says Open now with a late close, and nothing without hours", () => {
    expect(openNowLabel({ ...d, closes_at: "00:00:00" }, at("2026-12-13T22:00:00"))?.label).toBe("Open now");
    expect(openNowLabel({ opens_at: null, closes_at: null, closed_day: null })).toBeNull();
    expect(openNowLabel(null)).toBeNull();
  });
  it("names the closed day", () => {
    expect(closedDayPlural("tue")).toBe("Tuesdays");
    expect(closedDayPlural(null)).toBeNull();
  });
});

describe("nearbyCafes", () => {
  const self = { id: "a", lngLat: [91.73, 25.27] as [number, number] };
  it("lists other cafes within reach, nearest first, not itself", () => {
    const others = [
      self,
      { id: "far", lngLat: [94.1, 25.67] as [number, number] },
      { id: "b", lngLat: [91.94, 25.2] as [number, number] },
      { id: "c", lngLat: [91.72, 25.3] as [number, number] },
      { id: "nopin", lngLat: null },
    ];
    expect(nearbyCafes(self, others).map((n) => n.place.id)).toEqual(["c", "b"]);
  });
  it("is empty without a pin", () => {
    expect(nearbyCafes({ id: "x", lngLat: null }, [self])).toEqual([]);
  });
});
