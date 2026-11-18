import { describe, expect, it } from "vitest";
import { countdownTo, currentRidersMeet, nermPhaseLine, nermSeason } from "@/lib/events/nerm";
import { NERM_EDITIONS, NERM_PEAK, ordinal } from "@/data/nerm";
import type { NortheastEvent } from "@/types/event";

const meet = (over: Partial<NortheastEvent> = {}): NortheastEvent =>
  ({ id: "m", slug: "nerm-2026", name: "North East Riders Meet", start_date: "2026-11-20", end_date: "2026-11-22", is_published: true, kind: "riders_meet", ...over }) as NortheastEvent;
// Noon IST on a date.
const at = (d: string) => new Date(`${d}T12:00:00+05:30`);

describe("nermSeason", () => {
  it("counts down from 45 days before", () => {
    expect(nermSeason([meet()], at("2026-10-06"))).toMatchObject({ phase: "countdown", daysToStart: 45 });
    expect(nermSeason([meet()], at("2026-10-05"))).toBeNull();
    
    expect(nermSeason([meet()], at("2026-11-18"))).toMatchObject({ phase: "countdown", daysToStart: 2 });
  });

  it("is live during the meet, with the day number", () => {
    expect(nermSeason([meet()], at("2026-11-20"))).toMatchObject({ phase: "live", day: 1, totalDays: 3 });
    expect(nermSeason([meet()], at("2026-11-21"))).toMatchObject({ phase: "live", day: 2 });
  });

  it("recaps for 5 days after, then disappears", () => {
    expect(nermSeason([meet()], at("2026-11-27"))).toMatchObject({ phase: "recap" });
    expect(nermSeason([meet()], at("2026-11-28"))).toBeNull();
  });

  it("ignores festivals and unpublished meets", () => {
    expect(nermSeason([meet({ kind: "festival" }), meet({ is_published: false })], at("2026-11-21"))).toBeNull();
  });

  it("phase lines", () => {
    expect(nermPhaseLine(nermSeason([meet()], at("2026-11-18"))!)).toBe("Starts in 2 days");
    expect(nermPhaseLine(nermSeason([meet()], at("2026-11-19"))!)).toBe("Starts tomorrow");
    expect(nermPhaseLine(nermSeason([meet()], at("2026-11-21"))!)).toBe("Live now · Day 2 of 3");
    expect(nermPhaseLine(nermSeason([meet()], at("2026-11-24"))!)).toBe("Rode NERM? Share your ride");
  });
});

describe("currentRidersMeet", () => {
  const y26 = meet();
  const y27 = meet({ id: "n", slug: "nerm-2027", start_date: "2027-11-19", end_date: "2027-11-21" });
  it("prefers the one in season, then the next, then the latest", () => {
    expect(currentRidersMeet([y27, y26], at("2026-11-21"))?.slug).toBe("nerm-2026");
    expect(currentRidersMeet([y26, y27], at("2027-03-01"))?.slug).toBe("nerm-2027");
    expect(currentRidersMeet([y26], at("2027-03-01"))?.slug).toBe("nerm-2026");
    expect(currentRidersMeet([], at("2027-03-01"))).toBeNull();
  });
});

describe("countdown and history", () => {
  it("counts to IST midnight of the start", () => {
    expect(countdownTo("2026-11-20", new Date("2026-11-18T12:00:00+05:30"))).toEqual({ days: 1, hours: 12, minutes: 0 });
    expect(countdownTo("2026-11-20", new Date("2026-11-21T00:00:00+05:30"))).toEqual({ days: 0, hours: 0, minutes: 0 });
  });

  it("has 16 editions in order, with the peak crowd", () => {
    expect(NERM_EDITIONS).toHaveLength(16);
    expect(NERM_EDITIONS.map((e) => e.edition)).toEqual([...Array(16)].map((_, i) => i + 1));
    expect(NERM_PEAK).toBe(3500);
    expect([1, 2, 3, 11, 16, 22].map(ordinal)).toEqual(["1st", "2nd", "3rd", "11th", "16th", "22nd"]);
  });
});
