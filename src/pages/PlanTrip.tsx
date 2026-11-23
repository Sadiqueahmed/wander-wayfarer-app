/**
 * /plan — the trip planner (P4.1).
 *
 * Three tabs: Route · Days · Budget. Everything else lives in two sheets:
 * "Trip tools" (saved trips, settings, overview, weather, permits, road
 * watch, offline kit) and "Co-pilot" (one conversation: questions, drafted days, stop ideas, stop order).
 * Desktop: tabs beside a sticky map. Tablet: the map is a fourth tab.
 * Phone: full-screen map under a draggable sheet.
 */
import { useEffect, useRef, useState } from "react";
import { hoursMinutes } from "@/lib/planner/ridingTime";
import { Clock, Compass, Fuel, Loader2, Navigation, Route, Save, SlidersHorizontal, Sparkles } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import IncidentReporter from "@/components/northeast/IncidentReporter";
import PlannerBottomSheet from "@/components/planner/PlannerBottomSheet";
import { MapTabPanel } from "@/components/planner/panels";
import CoPilotSheet from "@/components/planner/layout/CoPilotSheet";
import PlannerTabs from "@/components/planner/layout/PlannerTabs";
import TripActions from "@/components/planner/layout/TripActions";
import TripToolsSheet from "@/components/planner/layout/TripToolsSheet";
import { placedStops, type PlannerTab } from "@/components/planner/layout/types";
import { Button } from "@/components/ui/button";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { useTripPlanner } from "@/hooks/useTripPlanner";
import { splitDayPlan } from "@/lib/planner/splitDay";
import { aiItineraryToDays } from "@/lib/aiItineraryToDays";
import { templateToDays, withRiderStart, type TripTemplate } from "@/data/tripTemplates";
import { locate } from "@/lib/planner/locate";
import { estimateDayCost } from "@/lib/planner/estimateDayCost";
import { stopNames } from "@/lib/share/tripShare";
import type { AIItinerary } from "@/types";
import type { DayPlan } from "@/types";
import { toast } from "sonner";
import { tripTitle } from '@/lib/planner/tripTitle';

const SEO_PROPS = {
  title: "Plan Your Northeast India Trip — Routes, Permits & Survival",
  description:
    "Trip planner for Northeast India road trips: routes, night halts, permits, weather, fuel and AI day-by-day itineraries.",
};


const PlanTrip = () => {
  const tp = useTripPlanner();
  const bp = useBreakpoint();
  const [tab, setTab] = useState<PlannerTab>("route");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  // Plan pushed into Days (a trip template, AI itinerary import or a co-pilot day split).
  const [importedDays, setImportedDays] = useState<DayPlan[] | null>(null);

  // Opened from a trip template: once its stops are in the route, put its days in Days.
  const templateApplied = useRef(false);
  const { template, shared, waypoints, setWaypoints, setTripData } = tp;

  // Start the template from where the rider is; the template's start becomes the next stop.
  const startFromHere = async (t: TripTemplate) => {
    const here = await locate();
    if (!here) {
      toast("Couldn't get your location", { description: "Allow location access, or type your starting point in Route." });
      return;
    }
    const next = withRiderStart(t, here);
    if (!next) {
      toast(`You're already near ${t.from}`, { description: "The trip starts right where you are." });
      return;
    }
    setWaypoints(next.waypoints);
    setTripData((prev) => ({ ...prev, startLocation: here.name }));
    setImportedDays(next.days);
    toast.success(`Starting from ${here.name}`, { description: `Day 1 is the ride to ${t.from}; the template days follow.` });
  };

  useEffect(() => {
    if (!template || templateApplied.current) return;
    if (waypoints.length !== template.stops.length || waypoints[1]?.name !== template.stops[1].name) return;
    templateApplied.current = true;
    setImportedDays(templateToDays(template));
    toast.success(`Loaded "${template.title}"`, {
      description: `Starts in ${template.from}: ${template.stops.length} stops and ${template.days.length} days. Change anything, then save it as your trip.`,
      action: { label: "Start from my location", onClick: () => void startFromHere(template) },
      duration: 12_000,
    });
    // startFromHere only uses setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, waypoints]);

  // A saved trip was opened: show its own days. Without this, Days rebuilt a
  // plan from the distance and autosave wrote it over the rider's days.
  const daysLoadedFor = useRef<string | null>(null);
  const { currentTripId, trips } = tp;
  useEffect(() => {
    if (!currentTripId || daysLoadedFor.current === currentTripId) return;
    daysLoadedFor.current = currentTripId;
    const saved = trips.find((t) => t.id === currentTripId)?.trip_data?.dayPlans;
    if (saved?.length) setImportedDays(saved);
  }, [currentTripId, trips]);

  // Opened to copy a shared trip (P4.5): once its stops are in, put its days in Days.
  const sharedApplied = useRef(false);
  useEffect(() => {
    if (!shared || sharedApplied.current) return;
    if (waypoints.length !== shared.stops.length || waypoints[0]?.name !== shared.stops[0].name) return;
    sharedApplied.current = true;
    // The share leaves out the rider's costs; estimate them the usual way.
    if (shared.days.length)
      setImportedDays(shared.days.map((d) => ({ ...d, summary: { ...d.summary, estimatedCost: estimateDayCost(d.summary.distanceKm) } })) as DayPlan[]);
    const n = stopNames(shared.stops).length;
    toast.success(`Copied "${shared.title}"`, {
      description: `${n} ${n === 1 ? "stop" : "stops"}${shared.days.length ? ` and ${shared.days.length} days` : ""}. Change anything, then save it as your own trip.`,
      duration: 10_000,
    });
  }, [shared, waypoints]);

  // The Map tab only exists on tablet; elsewhere the map is always on screen.
  useEffect(() => {
    if (bp !== "tablet" && tab === "map") setTab("route");
  }, [bp, tab]);

  const importAIDays = (itinerary: AIItinerary) => {
    const days = aiItineraryToDays(itinerary.days);
    if (!days.length) return;
    setImportedDays(days);
    setTab("days");
    setCopilotOpen(false);
    toast.success(`Put ${days.length} days in Days`);
  };

  const splitDay = (dayNumber: number) => {
    const next = splitDayPlan(tp.dayPlans, dayNumber);
    if (!next) {
      toast.error(`Couldn't split day ${dayNumber}`, {
        description: tp.dayPlans.length ? "That day has fewer than two items to divide." : "Open Days first so there's a plan to split.",
      });
      return;
    }
    setImportedDays(next);
    setTab("days");
    setCopilotOpen(false);
    toast.success(`Split day ${dayNumber} into two`, { description: `Your plan is now ${next.length} days.` });
  };

  const stops = placedStops(tp);
  const startName = tp.waypoints.find((wp) => wp.type === "start")?.name;
  const fuelCost = tp.routeData.distance ? tp.calculateFuelCost() : 0;
  const routeSummary = tp.routeData.distance
    ? `${tp.routeData.distance.toFixed(0)} km · ${tp.adjustedDuration ? hoursMinutes(tp.adjustedDuration) : "—"} · ${stops.length} stops`
    : "Add a start and destination to plan your route";

  const renderMap = (variant: "card" | "fill") => (
    <MapTabPanel
      waypoints={tp.waypoints}
      routeData={tp.routeData}
      currentTripId={tp.currentTripId}
      bikerMapMode={tp.bikerMapMode}
      setBikerMapMode={tp.setBikerMapMode}
      isPickerMode={tp.isPickerMode}
      pickingFor={tp.pickingFor}
      showPOIs={tp.showPOIs}
      setShowPOIs={tp.setShowPOIs}
      poiFilters={tp.poiFilters}
      setPoiFilters={tp.setPoiFilters}
      onEnablePickerMode={tp.enablePickerMode}
      onCancelPicker={tp.cancelPicker}
      onWaypointDrag={tp.handleWaypointDrag}
      onLocationSelect={tp.handleMapLocationSelect}
      routeOptions={tp.routeOptions}
      selectedRouteIndex={tp.selectedRouteIndex}
      onSelectRoute={tp.setSelectedRouteIndex}
      onAddStay={tp.addStayAsNightHalt}
      variant={variant}
    />
  );

  const tabs = (withMap: boolean) => (
    <PlannerTabs
      tp={tp}
      tab={tab}
      onTabChange={setTab}
      importedDays={importedDays}
      onOpenTools={() => setToolsOpen(true)}
      map={withMap ? renderMap("card") : undefined}
    />
  );

  const sheets = (
    <>
      <TripToolsSheet tp={tp} open={toolsOpen} onOpenChange={setToolsOpen} showActions={bp === "mobile"} />
      <CoPilotSheet tp={tp} open={copilotOpen} onOpenChange={setCopilotOpen} onImportDays={importAIDays} onSplitDay={splitDay} />
    </>
  );

  const sheetButtons = (
    <>
      <Button variant="outline" size="sm" onClick={() => setCopilotOpen(true)}>
        <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
        Co-pilot
      </Button>
      <Button variant="outline" size="sm" onClick={() => setToolsOpen(true)}>
        <SlidersHorizontal className="mr-2 h-4 w-4" aria-hidden="true" />
        Trip tools
      </Button>
    </>
  );

  /* ═══ PHONE (< 768px): full-screen map + draggable bottom sheet ═══ */
  if (bp === "mobile") {
    const iconButton = "h-10 w-10 rounded-xl p-0";
    return (
      <div className="h-[100dvh] overflow-hidden bg-background">
        <SEO {...SEO_PROPS} />
        <Header />
        <div className="fixed inset-x-0 bottom-0 top-16 px-2 pb-[15vh] pt-2">{renderMap("fill")}</div>

        <PlannerBottomSheet
          header={
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-bold tracking-tight">{tripTitle(tp.tripData.title, tp.waypoints) || "Untitled trip"}</h1>
                <p className="truncate font-mono text-xs tabular-nums text-muted-foreground">{routeSummary}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {/* Road incident reporting lives in the sheet header: always reachable, never covering the map. */}
                <IncidentReporter currentLocation={startName} buttonClassName="h-10 w-10 [&_svg]:h-5 [&_svg]:w-5" />
                <Button size="sm" variant="outline" className={iconButton} onClick={() => setCopilotOpen(true)} aria-label="Co-pilot">
                  <Sparkles className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" className={iconButton} onClick={() => setToolsOpen(true)} aria-label="Trip tools">
                  <SlidersHorizontal className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => tp.saveTrip(false)}
                  disabled={tp.saving || stops.length < 2}
                  className={iconButton}
                  aria-label={!tp.user ? "Sign in to save" : tp.currentTripId ? "Update trip" : "Save trip"}
                >
                  {tp.saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          }
        >
          <div className="pb-6 pt-1">{tabs(false)}</div>
        </PlannerBottomSheet>
        {sheets}
      </div>
    );
  }

  const hero = (
    <section className="planner-hero pt-16 lg:pt-[4.5rem]">
      <div className="planner-hero-grain" />
      <div className="container relative z-10 mx-auto px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mb-5 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">Trip planner</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
              {tripTitle(tp.tripData.title, tp.waypoints) || "Untitled trip"}
            </h1>
            {tp.tripData.description && <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{tp.tripData.description}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {sheetButtons}
            <TripActions tp={tp} />
          </div>
        </div>

        {tp.waypoints.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { icon: Navigation, value: String(stops.length), label: "Stops" },
              { icon: Route, value: tp.routeData.distance ? tp.routeData.distance.toFixed(0) : "—", label: "km total" },
              { icon: Clock, value: tp.adjustedDuration ? `${Math.round(tp.adjustedDuration / 60)}h` : "—", label: tp.isHillRoute ? "hours (hill buffer)" : "hours" },
              {
                icon: Fuel,
                value: fuelCost ? (fuelCost >= 1000 ? `₹${(fuelCost / 1000).toFixed(1)}k` : `₹${fuelCost}`) : "—",
                label: "fuel est.",
              },
            ].map((s) => (
              <div key={s.label} className="planner-stat-orb">
                <div className="planner-stat-icon-ring bg-primary">
                  <s.icon className="h-4 w-4 text-primary-foreground" aria-hidden="true" />
                </div>
                <div className="min-w-0 text-center">
                  <p className="text-xl font-bold leading-none tracking-tight text-foreground tabular-nums sm:text-2xl">{s.value}</p>
                  <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );

  /* ═══ DESKTOP (≥ 1024px): tabs 40% | sticky map 60% ═══ */
  if (bp === "desktop") {
    return (
      <div className="min-h-screen bg-background">
        <SEO {...SEO_PROPS} />
        <Header />
        {hero}
        <div className="mx-auto max-w-[1600px] px-6 py-6 lg:px-8">
          <div className="grid gap-6" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(0, 3fr)" }}>
            <div className="min-w-0">{tabs(false)}</div>
            <div className="min-w-0">
              <div className="sticky top-20 h-[calc(100vh-6rem)]">{renderMap("fill")}</div>
            </div>
          </div>
        </div>
        <IncidentReporter currentLocation={startName} />
        {sheets}
        <Footer />
      </div>
    );
  }

  /* ═══ TABLET (768–1023px): one column, the map as a tab ═══ */
  return (
    <div className="min-h-screen bg-background">
      <SEO {...SEO_PROPS} />
      <Header />
      {hero}
      <div className="container mx-auto px-4 py-6 sm:px-6">{tabs(true)}</div>
      <IncidentReporter currentLocation={startName} />
      {sheets}
      <Footer />
    </div>
  );
};

export default PlanTrip;
