import { describe, expect, it } from "vitest";
import { createUpdateThrottle, safeToApplyUpdate } from "@/lib/appUpdate";

describe("createUpdateThrottle", () => {
  it("checks the first time, then not again inside the gap", () => {
    const should = createUpdateThrottle(1000);
    expect(should(0)).toBe(true);
    expect(should(500)).toBe(false);
    expect(should(999)).toBe(false);
    expect(should(1000)).toBe(true);
  });
});

describe("safeToApplyUpdate", () => {
  it("applies on a move to another page", () => {
    expect(safeToApplyUpdate("/community", "/plan")).toBe(true);
  });
  it("not without a move", () => {
    expect(safeToApplyUpdate("/plan", "/plan")).toBe(false);
  });
  it("never into or out of Ride Mode", () => {
    expect(safeToApplyUpdate("/road", "/road/ride")).toBe(false);
    expect(safeToApplyUpdate("/road/ride", "/road")).toBe(false);
    expect(safeToApplyUpdate("/road/ride/abc", "/me")).toBe(false);
  });
  it("other /road pages are fine", () => {
    expect(safeToApplyUpdate("/road", "/road/rider")).toBe(true);
  });
});
