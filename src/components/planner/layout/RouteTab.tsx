import RoutePlanner from "@/components/planner/RoutePlanner";
import { timeFactor } from '@/lib/planner/ridingTime';
import RouteEventBanner from "@/components/planner/RouteEventBanner";
import RouteCafeHint from "@/components/planner/RouteCafeHint";
import RouteOptions from "@/components/planner/RouteOptions";
import NightHaltDrawer from "@/components/planner/NightHaltDrawer";
import RouteIntelPanel from "@/components/planner/RouteIntelPanel";
import HelicopterCard from "@/components/guides/HelicopterCard";
import { tripReachesTawang } from "@/data/airServices";
import { placedStops, type Planner } from "./types";

/** Route tab: stops, route choices, night halts and what the road holds. */
const RouteTab = ({ tp, addStopSignal }: { tp: Planner; addStopSignal?: number }) => (
  <div className="space-y-4">
    {/* Phones: flat, so the route fields and picks use the sheet's full width (one box level, R1.31b). */}
    <section className="sm:rounded-2xl sm:border sm:border-border sm:bg-card sm:p-5">
      <h2 className="font-display text-xl text-foreground">Your route</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">Set where you start and where you're going, then add stops on the way.</p>
      <RoutePlanner onRouteChange={tp.handleRouteChange} initialWaypoints={tp.waypoints} initialRoute={tp.routeData} selectedRouteIndex={tp.selectedRouteIndex} addStopSignal={addStopSignal} />
    </section>
    <div className="empty:hidden">
      <RouteEventBanner routeData={tp.routeData} tripData={tp.tripData} durationMin={tp.adjustedDuration} onAddStop={tp.addNightHalt} />
    </div>
    <RouteCafeHint line={tp.routeData.coordinates} stops={placedStops(tp)} tripId={tp.currentTripId} onAdd={tp.addCafeStop} />
    {tripReachesTawang(tp.waypoints) && (
      <HelicopterCard
        title="Short on time, or Sela closed?"
        intro="There's a helicopter to Tawang. Families and anyone flying out after riding in use it too."
      />
    )}
    {tp.routeOptions.length > 1 && (
      <RouteOptions
        options={tp.routeOptions}
        selectedIndex={tp.selectedRouteIndex}
        onSelect={tp.setSelectedRouteIndex}
        durationFactor={timeFactor(tp.isHillRoute)}
        startDate={tp.tripData.startDate}
      />
    )}
    <NightHaltDrawer waypoints={tp.waypoints} routeData={tp.routeData} onAdd={tp.addStayAsNightHalt} />
    <RouteIntelPanel
      waypoints={tp.waypoints}
      routeData={tp.routeData}
      durationMin={tp.adjustedDuration}
      tripData={tp.tripData}
      setTripData={tp.setTripData}
      onAddHalt={tp.addNightHalt}
      permitStates={tp.permitStates}
      overnightIds={tp.overnightIds}
      onToggleOvernight={tp.toggleOvernight}
      tripId={tp.currentTripId}
    />
  </div>
);

export default RouteTab;
