import { describe, expect, it } from "vitest";
import { isGoodInMonth, parseBestMonths, parsePoint, placeTypeLabel } from "@/lib/places";

const months = (text: string) => {
  const set = parseBestMonths(text);
  return set ? [...set].sort((a, b) => a - b) : null;
};

describe("parseBestMonths", () => {
  it("reads a simple range", () => {
    expect(months("Mar-Jun")).toEqual([2, 3, 4, 5]);
  });

  it("wraps over the new year", () => {
    expect(months("Oct-Mar")).toEqual([0, 1, 2, 9, 10, 11]);
    expect(months("Nov - Apr")).toEqual([0, 1, 2, 3, 10, 11]);
  });

  it("reads several ranges", () => {
    expect(months("Mar-May, Sep-Nov")).toEqual([2, 3, 4, 8, 9, 10]);
  });

  it("treats year-round as every month", () => {
    expect(months("Year-round")).toHaveLength(12);
  });

  it("reads a single month with day numbers", () => {
    expect(months("Dec 1-10")).toEqual([11]);
  });

  it("returns null for text it can't read", () => {
    expect(parseBestMonths("")).toBeNull();
    expect(parseBestMonths(null)).toBeNull();
    expect(parseBestMonths("after the rains")).toBeNull();
  });
});

describe("isGoodInMonth", () => {
  it("matches months inside the range only", () => {
    expect(isGoodInMonth("Oct-May", 0)).toBe(true);
    expect(isGoodInMonth("Oct-May", 6)).toBe(false);
  });

  it("never matches an unknown best time", () => {
    expect(isGoodInMonth(null, 3)).toBe(false);
  });
});

describe("parsePoint", () => {
  it("reads PostgREST point text as [lng, lat]", () => {
    expect(parsePoint("(91.8622,27.5856)")).toEqual([91.8622, 27.5856]);
  });

  it("rejects missing and malformed values", () => {
    expect(parsePoint(null)).toBeNull();
    expect(parsePoint("91.8,27.5")).toBeNull();
    expect(parsePoint("(500,27)")).toBeNull();
  });
});

describe("placeTypeLabel", () => {
  it("labels known and unknown types", () => {
    expect(placeTypeLabel("pass")).toBe("Mountain pass");
    expect(placeTypeLabel("biker-route")).toBe("Biker route");
    expect(placeTypeLabel(null)).toBe("Place");
  });
});
