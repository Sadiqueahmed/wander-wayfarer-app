import { Loader2, Save, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import ExportDialog from "@/components/planner/ExportDialog";
import { placedStops, type Planner } from "./types";

/** Save, share and export the trip. */
const TripActions = ({ tp }: { tp: Planner }) => {
  const routeReady = placedStops(tp).length >= 2;
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={() => tp.saveTrip(false)} disabled={tp.saving || !routeReady}>
        {tp.saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
        {tp.saving ? "Saving…" : !tp.user ? "Sign in to save" : tp.currentTripId ? "Update" : "Save"}
      </Button>
      <Button variant="outline" size="sm" onClick={tp.shareTrip} disabled={!tp.currentTripId} title={tp.currentTripId ? undefined : "Save the trip first"}>
        <Share className="mr-2 h-4 w-4" />
        Share
      </Button>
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
