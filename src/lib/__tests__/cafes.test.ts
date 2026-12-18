import { describe, expect, it } from "vitest";
import { bikeParkingLabel, cafeHoursLine, cafeStatusNote, confirmedLine, formatCafeTime, isStale } from "@/lib/cafes";
import { PLACE_TYPES, placeTypeLabel } from "@/lib/places";

const NOW = new Date("2026-12-11T10:00:00+05:30");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

describe("cafe place type", () => {
  it("is a place type with its own label", () => {
    expect(PLACE_TYPES.some((t) => t.value === "cafe")).toBe(true);
    expect(placeTypeLabel("cafe")).toBe("Cafe");
  });
});

describe("formatCafeTime", () => {
  it("reads Postgres times", () => {
    expect(formatCafeTime("07:00:00")).toBe("7 am");
    expect(formatCafeTime("16:30:00")).toBe("4:30 pm");
    expect(formatCafeTime("12:00")).toBe("12 pm");
    expect(formatCafeTime("00:15:00")).toBe("12:15 am");
  });
  it("gives null for nothing or nonsense", () => {
    expect(formatCafeTime(null)).toBeNull();
    expect(formatCafeTime("soon")).toBeNull();
    expect(formatCafeTime("25:00")).toBeNull();
  });
});

describe("cafeHoursLine", () => {
  it("joins hours and the closed day", () => {
    expect(cafeHoursLine({ opens_at: "07:00:00", closes_at: "18:00:00", closed_day: "mon" })).toBe("7 am – 6 pm · closed Mon");
  });
  it("works with only some of it known", () => {
    expect(cafeHoursLine({ opens_at: "07:00:00", closes_at: null, closed_day: null })).toBe("Opens 7 am");
    expect(cafeHoursLine({ opens_at: null, closes_at: null, closed_day: "sun" })).toBe("closed Sun");
  });
  it("is null when nothing is known", () => {
    expect(cafeHoursLine(null)).toBeNull();
    expect(cafeHoursLine({ opens_at: null, closes_at: null, closed_day: null })).toBeNull();
  });
});

describe("bikeParkingLabel", () => {
  it("labels known values and hides unknown", () => {
    expect(bikeParkingLabel("plenty")).toBe("Plenty of bike parking");
    expect(bikeParkingLabel("none")).toBe("No bike parking");
    expect(bikeParkingLabel(null)).toBeNull();
  });
});

describe("confirmedLine", () => {
  it("says honestly when nobody confirmed it", () => {
    expect(confirmedLine(null, NOW)).toBe("Not confirmed by a rider yet");
  });
  it("rounds to what a rider cares about", () => {
    expect(confirmedLine(daysAgo(0), NOW)).toBe("Rider confirmed · today");
    expect(confirmedLine(daysAgo(1), NOW)).toBe("Rider confirmed · yesterday");
    expect(confirmedLine(daysAgo(5), NOW)).toBe("Rider confirmed · 5 days ago");
    expect(confirmedLine(daysAgo(21), NOW)).toBe("Rider confirmed · 3 wk ago");
    expect(confirmedLine(daysAgo(100), NOW)).toBe("Rider confirmed · 3 mo ago");
    expect(confirmedLine(daysAgo(400), NOW)).toBe("Rider confirmed · over a year ago");
  });
});

describe("isStale", () => {
  it("is stale when never confirmed or not for a year", () => {
    expect(isStale(null, NOW)).toBe(true);
    expect(isStale(daysAgo(366), NOW)).toBe(true);
    expect(isStale(daysAgo(300), NOW)).toBe(false);
  });
});

describe("cafeStatusNote", () => {
  it("only speaks up when it isn't simply open", () => {
    expect(cafeStatusNote("open")).toBeNull();
    expect(cafeStatusNote("closed_for_now")).toMatch(/closed for now/);
    expect(cafeStatusNote("closed_for_good")).toMatch(/closed for good/);
  });
});
