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

describe("export budget rows (RR3b)", () => {
  const carTolls = {
    cls: "car" as const,
    count: 2,
    total: 300,
    plazas: [
      { name: "Raha", fee: 150, known: true },
      { name: "Toll plaza 2", fee: 150, known: false },
    ],
  };

  it("puts tolls beside fuel and adds them to the total", () => {
    const m = buildExportModel({ ...input(15), fuelCost: 2000, tolls: carTolls }, { title: "", desc: "" });
    expect(m.budgetRows.map((r) => r.label)).toEqual(["Fuel (estimated)", "Tolls (estimated, 2 plazas, FASTag)"]);
    expect(m.budgetRows[1].note).toBe("Raha ₹150, Toll plaza 2 ≈ ₹150");
    expect(m.budgetTotal).toBe(2300);
  });

  it("says Free on a bike and still lists the plazas", () => {
    const bike = { ...carTolls, cls: "free" as const, total: 0, plazas: carTolls.plazas.map((p) => ({ ...p, fee: 0 })) };
    const m = buildExportModel({ ...input(40), fuelCost: 800, tolls: bike }, { title: "", desc: "" });
    const row = m.budgetRows[1];
    expect(row.shown).toBe("Free");
    expect(row.note).toBe("Raha, Toll plaza 2");
    expect(m.budgetTotal).toBe(800);
  });

  it("reads the AI breakdown's categories and skips its fuel and tolls guesses", () => {
    const aiBudget = {
      total_estimated_cost: 99999,
      categories: { accommodation: { total: 6000 }, food: { total: 3000 }, fuel: { total: 5000 }, tolls: { total: 900 }, activities: { total: 0 } },
    };
    const m = buildExportModel({ ...input(15), fuelCost: 2000, aiBudget, tolls: carTolls }, { title: "", desc: "" });
    expect(m.budgetRows.map((r) => [r.label, r.amount])).toEqual([
      ["Stays", 6000],
      ["Food", 3000],
      ["Fuel (estimated)", 2000],
      ["Tolls (estimated, 2 plazas, FASTag)", 300],
    ]);
    expect(m.budgetTotal).toBe(11300);
  });

  it("has no rows (so no budget section) with no costs at all", () => {
    expect(buildExportModel(input(15), { title: "", desc: "" }).budgetRows).toEqual([]);
  });
});
