import { Fuel } from "lucide-react";
import { BudgetTabPanel } from "@/components/planner/panels";
import type { Planner } from "./types";
import { effectiveFuelPrice, effectiveMileage } from "@/lib/planner/tripDefaults";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Budget tab: the fuel estimate from the route, then the AI breakdown. */
const BudgetTab = ({ tp, onOpenTools }: { tp: Planner; onOpenTools: () => void }) => {
  const km = tp.routeData.distance;
  const fuel = km ? tp.calculateFuelCost() : 0;
  const { mileage, fuelPrice, fuelType, budget } = tp.tripData;
  // Empty fields use typical values; say so (R1.32).
  const typical = (n: number) => (n > 0 ? "" : " (typical)");

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="fuel-title">
        <h2 id="fuel-title" className="flex items-center gap-2 font-display text-xl text-foreground">
          <Fuel className="h-5 w-5 text-primary" aria-hidden="true" />
          Fuel
        </h2>
        {km ? (
          <>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">{inr(fuel)}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {Math.round(km).toLocaleString("en-IN")} km at {effectiveMileage(tp.tripData)} km/l{typical(mileage)}, {fuelType} at ₹{effectiveFuelPrice(tp.tripData)}/l{typical(fuelPrice)}.
              {budget > 0 && fuel > 0 && ` That's ${Math.round((fuel / budget) * 100)}% of your ${inr(budget)} budget.`}
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Set a start and destination on the Route tab to estimate fuel.</p>
        )}
        <button type="button" onClick={onOpenTools} className="mt-2 inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline desk:mt-3 desk:min-h-0">
          Change vehicle, mileage or budget
        </button>
      </section>

      <BudgetTabPanel
        generatingBudget={tp.generatingBudget}
        aiBudget={tp.aiBudget}
        waypointCount={tp.waypoints.length}
        onGenerate={tp.generateBudgetBreakdown}
      />
    </div>
  );
};

export default BudgetTab;
