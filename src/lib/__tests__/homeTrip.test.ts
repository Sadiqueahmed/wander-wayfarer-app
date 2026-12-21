import { describe, expect, it } from "vitest";
import { placeKeyword, routeLine, townOf, tripEyebrow, tripFacts, tripTitle } from "@/lib/homeTrip";

const NOW = new Date(2026, 11, 18, 21, 0); // 18 Dec 2026, evening

describe("tripEyebrow", () => {
  const made = { start_location: "Guwahati", end_location: "Tawang", total_distance: 510, status: "planned" };
  it("counts the days to a future start", () => {
    expect(tripEyebrow({ ...made, start_date: "2026-12-31", end_date: null }, NOW)).toBe("Next trip · in 13 days");
  });
  it("says tomorrow; a start today is on the road", () => {
    expect(tripEyebrow({ ...made, start_date: "2026-12-19", end_date: null }, NOW)).toBe("Next trip · tomorrow");
    expect(tripEyebrow({ ...made, start_date: "2026-12-18", end_date: null }, NOW)).toBe("On the road");
  });
  it("an active trip is on the road", () => {
    expect(tripEyebrow({ status: "active", start_date: "2026-12-10", end_date: null }, NOW)).toBe("On the road");
  });
  it("a draft says so", () => {
    expect(tripEyebrow({ status: "draft", start_location: "Guwahati", start_date: null, end_date: null }, NOW)).toBe("Draft trip");
    expect(tripEyebrow({ status: "draft", start_location: "Guwahati", start_date: "2026-12-31", end_date: null }, NOW)).toBe("Draft · in 13 days");
  });
  it("no start date, or one already past", () => {
    expect(tripEyebrow({ ...made, start_date: "2026-12-01", end_date: "2026-12-05" }, NOW)).toBe("Your trip");
  });
});

describe("tripTitle and tripFacts", () => {
  const trip = {
    title: "Over Sela Pass to Tawang",
    start_location: "Guwahati, Assam",
    end_location: "Tawang, Arunachal Pradesh",
    start_date: "2026-12-20",
    end_date: "2026-12-25",
    total_distance: 1010,
  };
  it("uses the rider's title, else start to end", () => {
    expect(tripTitle(trip)).toBe("Over Sela Pass to Tawang");
    expect(tripTitle({ ...trip, title: "  " })).toBe("Guwahati to Tawang");
  });
  it("lists the short route, dates without the year, and distance", () => {
    expect(tripFacts(trip)).toEqual(["Guwahati to Tawang", "20–25 Dec", "1,010 km"]);
  });
  it("drops the years across New Year too", () => {
    expect(tripFacts({ ...trip, start_date: "2026-12-31", end_date: "2027-01-05" })[1]).toBe("31 Dec – 5 Jan");
  });
  it("skips the route when the title already is the route, and missing facts", () => {
    expect(tripFacts({ ...trip, title: "", start_date: null, end_date: null, total_distance: null })).toEqual([]);
  });
});

describe("placeKeyword", () => {
  it("takes the first part of a place", () => {
    expect(placeKeyword("Tawang, Arunachal Pradesh")).toBe("Tawang");
    expect(placeKeyword("")).toBeNull();
    expect(placeKeyword(null)).toBeNull();
  });
});

describe("townOf and routeLine", () => {
  it("finds the town in a street address", () => {
    expect(townOf("Arunodoi Path Ghoramara Road 17a, Guwahati, Assam 781001, India")).toBe("Guwahati");
    expect(townOf("Dirang, West Kameng, Arunachal Pradesh")).toBe("Dirang");
    expect(townOf("Itanagar, Arunachal Pradesh")).toBe("Itanagar");
    expect(townOf("Tawang")).toBe("Tawang");
    expect(townOf("")).toBe("");
    expect(townOf(null)).toBe("");
  });
  it("joins both ends with an arrow", () => {
    expect(routeLine({ start_location: "Arunodoi Path, Guwahati, Assam", end_location: "Tawang, Arunachal Pradesh" })).toBe("Guwahati → Tawang");
    expect(routeLine({ start_location: "Shillong", end_location: null })).toBe("Shillong");
    expect(routeLine({ start_location: null, end_location: null })).toBeNull();
  });
});

describe("old auto titles", () => {
  const trip = {
    title: "Arunodoi Path Ghoramara Road 17a to Kohima",
    start_location: "Arunodoi Path Ghoramara Road 17a, Guwahati, Assam 781001, India",
    end_location: "Kohima, Nagaland",
    start_date: "2026-12-26",
    end_date: null,
    total_distance: 345,
  };
  it("shows towns instead of the street-address title Plan used to make", () => {
    expect(tripTitle(trip)).toBe("Guwahati to Kohima");
    expect(tripFacts(trip)[0]).not.toContain("to");
  });
  it("keeps a title the rider typed", () => {
    expect(tripTitle({ ...trip, title: "Hornbill ride" })).toBe("Hornbill ride");
    expect(tripFacts({ ...trip, title: "Hornbill ride" })[0]).toBe("Guwahati to Kohima");
  });
});
