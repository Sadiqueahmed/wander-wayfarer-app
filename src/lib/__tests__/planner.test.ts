import { describe, expect, it } from "vitest";
import { estimateDayCost } from "@/lib/planner/estimateDayCost";
import { splitDayPlan } from "@/lib/planner/splitDay";
import type { DayPlan } from "@/types";

describe("estimateDayCost", () => {
  it("is fuel at ₹4/km plus ₹3,000 for stay and food", () => {
    expect(estimateDayCost(0)).toBe(3000);
    expect(estimateDayCost(250)).toBe(4000);
  });
  it("is deterministic (no random component)", () => {
    expect(estimateDayCost(123.4)).toBe(estimateDayCost(123.4));
  });
  it("treats bad input as 0 km", () => {
    expect(estimateDayCost(-10)).toBe(3000);
    expect(estimateDayCost(NaN)).toBe(3000);
  });
});

const day = (id: string, date: string, kms: number[]): DayPlan => ({
  id,
  date,
  items: kms.map((km, i) => ({ id: `${id}-${i}`, type: "leg", title: `leg ${i}`, distanceKm: km })),
  summary: { distanceKm: kms.reduce((a, b) => a + b, 0), durationMin: 300, estimatedCost: 5000 },
});

describe("splitDayPlan", () => {
  it("returns null for a missing day or a day with fewer than 2 items", () => {
    expect(splitDayPlan([day("d1", "2026-12-01", [100])], 1)).toBeNull();
    expect(splitDayPlan([day("d1", "2026-12-01", [100, 50])], 3)).toBeNull();
  });

  it("splits items in half and shares the summary by distance", () => {
    const out = splitDayPlan([day("d1", "2026-12-01", [150, 50])], 1)!;
    expect(out).toHaveLength(2);
    expect(out[0].items).toHaveLength(1);
    expect(out[1].items).toHaveLength(1);
    expect(out[0].summary.distanceKm).toBe(150);
    expect(out[1].summary.distanceKm).toBe(50);
    // Totals are preserved exactly.
    expect(out[0].summary.durationMin + out[1].summary.durationMin).toBe(300);
    expect(out[0].summary.estimatedCost + out[1].summary.estimatedCost).toBe(5000);
  });

  it("moves the new day and every later day one day later", () => {
    const out = splitDayPlan(
      [day("d1", "2026-12-01", [10, 10]), day("d2", "2026-12-02", [10, 10])],
      1,
    )!;
    expect(out.map((d) => d.date)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(new Set(out.map((d) => d.id)).size).toBe(3);
  });
});
