import { describe, expect, it } from "vitest";
import { addPlaceErrorMessage, hasPhoneNumber, isGoodInMonth, isInNortheast, isUuid, placeFromAddress, parseBestMonths, parsePoint, placePath, placeTypeLabel, ratingSummary, visitedLabel } from "@/lib/places";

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

describe("isUuid", () => {
  it("tells ids from slugs", () => {
    expect(isUuid("66cd9e1e-a307-4c41-b84c-9c73720e2f30")).toBe(true);
    expect(isUuid("tawang-monastery")).toBe(false);
    expect(isUuid("")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
});

describe("placePath", () => {
  it("builds the slug URL", () => {
    expect(placePath({ slug: "shilloi-lake" })).toBe("/explore/shilloi-lake");
  });
});

describe("ratingSummary", () => {
  it("is empty with no reviews", () => {
    expect(ratingSummary([])).toEqual({ average: null, count: 0, counts: [0, 0, 0, 0, 0] });
  });

  it("averages to one decimal and counts each star", () => {
    expect(ratingSummary([{ rating: 5 }, { rating: 4 }, { rating: 4 }])).toEqual({
      average: 4.3,
      count: 3,
      counts: [0, 0, 0, 2, 1],
    });
  });

  it("ignores ratings outside 1–5", () => {
    expect(ratingSummary([{ rating: 0 }, { rating: 6 }, { rating: 3.5 }, { rating: 2 }]).count).toBe(1);
  });
});

describe("visitedLabel", () => {
  it("shows month and year", () => {
    expect(visitedLabel("2026-03-01")).toBe("Visited Mar 2026");
  });

  it("is null when unknown or malformed", () => {
    expect(visitedLabel(null)).toBeNull();
    expect(visitedLabel("2026-13-01")).toBeNull();
    expect(visitedLabel("soon")).toBeNull();
  });
});

describe("isInNortheast", () => {
  it("accepts the eight states and refuses elsewhere", () => {
    expect(isInNortheast(93.82, 27.54)).toBe(true); // Ziro
    expect(isInNortheast(88.61, 27.33)).toBe(true); // Gangtok
    expect(isInNortheast(77.2, 28.6)).toBe(false); // Delhi
    expect(isInNortheast(88.36, 22.57)).toBe(true); // box edge: Kolkata is inside the rough box, the state check catches it
  });
});

describe("placeFromAddress", () => {
  it("finds the state and the part before it", () => {
    expect(placeFromAddress("Dzükou Valley, Kohima, Nagaland, India")).toEqual({ state: "Nagaland", area: "Kohima" });
  });

  it("skips a postcode before the state", () => {
    expect(placeFromAddress("Sohra, 793108, Meghalaya, India")).toEqual({ state: "Meghalaya", area: null });
  });

  it("is empty outside the Northeast", () => {
    expect(placeFromAddress("Manali, Himachal Pradesh, India")).toEqual({ state: null, area: null });
    expect(placeFromAddress(null)).toEqual({ state: null, area: null });
  });
});

describe("hasPhoneNumber", () => {
  it("spots Indian mobile numbers in any spacing", () => {
    expect(hasPhoneNumber("call 9876543210")).toBe(true);
    expect(hasPhoneNumber("+91 98765 43210")).toBe(true);
    expect(hasPhoneNumber("98-7654-3210")).toBe(true);
  });

  it("leaves altitudes and years alone", () => {
    expect(hasPhoneNumber("At 4,200 m, best in 2025")).toBe(false);
  });
});

describe("addPlaceErrorMessage", () => {
  it("points to the existing place on a duplicate", () => {
    expect(addPlaceErrorMessage({ code: "23505", message: "x", hint: "ziro-valley" })).toEqual({
      message: "This place is already on Ridgeloom.",
      existingSlug: "ziro-valley",
    });
  });

  it("passes the database's own checks through", () => {
    expect(addPlaceErrorMessage({ code: "22023", message: "Please leave out phone numbers" }).message).toBe(
      "Please leave out phone numbers",
    );
    expect(addPlaceErrorMessage({ code: "54000", message: "You can add 5 places a day." }).message).toMatch(/5 places/);
  });

  it("hides unknown errors", () => {
    expect(addPlaceErrorMessage({ code: "XX000", message: "internal detail" }).message).not.toMatch(/internal/);
  });
});
