import { describe, expect, it } from "vitest";
import { DEFAULT_TRIP_DATA } from "@/types";
import { aiTripSettings, effectiveFuelPrice, effectiveMileage, effectiveTravelers, fuelCost, usesTypicalFuel } from "./tripDefaults";

const blank = { ...DEFAULT_TRIP_DATA };

describe("trip settings start empty (R1.32)", () => {
  it("pre-fills nothing the rider would have to choose", () => {
    expect(blank.budget).toBe(0);
    expect(blank.travelers).toBe(0);
    expect(blank.vehicleType).toBe("");
    expect(blank.mileage).toBe(0);
    expect(blank.fuelPrice).toBe(0);
  });

  it("falls back to typical values for the estimate", () => {
    expect(effectiveMileage(blank)).toBe(15); // no vehicle: treated as a car
    expect(effectiveMileage({ ...blank, vehicleType: "bike" })).toBe(35);
    expect(effectiveFuelPrice(blank)).toBe(100);
    expect(effectiveTravelers(blank)).toBe(1);
    expect(usesTypicalFuel(blank)).toBe(true);
  });

  it("uses what the rider entered", () => {
    const t = { ...blank, vehicleType: "bike", mileage: 40, fuelPrice: 105, travelers: 3 };
    expect(effectiveMileage(t)).toBe(40);
    expect(effectiveFuelPrice(t)).toBe(105);
    expect(effectiveTravelers(t)).toBe(3);
    expect(usesTypicalFuel(t)).toBe(false);
  });

  it("costs fuel only with a distance", () => {
    expect(fuelCost(undefined, blank)).toBe(0);
    expect(fuelCost(0, blank)).toBe(0);
    expect(fuelCost(350, { ...blank, vehicleType: "bike" })).toBe(1000); // 350 km / 35 km/l * ₹100
  });

  it("leaves unset values out of AI requests", () => {
    expect(aiTripSettings(blank)).toEqual({ budget: undefined, travelers: 1, vehicle_type: undefined, mileage: 15 });
    expect(aiTripSettings({ ...blank, budget: 25000, vehicleType: "suv" }).budget).toBe(25000);
  });
});
