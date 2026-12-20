import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import ExportDialog from "@/components/planner/ExportDialog";
import ShareDialog from "./ShareDialog";
import { placedStops, type Planner } from "./types";

/** Save, share and export the trip. */
const TripActions = ({ tp }: { tp: Planner }) => {
  const routeReady = placedStops(tp).length >= 2;
  return (
    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
      <Button variant="outline" size="sm" onClick={() => tp.saveTrip(false)} disabled={tp.saving || !routeReady}>
        {tp.saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
        {tp.saving ? "Saving…" : !tp.user ? "Sign in to save" : tp.currentTripId ? "Update" : "Save"}
      </Button>
      <ShareDialog tp={tp} />
      <ExportDialog
        tripData={tp.tripData}
        waypoints={tp.waypoints}
        routeData={tp.routeData}
        dayPlans={tp.dayPlans}
        aiItinerary={tp.aiItinerary}
        aiBudget={tp.aiBudget}
        fuelCost={tp.calculateFuelCost()}
        disabled={!routeReady}
      />
    </div>
  );
};

export default TripActions;
