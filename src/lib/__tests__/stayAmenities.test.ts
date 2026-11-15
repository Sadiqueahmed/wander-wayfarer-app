import { describe, expect, it } from "vitest";
import { amenityFeatures, unreportedAmenities } from "@/components/stays/stayDisplay";
import { hasAmenity } from "@/lib/listings/stays";
import type { Stay } from "@/types/stay";

describe("biker truth with facts nobody reported", () => {
  const unknown = { has_bike_parking: null, has_hot_water: null, has_fireplace: null };

  it("never shows an unreported fact as missing", () => {
    expect(amenityFeatures(unknown)).toEqual([]);
    expect(unreportedAmenities(unknown)).toEqual(["Bike parking", "Hot water", "Fireplace"]);
  });

  it("shows reported facts, crossed out only when the host said no", () => {
    const f = amenityFeatures({ has_bike_parking: true, has_hot_water: false, has_fireplace: null });
    expect(f.map((x) => [x.label, x.available])).toEqual([
      ["Bike parking", true],
      ["Hot water", false],
    ]);
  });

  it("doesn't match an amenity filter on an unreported fact", () => {
    expect(hasAmenity({ ...unknown, network_reliability: "unknown" } as unknown as Stay, "hotwater")).toBe(false);
  });
});
