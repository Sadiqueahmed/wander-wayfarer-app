/**
 * Rough per-day trip cost in INR: fuel at about ₹4 per km plus about ₹3,000
 * for a stay and food. Deterministic so the planner and the exported PDF agree.
 * It is an approximation; label it as one wherever it is shown.
 */
export const FUEL_COST_PER_KM = 4;
export const STAY_AND_FOOD_PER_DAY = 3000;

export function estimateDayCost(distanceKm: number): number {
  const km = Number.isFinite(distanceKm) && distanceKm > 0 ? distanceKm : 0;
  return Math.round(STAY_AND_FOOD_PER_DAY + km * FUEL_COST_PER_KM);
}
