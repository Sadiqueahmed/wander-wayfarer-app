import { describe, expect, it } from "vitest";
import { DEFAULT_TRIP_DATA } from "@/types";
import { buildExportModel } from "./model";

const input = (mileage: number) => ({
  tripData: { ...DEFAULT_TRIP_DATA, title: "", description: "", startDate: "", endDate: "", mileage },
  waypoints: [],
  routeData: {},
  dayPlans: [],
  aiItinerary: null,
  fuelCost: 0,
});

describe("export model mileage (R1.32)", () => {
  it("marks a typical mileage when the rider left it empty", () => {
    const m = buildExportModel(input(0), { title: "", desc: "" });
    expect(m.mileageTypical).toBe(true);
    expect(m.tripData.mileage).toBe(15);
  });

  it("uses the rider's own mileage as entered", () => {
    const m = buildExportModel(input(40), { title: "", desc: "" });
    expect(m.mileageTypical).toBe(false);
    expect(m.tripData.mileage).toBe(40);
  });
});
