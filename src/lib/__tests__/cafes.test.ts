import { describe, expect, it } from "vitest";
import {
  bikeParkingLabel,
  cafeCardLine,
  cafeHoursLine,
  cafeRowTitle,
  cafeStatusNote,
  confirmedLine,
  formatCafeTime,
  homeCafes,
  isStale,
  rideFrom,
  rideTimeLabel,
  type CafeDetails,
} from "@/lib/cafes";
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

const details = (id: string, over: Partial<CafeDetails> = {}): CafeDetails => ({
  destination_id: id,
  opens_at: "07:00:00",
  closes_at: "18:00:00",
  closed_day: null,
  bike_parking: "plenty",
  road_note: null,
  status: "open",
  last_confirmed_at: daysAgo(10),
  updated_at: daysAgo(10),
  ...over,
});
const cafe = (id: string, lngLat: [number, number] | null = [91.9, 25.5], images: string[] | null = ["/images/places/cafes/x.webp"]) => ({
  id,
  name: `Cafe ${id}`,
  images,
  lngLat,
});

describe("rideFrom", () => {
  it("measures from the nearest hub town when the rider's location isn't known", () => {
    // Sohra (Cherrapunji) is nearest to Shillong.
    const r = rideFrom({ lat: 25.27, lng: 91.73 });
    expect(r.fromName).toBe("Shillong");
    expect(r.km % 5).toBe(0);
    expect(r.km).toBeGreaterThanOrEqual(45);
    expect(r.km).toBeLessThanOrEqual(55);
    expect(r.minutes).toBeGreaterThan(80);
  });
  it("uses the rider's own location when there is one", () => {
    const r = rideFrom({ lat: 25.27, lng: 91.73 }, { lat: 25.3, lng: 91.75 });
    expect(r.fromName).toBe("you");
    expect(r.km).toBe(5);
  });
});

describe("rideTimeLabel", () => {
  it("rounds to five minutes and drops a zero", () => {
    expect(rideTimeLabel(22)).toBe("~20 min ride");
    expect(rideTimeLabel(101)).toBe("~1h 40m ride");
    expect(rideTimeLabel(119)).toBe("~2h ride");
  });
});

describe("homeCafes", () => {
  it("keeps open, recently confirmed cafes with a photo and a map pin", () => {
    const places = [cafe("a"), cafe("closed"), cafe("stale"), cafe("nophoto", [91.9, 25.5], ["/placeholder.svg"]), cafe("nopin", null), cafe("nodetails")];
    const ds = [
      details("a"),
      details("closed", { status: "closed_for_now" }),
      details("stale", { last_confirmed_at: daysAgo(400) }),
      details("nophoto"),
      details("nopin"),
    ];
    expect(homeCafes(places, ds, NOW).map((c) => c.place.id)).toEqual(["a"]);
  });
  it("puts the most recently confirmed first, or the nearest when the rider's location is known", () => {
    const places = [cafe("far", [94.1, 25.67]), cafe("near", [91.9, 25.55])];
    const ds = [details("far", { last_confirmed_at: daysAgo(1) }), details("near", { last_confirmed_at: daysAgo(30) })];
    expect(homeCafes(places, ds, NOW).map((c) => c.place.id)).toEqual(["far", "near"]);
    expect(homeCafes(places, ds, NOW, { lat: 25.57, lng: 91.89 }).map((c) => c.place.id)).toEqual(["near", "far"]);
  });
});

describe("cafeRowTitle", () => {
  it("talks about the weekend from Thursday to Sunday in India", () => {
    expect(cafeRowTitle(new Date("2026-12-10T12:00:00+05:30"))).toBe("Cafe rides this weekend"); // Thu
    expect(cafeRowTitle(new Date("2026-12-13T23:00:00+05:30"))).toBe("Cafe rides this weekend"); // Sun
    expect(cafeRowTitle(new Date("2026-12-14T09:00:00+05:30"))).toBe("Worth the ride for a coffee"); // Mon
    // 20:00 UTC Wednesday is already Thursday in India.
    expect(cafeRowTitle(new Date("2026-12-09T20:00:00Z"))).toBe("Cafe rides this weekend");
  });
});

describe("cafeCardLine", () => {
  it("says when it opens and whether bikes can park", () => {
    expect(cafeCardLine({ opens_at: "07:00:00", bike_parking: "few" })).toBe("opens 7 am · bike parking");
    expect(cafeCardLine({ opens_at: null, bike_parking: "none" })).toBe("");
  });
});
