import { useBackToHere } from "@/lib/planner/backToTrip";
import { Link } from "react-router-dom";
import { ArrowRight, Bike } from "lucide-react";
import { Sheet } from "@/components/design";
import PermitGate from "@/components/northeast/PermitGate";
import { tripDetailsFor } from "@/lib/permitFit";
import RoadConditions from "@/components/road/RoadConditions";
import SurvivalPDF from "@/components/northeast/SurvivalPDF";
import WeatherWidget from "@/components/planner/WeatherWidget";
import { TripManagementPanel, TripOverviewPanel, TripSettingsPanel } from "@/components/planner/panels";
import TripActions from "./TripActions";
import { placedStops, type Planner } from "./types";
import { routeTitle, tripTitle } from "@/lib/planner/tripTitle";
import { hasPlan } from "@/lib/planner/planDraft";

interface Props {
  tp: Planner;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Save / share / export, for layouts that don't show them in the header. */
  showActions?: boolean;
}

/**
 * Trip tools: everything that used to sit in the planner's side column —
 * saved trips, trip settings, overview, weather, permits, road conditions and the
 * offline kit — in one sheet that opens when you need it.
 */
const TripToolsSheet = ({ tp, open, onOpenChange, showActions = false }: Props) => {
  const backHere = useBackToHere();
  const stops = placedStops(tp);
  const target = stops.find((wp) => wp.type === "end") ?? stops.find((wp) => wp.type === "start");

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Trip tools" description="Settings, saved trips, permits, weather and road conditions.">
      <div className="space-y-4">
        {showActions && <TripActions tp={tp} />}

        <TripManagementPanel
          user={tp.user}
          currentTripId={tp.currentTripId}
          hasUnsavedChanges={tp.hasUnsavedChanges}
          autoSaveEnabled={tp.autoSaveEnabled}
          setAutoSaveEnabled={tp.setAutoSaveEnabled}
          showLoadDialog={tp.showLoadDialog}
          setShowLoadDialog={tp.setShowLoadDialog}
          trips={tp.trips}
          tripsLoading={tp.tripsLoading}
          onStartNew={() => {
            // Close the sheet so the empty Plan and the "kept · Open" note are seen.
            onOpenChange(false);
            void tp.startNewTrip();
          }}
          canStartNew={hasPlan(tp.waypoints)}
          onLoadTrip={tp.loadTrip}
        />

        <TripSettingsPanel
          user={tp.user}
          tripData={tp.tripData}
          setTripData={tp.setTripData}
          calculateFuelCost={tp.calculateFuelCost}
          routeDistance={tp.routeData.distance}
          saving={tp.saving}
          waypointCount={stops.length}
          routeTitle={routeTitle(tp.waypoints)}
          onSave={() => tp.saveTrip(false)}
        />

        <TripOverviewPanel
          waypoints={tp.waypoints}
          routeData={tp.routeData}
          adjustedDuration={tp.adjustedDuration}
          isHillRoute={tp.isHillRoute}
          calculateFuelCost={tp.calculateFuelCost}
        />

        {target && <WeatherWidget lat={target.lat} lng={target.lng} locationName={target.name} />}

        {tp.permitStates.length > 0 && (
          <PermitGate
            detectedStates={tp.permitStates}
            trip={tripDetailsFor({
              startDate: tp.tripData.startDate,
              endDate: tp.tripData.endDate,
              travelers: tp.tripData.travelers,
              plannedDays: tp.dayPlans.length,
              id: tp.currentTripId,
            })}
          />
        )}

        <section aria-labelledby="trip-tools-road" className="rounded-2xl border border-border bg-card p-4">
          <h2 id="trip-tools-road" className="mb-4 text-base font-semibold text-foreground">Road conditions</h2>
          <RoadConditions compact />
        </section>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Offline survival kit</p>
            <p className="text-xs text-muted-foreground">Itinerary and emergency contacts as a PDF, for when there's no signal.</p>
          </div>
          <SurvivalPDF
            tripTitle={tripTitle(tp.tripData.title, tp.waypoints)}
            waypoints={tp.waypoints}
            tripData={{
              startDate: tp.tripData.startDate,
              endDate: tp.tripData.endDate,
              travelers: tp.tripData.travelers,
              vehicleType: tp.tripData.vehicleType,
            }}
            detectedStates={tp.permitStates}
          />
        </div>

        <Link
          to="/stays?show=rentals"
            state={backHere}
          className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 hover:border-foreground/30"
        >
          <span className="flex items-center gap-3">
            <Bike className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>
              <span className="block text-sm font-semibold text-foreground">Rent a bike or car</span>
              <span className="block text-xs text-muted-foreground">Rental agencies across the eight states</span>
            </span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      </div>
    </Sheet>
  );
};

export default TripToolsSheet;
