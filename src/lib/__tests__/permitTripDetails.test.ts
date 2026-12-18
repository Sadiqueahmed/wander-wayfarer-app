import { describe, expect, it } from "vitest";
import { tripDetailsFor } from "../permitFit";
import { permitsLink } from "@/data/permits";

describe("tripDetailsFor (P11.8 B5d)", () => {
  it("counts days inclusively from the trip's dates, and keeps riders", () => {
    expect(tripDetailsFor({ startDate: "2026-12-20", endDate: "2026-12-25", travelers: 2 })).toEqual({ from: "2026-12-20", days: 6, riders: 2 });
  });
  it("falls back to the planned riding days when there's no end date", () => {
    expect(tripDetailsFor({ startDate: "2026-12-20", plannedDays: 4 })).toEqual({ from: "2026-12-20", days: 4 });
  });
  it("leaves out what isn't set or doesn't make sense", () => {
    expect(tripDetailsFor({})).toEqual({});
    expect(tripDetailsFor({ startDate: "2026-12-25", endDate: "2026-12-20", travelers: 0 })).toEqual({ from: "2026-12-25" });
    expect(tripDetailsFor({ startDate: "soon" })).toEqual({});
  });
  it("crosses month ends correctly", () => {
    expect(tripDetailsFor({ startDate: "2026-12-30", endDate: "2027-01-02" }).days).toBe(4);
  });
});

describe("permitsLink with a trip", () => {
  it("carries start, days and riders so /permits fits the real trip", () => {
    expect(permitsLink(["Arunachal Pradesh"], undefined, "check", { from: "2026-12-20", days: 6, riders: 2 })).toBe(
      "/permits?states=arunachal-pradesh&from=2026-12-20&days=6&riders=2#check",
    );
  });
  it("is unchanged without one", () => {
    expect(permitsLink(["Arunachal Pradesh"])).toBe("/permits?states=arunachal-pradesh#check");
  });
});
