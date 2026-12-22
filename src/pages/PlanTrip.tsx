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
import { useTollEstimate } from "@/hooks/useTollEstimate";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import { isNative } from "@/lib/native/platform";
import { useAppChrome } from "@/lib/native/appChrome";
import { historyIndex, parentOf } from "@/lib/native/backButton";
import { planMeta, planTiles } from "@/lib/planner/planSheet";
import { cn } from "@/lib/utils";
import { hoursMinutes } from "@/lib/planner/ridingTime";
import { Clock, Compass, FilePlus2, Fuel, Loader2, Navigation, Route, Save, SlidersHorizontal } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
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
import { hasPlan } from '@/lib/planner/planDraft';

const SEO_PROPS = {
  title: "Plan Your Northeast India Trip — Routes, Permits & Survival",
  description:
    "Trip planner for Northeast India road trips: routes, night halts, permits, weather, fuel and AI day-by-day itineraries.",
};


/** The app's Plan (P11.8 B5a, 10-plan): the map edge to edge, its own floating buttons, a Save bar instead of the tabs. */
const APP_PLAN_CHROME = { hideBar: true, hideTabs: true };
/** Height of the app's bottom Save bar, which the sheet sits on. */
const APP_BAR_H = 84;

const PlanTrip = () => {
  const tp = useTripPlanner();
  const bp = useBreakpoint();
  const navigate = useNavigate();
  const app = isNative();
  useAppChrome(app ? APP_PLAN_CHROME : null);
  const [expandSignal, setExpandSignal] = useState(0);
  const [addStopSignal, setAddStopSignal] = useState(0);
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

  // Plan never forgets: the days of a plan restored from the phone go back in Days
  // (after the saved trip's days above, so the newer copy wins).
  const { restoredDays } = tp;
  useEffect(() => {
    if (restoredDays?.length) setImportedDays(restoredDays);
  }, [restoredDays]);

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
  const fuelCost = tp.routeData.distance ? tp.calculateFuelCost() : 0;
  // RR3b: the stat shows the road cost, fuel + tolls.
  const tolls = useTollEstimate(tp.routeData.distance ? tp.routeData.tolls : undefined, tp.tripData.vehicleType);
  const roadCost = fuelCost + (tolls?.total ?? 0);
  const routeSummary = tp.routeData.distance
    ? `${tp.routeData.distance.toFixed(0)} km · ${tp.adjustedDuration ? hoursMinutes(tp.adjustedDuration) : "—"} · ${stops.length} stops`
    : "Add a start and a destination";

  const renderMap = (variant: "card" | "fill", bare = false) => (
    <MapTabPanel
      waypoints={tp.waypoints}
      routeData={tp.routeData}
      currentTripId={tp.currentTripId}
      bikerMapMode={tp.bikerMapMode}
      setBikerMapMode={tp.setBikerMapMode}
      isPickerMode={tp.isPickerMode}
      pickingFor={tp.pickingFor}
      onEnablePickerMode={tp.enablePickerMode}
      onCancelPicker={tp.cancelPicker}
      onWaypointDrag={tp.handleWaypointDrag}
      onLocationSelect={tp.handleMapLocationSelect}
      routeOptions={tp.routeOptions}
      selectedRouteIndex={tp.selectedRouteIndex}
      onSelectRoute={tp.setSelectedRouteIndex}
      onAddStay={tp.addStayAsNightHalt}
      onAddStop={tp.addRouteStop}
      variant={variant}
      bare={bare}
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
      addStopSignal={addStopSignal}
    />
  );

  const sheets = (
    <>
      <TripToolsSheet tp={tp} open={toolsOpen} onOpenChange={setToolsOpen} showActions={bp === "mobile"} />
      <CoPilotSheet tp={tp} open={copilotOpen} onOpenChange={setCopilotOpen} onImportDays={importAIDays} onSplitDay={splitDay} />
    </>
  );

  /** "New trip": shown once Plan has something in it. The trip is kept in Me → Trips. */
  const canStartNew = hasPlan(tp.waypoints);
  const newTrip = () => void tp.startNewTrip();

  const sheetButtons = (
    <>
      {canStartNew && (
        <Button variant="outline" size="sm" onClick={newTrip} aria-label="New trip" title="New trip" data-testid="plan-new-trip">
          <FilePlus2 className="h-4 w-4 xl:mr-2" aria-hidden="true" />
          <span className="hidden xl:inline">New trip</span>
        </Button>
      )}
      {/* Icons only below xl, so a long trip name never pushes the actions onto two rows. */}
      <Button variant="outline" size="sm" onClick={() => setCopilotOpen(true)} aria-label="Co-pilot" title="Co-pilot">
        <Navigation className="h-4 w-4 xl:mr-2" aria-hidden="true" />
        <span className="hidden xl:inline">Co-pilot</span>
      </Button>
      <Button variant="outline" size="sm" onClick={() => setToolsOpen(true)} aria-label="Trip tools" title="Trip tools">
        <SlidersHorizontal className="h-4 w-4 xl:mr-2" aria-hidden="true" />
        <span className="hidden xl:inline">Trip tools</span>
      </Button>
    </>
  );

  /* ═══ THE APP (P11.8 B5a, 10-plan): map edge to edge, the trip in the sheet, a Save bar ═══ */
  if (app && bp === "mobile") {
    const title = tripTitle(tp.tripData.title, tp.waypoints) || "New trip";
    const onTheWay = Math.max(0, stops.length - 2);
    // Without dates: riding time and stops (the km is in its tile), never the km twice.
    const meta =
      planMeta(tp.tripData) ??
      (tp.routeData.distance
        ? [tp.adjustedDuration ? `${hoursMinutes(tp.adjustedDuration)} riding` : null, onTheWay ? `${onTheWay} ${onTheWay === 1 ? "stop" : "stops"} on the way` : null]
            .filter(Boolean)
            .join(" · ") || "Add dates in Trip tools"
        : "Add a start and a destination");
    const tiles = planTiles({ distanceKm: tp.routeData.distance, days: tp.dayPlans.length, permits: tp.permitStates.length });
    const routeReady = stops.length >= 2;
    const floatBtn = "pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md active:bg-black/60";
    const goBack = () => (historyIndex() > 0 ? navigate(-1) : navigate(parentOf("/plan"), { replace: true }));
    const addStop = () => {
      setTab("route");
      setExpandSignal((n) => n + 1);
      setAddStopSignal((n) => n + 1);
    };
    return (
      <div className="h-[100dvh] overflow-hidden bg-background" data-testid="app-plan">
        <SEO {...SEO_PROPS} />
        <Header />
        <div className="fixed inset-x-0 top-0 pb-[15vh]" style={{ bottom: APP_BAR_H }}>
          {renderMap("fill", true)}
        </div>

        <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between p-3">
          <button type="button" onClick={goBack} className={floatBtn} aria-label="Back">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="flex gap-2">
            {canStartNew && (
              <button
                type="button"
                onClick={newTrip}
                className="pointer-events-auto flex h-11 items-center gap-1.5 rounded-full bg-black/45 pl-3.5 pr-4 text-[0.9375rem] font-semibold text-white backdrop-blur-md active:bg-black/60"
                data-testid="plan-new-trip"
              >
                <FilePlus2 className="h-[18px] w-[18px]" aria-hidden="true" />
                New trip
              </button>
            )}
            <button type="button" onClick={() => setCopilotOpen(true)} className={floatBtn} aria-label="Co-pilot">
              <Navigation className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setToolsOpen(true)} className={floatBtn} aria-label="Trip tools">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <PlannerBottomSheet
          expandSignal={expandSignal}
          bottomOffset={APP_BAR_H}
          header={
            <div data-testid="app-plan-head">
              <h1 className="line-clamp-2 font-display text-[1.625rem] leading-[1.1] tracking-[-0.03em] text-foreground">{title}</h1>
              <p className="mt-1.5 text-[0.9375rem] tabular-nums text-muted-foreground">{meta}</p>
              {tiles.length > 0 && (
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  {tiles.map((t) => {
                    const body = (
                      <>
                        <span className="block font-display text-[1.375rem] leading-none tabular-nums">{t.value}</span>
                        <span className={cn("mt-1 block truncate text-[0.8125rem]", t.warn ? "text-primary" : "text-muted-foreground")}>{t.label}</span>
                      </>
                    );
                    const cls = cn("min-w-0 rounded-2xl px-3.5 py-3 text-left", t.warn ? "bg-primary/15 text-primary" : "bg-card text-foreground");
                    // The permit tile opens Trip tools, where the permits are.
                    return t.warn ? (
                      <button key={t.label} type="button" onClick={() => setToolsOpen(true)} className={cn(cls, "active:bg-primary/25")} data-testid="plan-tile">
                        {body}
                      </button>
                    ) : (
                      <div key={t.label} className={cls} data-testid="plan-tile">
                        {body}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          }
        >
          <div className="pb-6 pt-1">{tabs(false)}</div>
        </PlannerBottomSheet>

        <div
          className="fixed inset-x-0 bottom-0 z-50 flex gap-2.5 border-t border-border/60 bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          style={{ minHeight: APP_BAR_H }}
          data-testid="app-plan-bar"
        >
          {routeReady && (
            <Button type="button" variant="secondary" onClick={addStop} className="h-14 shrink-0 gap-1.5 rounded-2xl px-4 text-base font-semibold">
              <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
              Stop
            </Button>
          )}
          <Button
            type="button"
            onClick={() => tp.saveTrip(false)}
            disabled={tp.saving || !routeReady}
            className="h-14 min-w-0 flex-1 gap-2 rounded-2xl text-base font-bold"
          >
            {tp.saving && <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />}
            {tp.saving ? "Saving…" : !tp.user ? "Sign in to save" : tp.currentTripId ? "Update trip" : "Save trip"}
          </Button>
        </div>
        {sheets}
      </div>
    );
  }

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
                <p className="line-clamp-2 text-[13px] leading-snug tabular-nums text-muted-foreground">{routeSummary}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {/* No road-report button here: a red "+" read as "add a stop". Reports live on /road and in Ride Mode. */}
                {canStartNew && (
                  <Button size="sm" variant="outline" className={iconButton} onClick={newTrip} aria-label="New trip" title="New trip" data-testid="plan-new-trip">
                    <FilePlus2 className="h-4 w-4" />
                  </Button>
                )}
                <Button size="sm" variant="outline" className={iconButton} onClick={() => setCopilotOpen(true)} aria-label="Co-pilot">
                  <Navigation className="h-4 w-4" />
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
        <div className="mb-5 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Trip planner</span>
            </div>
            <h1
              className="line-clamp-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl"
              title={tripTitle(tp.tripData.title, tp.waypoints) || undefined}
            >
              {tripTitle(tp.tripData.title, tp.waypoints) || "Untitled trip"}
            </h1>
            {tp.tripData.description && <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{tp.tripData.description}</p>}
          </div>
          <div className="flex flex-wrap gap-2 sm:shrink-0 sm:flex-nowrap" data-testid="plan-actions">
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
                value: roadCost ? (roadCost >= 1000 ? `₹${(roadCost / 1000).toFixed(1)}k` : `₹${roadCost}`) : "—",
                label: tolls?.total ? "fuel + tolls" : "fuel est.",
              },
            ].map((s) => (
              <div key={s.label} className="planner-stat-orb">
                <div className="planner-stat-icon-ring bg-primary">
                  <s.icon className="h-4 w-4 text-primary-foreground" aria-hidden="true" />
                </div>
                <div className="min-w-0 text-center">
                  <p className="text-xl font-bold leading-none tracking-tight text-foreground tabular-nums sm:text-2xl">{s.value}</p>
                  <p className="mt-0.5 text-xs font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">{s.label}</p>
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
      {sheets}
      <Footer />
    </div>
  );
};

export default PlanTrip;
