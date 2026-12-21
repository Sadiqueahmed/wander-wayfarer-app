import { describe, expect, it } from "vitest";
import {
  addDays,
  askHostMessage,
  withAskDefaults,
  withVehicle,
  dayDates,
  detailsLine,
  nextTrip,
  nightDays,
  stayPoint,
  tripDetails,
  withNight,
} from "@/lib/listings/askHost";
import type { DayPlan } from "@/types";

const stay = { village: "Shergaon", state: "Arunachal Pradesh", listing_type: "homestay", stay_type: "homestay" };

const day = (id: string, end: { lat: number; lng: number } | null, date?: string): DayPlan => ({
  id,
  date,
  items: [
    { id: `leg-${id}`, type: "leg", title: "Ride" },
    ...(end ? [{ id: `arr-${id}`, type: "note" as const, title: "Arrive", ...end }] : []),
    { id: `lodging-${id}`, type: "lodging", title: "Find accommodation" },
  ],
  summary: { distanceKm: 100, durationMin: 240, estimatedCost: 0 },
});

// Shergaon is about 27.10, 92.26 on the Tawang road.
const trip = {
  start_date: "2027-01-02",
  end_date: "2027-01-05",
  status: "planned",
  travelers: 2,
  vehicle_type: "bike",
  trip_data: {
    waypoints: [],
    routeData: {},
    dayPlans: [day("a", { lat: 26.62, lng: 92.8 }), day("b", { lat: 27.11, lng: 92.27 }), day("c", { lat: 27.58, lng: 91.86 })],
  },
};

describe("askHostMessage", () => {
  it("says who, when and the three questions", () => {
    const msg = askHostMessage(stay, { date: "2027-01-03", nights: 1, riders: 2, vehicle: "bike", vehicles: 2 }, "TW-ABCDEFGH");
    expect(msg).toContain("Hi! Found your homestay on Ridgeloom. We're 2 riders on 2 bikes, reaching Shergaon on 3 Jan for 1 night.");
    expect(msg).toContain("Is a room free? Is the bike parking covered? What's the price with dinner?");
    expect(msg).toContain("(Ridgeloom ref TW-ABCDEFGH)");
  });
  it("leaves out what isn't filled in", () => {
    expect(askHostMessage(stay, {})).toBe("Hi! Found your homestay on Ridgeloom.\n\nIs a room free? Is the bike parking covered? What's the price with dinner?");
    expect(askHostMessage(stay, { date: "2027-01-03" })).toContain("We're reaching Shergaon on 3 Jan.");
    expect(askHostMessage(stay, { riders: 1, vehicle: "bike", vehicles: 1, nights: 2 })).toContain("I'm riding alone on my bike, staying 2 nights.");
  });
});

describe("trip nights", () => {
  it("dates days from the start date", () => {
    expect(dayDates(trip)).toEqual(["2027-01-02", "2027-01-03", "2027-01-04"]);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("finds the night the trip reaches the stay", () => {
    expect(tripDetails(trip, { lat: 27.1, lng: 92.26 })).toEqual({ date: "2027-01-03", nights: 1, riders: 2, vehicle: "bike", vehicles: 2 });
  });
  it("gives riders only when no day ends near it", () => {
    expect(tripDetails({ ...trip, vehicle_type: "car" }, { lat: 25.5, lng: 91.9 })).toEqual({ date: undefined, nights: undefined, riders: 2, vehicle: "car", vehicles: 1 });
    expect(tripDetails(null, null)).toEqual({});
  });
  it("uses the road stop when the stay has no pin", () => {
    expect(stayPoint({ latitude: null, longitude: null, village: "Shergaon" })).not.toBeNull();
    expect(stayPoint({ latitude: null, longitude: null, village: "Somewhere else" })).toBeNull();
  });
  it("picks the next trip that hasn't ended", () => {
    const old = { ...trip, start_date: "2026-11-01", end_date: "2026-11-03" };
    const later = { ...trip, start_date: "2027-03-01", end_date: "2027-03-04" };
    expect(nextTrip([later, old, trip], "2026-12-21")).toBe(trip);
    expect(nextTrip([{ ...trip, status: "completed" }], "2026-12-21")).toBeNull();
  });
  it("maps nights onto trip days", () => {
    expect(nightDays(trip, "2027-01-03", 2)).toEqual([1, 2]);
    expect(nightDays(trip, "2027-01-04", 3)).toEqual([2]);
    expect(nightDays(trip, "2027-02-01", 1)).toBeNull();
  });
  it("puts the stay in place of the day's lodging line", () => {
    const s = { id: "s1", name: "Lama's Homestay - Shergaon", village: "Shergaon", state: "AP", latitude: null, longitude: null, price_min: 1500, price_max: null };
    const next = withNight(trip.trip_data.dayPlans, [1], s);
    const lodging = next[1]!.items.filter((i) => i.type === "lodging");
    expect(lodging).toHaveLength(1);
    expect(lodging[0]!.title).toBe("Night at Lama's Homestay");
    expect(next[0]).toBe(trip.trip_data.dayPlans[0]);
  });
});

describe("detailsLine", () => {
  it("joins what's known", () => {
    expect(detailsLine({ date: "2027-01-03", nights: 1, riders: 2, vehicle: "bike", vehicles: 2 })).toBe("3 Jan · 1 night · 2 riders · 2 bikes");
    expect(detailsLine({})).toBeNull();
  });
});

describe("withAskDefaults", () => {
  it("no trip: one night, one rider, one bike", () => {
    expect(withAskDefaults({})).toEqual({ nights: 1, riders: 1, vehicle: "bike", vehicles: 1 });
  });
  it("keeps the trip's numbers and its date", () => {
    expect(withAskDefaults({ date: "2027-01-10", nights: 1, riders: 3, vehicle: "bike", vehicles: 3 })).toEqual({ date: "2027-01-10", nights: 1, riders: 3, vehicle: "bike", vehicles: 3 });
  });
  it("a trip by car keeps its car", () => {
    expect(withAskDefaults({ riders: 4, vehicle: "car", vehicles: 1 })).toEqual({ nights: 1, riders: 4, vehicle: "car", vehicles: 1 });
  });
});

describe("cars too", () => {
  const stay = { village: "Shergaon", state: "Arunachal Pradesh", listing_type: "homestay", stay_type: null } as const;
  it("writes a car trip as people in a car and asks about car parking", () => {
    const msg = askHostMessage(stay, { riders: 4, vehicle: "car", vehicles: 1, nights: 1 });
    expect(msg).toContain("We're 4 people in 1 car, staying 1 night.");
    expect(msg).toContain("Is there parking for the car?");
    expect(msg).not.toContain("bike");
  });
  it("alone by car; two cars ask about the cars", () => {
    expect(askHostMessage(stay, { riders: 1, vehicle: "car", vehicles: 1 })).toContain("I'm travelling alone by car.");
    expect(askHostMessage(stay, { riders: 6, vehicle: "car", vehicles: 2 })).toContain("Is there parking for the cars?");
  });
  it("switching sets one bike each, or one car", () => {
    expect(withVehicle({ riders: 3, vehicle: "bike", vehicles: 3 }, "car")).toMatchObject({ vehicle: "car", vehicles: 1 });
    expect(withVehicle({ riders: 3, vehicle: "car", vehicles: 1 }, "bike")).toMatchObject({ vehicle: "bike", vehicles: 3 });
  });
  it("the dock line says people and cars", () => {
    expect(detailsLine({ nights: 1, riders: 4, vehicle: "car", vehicles: 1 })).toBe("1 night · 4 people · 1 car");
  });
  it("a trip with no vehicle type says nothing about vehicles", () => {
    expect(tripDetails({ start_date: null, travelers: 2, vehicle_type: null, trip_data: null } as never, null)).toMatchObject({ vehicle: undefined, vehicles: undefined });
  });
});
