import { describe, expect, it } from "vitest";
import { planMeta, planTiles } from "../planSheet";

describe("planMeta", () => {
  it("dates without the year, and riders when more than one", () => {
    expect(planMeta({ startDate: "2026-12-20", endDate: "2026-12-25", travelers: 2 })).toBe("20–25 Dec · 2 riders");
  });
  it("leaves out a solo rider and unset dates", () => {
    expect(planMeta({ startDate: "", endDate: "", travelers: 1 })).toBeNull();
    expect(planMeta({ startDate: "2026-12-20", endDate: "", travelers: 0 })).toBe("20 Dec");
  });
});

describe("planTiles", () => {
  it("km with Indian grouping, days, and an amber permit tile", () => {
    expect(planTiles({ distanceKm: 1010.4, days: 5, permits: 1 })).toEqual([
      { value: "1,010", label: "km" },
      { value: "5", label: "riding days" },
      { value: "1", label: "permit", warn: true },
    ]);
  });
  it("only real numbers: nothing before there's a route", () => {
    expect(planTiles({ distanceKm: 0, days: 0, permits: 0 })).toEqual([]);
    expect(planTiles({ distanceKm: 230, days: 1, permits: 0 })).toEqual([
      { value: "230", label: "km" },
      { value: "1", label: "riding day" },
    ]);
  });
});
