import { describe, expect, it } from "vitest";
import { DEFAULT_PACE, daysUntil, nextUpFestival, permitRow, ridePlan } from "@/lib/events/ridePlan";
import type { NortheastEvent } from "@/types/event";

// 2026-12-21 10:00 IST
const NOW = new Date("2026-12-21T04:30:00Z");

const fest = (over: Partial<NortheastEvent>): NortheastEvent =>
  ({ id: "x", name: "X", start_date: "2026-12-30", end_date: "2027-01-01", state: "Arunachal Pradesh", ...over }) as NortheastEvent;

describe("ridePlan", () => {
  it("reaches the day before and leaves early enough (760 km at 250 a day = 4 days)", () => {
    const p = ridePlan(fest({}), 760, DEFAULT_PACE, NOW);
    expect(p).toMatchObject({ km: 760, days: 4, leave: "2026-12-26", reach: "2026-12-29", start: "2026-12-30", late: false });
  });

  it("a short ride is one day, the day before", () => {
    const p = ridePlan(fest({}), 120, DEFAULT_PACE, NOW);
    expect(p).toMatchObject({ days: 1, leave: "2026-12-29", reach: "2026-12-29" });
  });

  it("adds a rest day only on multi-day rides", () => {
    expect(ridePlan(fest({}), 760, { ...DEFAULT_PACE, restDay: true }, NOW).days).toBe(5);
    expect(ridePlan(fest({}), 120, { ...DEFAULT_PACE, restDay: true }, NOW).days).toBe(1);
  });

  it("when the leave day has passed, leaves today and says it's late", () => {
    const p = ridePlan(fest({ start_date: "2026-12-23" }), 760, DEFAULT_PACE, NOW);
    expect(p).toMatchObject({ leave: "2026-12-21", reach: "2026-12-24", late: true });
  });

  it("leaving today but still in time is not late", () => {
    const p = ridePlan(fest({ start_date: "2026-12-23" }), 300, DEFAULT_PACE, NOW);
    expect(p).toMatchObject({ leave: "2026-12-21", reach: "2026-12-22", late: false });
  });
});

describe("permitRow", () => {
  it("Arunachal: apply 4 days before leaving", () => {
    expect(permitRow(fest({}), "2026-12-26", NOW)).toMatchObject({ name: "Arunachal ILP", applyBy: "2026-12-22" });
  });
  it("never asks to apply in the past", () => {
    expect(permitRow(fest({}), "2026-12-22", NOW)?.applyBy).toBe("2026-12-21");
  });
  it("none for states without an ILP", () => {
    expect(permitRow(fest({ state: "Assam" }), "2026-12-26", NOW)).toBeNull();
    expect(permitRow(fest({ state: "Meghalaya" }), "2026-12-26", NOW)).toBeNull();
  });
});

describe("nextUpFestival", () => {
  it("picks the soonest that hasn't started", () => {
    const events = [
      fest({ id: "live", start_date: "2026-12-20", end_date: "2026-12-22" }),
      fest({ id: "later", start_date: "2027-02-07", end_date: "2027-02-09" }),
      fest({ id: "soon", start_date: "2026-12-30" }),
    ];
    expect(nextUpFestival(events, NOW)?.id).toBe("soon");
    expect(daysUntil(events[2], NOW)).toBe(9);
  });
  it("null when nothing is coming", () => {
    expect(nextUpFestival([], NOW)).toBeNull();
  });
});
