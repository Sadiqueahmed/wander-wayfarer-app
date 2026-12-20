import { Fuel, Landmark } from "lucide-react";
import { BudgetTabPanel } from "@/components/planner/panels";
import type { Planner } from "./types";
import { effectiveFuelPrice, effectiveMileage } from "@/lib/planner/tripDefaults";
import { useTollEstimate } from "@/hooks/useTollEstimate";
import { tollSummary } from "@/lib/route-intel/tolls";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Budget tab: fuel and tolls from the route (RR3b), then the AI breakdown. */
const BudgetTab = ({ tp, onOpenTools }: { tp: Planner; onOpenTools: () => void }) => {
  const km = tp.routeData.distance;
  const fuel = km ? tp.calculateFuelCost() : 0;
  const { mileage, fuelPrice, fuelType, budget } = tp.tripData;
  // Empty fields use typical values; say so (R1.32).
  const typical = (n: number) => (n > 0 ? "" : " (typical)");
  const tolls = useTollEstimate(km ? tp.routeData.tolls : undefined, tp.tripData.vehicleType);
  const road = fuel + (tolls?.total ?? 0);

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
              {budget > 0 && fuel > 0 && !tolls?.total && ` That's ${Math.round((fuel / budget) * 100)}% of your ${inr(budget)} budget.`}
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Set a start and destination on the Route tab to estimate fuel.</p>
        )}
        <button type="button" onClick={onOpenTools} className="mt-2 inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline desk:mt-3 desk:min-h-0">
          Change vehicle, mileage or budget
        </button>
      </section>

      {km && tolls ? (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="tolls-title" data-testid="tolls-section">
          <h2 id="tolls-title" className="flex items-center gap-2 font-display text-xl text-foreground">
            <Landmark className="h-5 w-5 text-primary" aria-hidden="true" />
            Tolls
          </h2>
          {tolls.count === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No toll plazas on this route.</p>
          ) : (
            <>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">
                {tolls.cls === "free" ? inr(0) : `≈ ${inr(tolls.total)}`}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {tolls.cls === "free" ? tollSummary(tolls) : `${tolls.count} ${tolls.count === 1 ? "plaza" : "plazas"} · FASTag`}
              </p>
              <ul className="mt-3 divide-y divide-border/60 text-sm">
                {tolls.plazas.map((p, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-1.5">
                    <span className="min-w-0 text-foreground">{p.name}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {tolls.cls === "free" ? "Free" : `${p.known ? "" : "≈ "}${inr(p.fee)}`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                {tolls.cls === "free"
                  ? "Two-wheelers don't pay at NHAI plazas on national highways."
                  : `A single-trip fee each time you pass a plaza, by ${tp.tripData.vehicleType ? "your vehicle" : "car (set your vehicle to change it)"}. Estimate from NHAI's published fees, adjusted for yearly revisions; "≈" means a typical fee.`}
              </p>
            </>
          )}
          {tolls.total > 0 && (
            <p className="mt-3 border-t border-border/60 pt-3 text-sm font-medium text-foreground">
              Fuel + tolls: {inr(road)}
              {budget > 0 && <span className="font-normal text-muted-foreground"> · {Math.round((road / budget) * 100)}% of your {inr(budget)} budget</span>}
            </p>
          )}
        </section>
      ) : null}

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
