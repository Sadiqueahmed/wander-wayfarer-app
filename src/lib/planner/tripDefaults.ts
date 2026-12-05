import { asVehicleKind, type VehicleKind } from "@/lib/route-intel/vehicle";
import type { TripData } from "@/types";

/**
 * Trip settings start empty (R1.32): 0 or '' means "the rider hasn't said".
 * Nothing is pre-filled as if the rider chose it. Where a number is needed
 * (the fuel estimate) we fall back to a typical value and say so.
 */

/** Rough km per litre on Northeast hill roads, by vehicle. */
export const TYPICAL_MILEAGE: Record<VehicleKind, number> = {
  bike: 35,
  car: 15,
  suv: 12,
  "4x4": 10,
  bus: 5,
};

/** Rough ₹ per litre of fuel, for the estimate when the rider hasn't entered one. */
export const TYPICAL_FUEL_PRICE = 100;

type Settings = Pick<TripData, "vehicleType" | "mileage" | "fuelPrice" | "travelers" | "budget">;

export const typicalMileage = (t: Pick<TripData, "vehicleType">) => TYPICAL_MILEAGE[asVehicleKind(t.vehicleType)];

export const effectiveMileage = (t: Settings) => (t.mileage > 0 ? t.mileage : typicalMileage(t));
export const effectiveFuelPrice = (t: Settings) => (t.fuelPrice > 0 ? t.fuelPrice : TYPICAL_FUEL_PRICE);
export const effectiveTravelers = (t: Settings) => (t.travelers > 0 ? t.travelers : 1);

/** True when the fuel estimate leans on a typical mileage or price. */
export const usesTypicalFuel = (t: Settings) => !(t.mileage > 0) || !(t.fuelPrice > 0);

/** Fuel for `km`, in whole rupees. 0 with no distance. */
export function fuelCost(km: number | undefined, t: Settings): number {
  if (!km || km <= 0) return 0;
  return Math.round((km / effectiveMileage(t)) * effectiveFuelPrice(t));
}

/**
 * Trip settings for the AI functions: unset values are left out (they read
 * a missing budget as "not specified"), never sent as 0.
 */
export function aiTripSettings(t: Settings) {
  return {
    budget: t.budget > 0 ? t.budget : undefined,
    travelers: effectiveTravelers(t),
    vehicle_type: t.vehicleType || undefined,
    mileage: effectiveMileage(t),
  };
}
