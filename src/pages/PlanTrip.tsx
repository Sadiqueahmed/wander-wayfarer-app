import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RoutePlanner from "@/components/planner/RoutePlanner";
import DayByDay from "@/components/planner/DayByDay";
import ExportDialog from "@/components/planner/ExportDialog";
import PermitGate from "@/components/northeast/PermitGate";
import RoadWatchDashboard from "@/components/northeast/RoadWatchDashboard";
import WeatherWidget from "@/components/planner/WeatherWidget";
import IncidentReporter from "@/components/northeast/IncidentReporter";
import SurvivalPDF from "@/components/northeast/SurvivalPDF";
import TransportRentals from "@/components/planner/TransportRentals";
import LocalPilotsSection from "@/components/northeast/LocalPilotsSection";
import CulturalSpotlight, { CULTURAL_SPOTS } from "@/components/northeast/CulturalSpotlight";
import CoPilotPanel from "@/components/planner/CoPilotPanel";
import NightHaltDrawer from "@/components/planner/NightHaltDrawer";
import RouteIntelPanel from "@/components/planner/RouteIntelPanel";
import RouteOptions from "@/components/planner/RouteOptions";
import RouteEventBanner from "@/components/planner/RouteEventBanner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import SEO from "@/components/SEO";
import { useTripPlanner } from "@/hooks/useTripPlanner";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { splitDayPlan } from "@/lib/planner/splitDay";
import { toast } from "sonner";
import type { DayPlan } from "@/types";
import PlannerBottomSheet from "@/components/planner/PlannerBottomSheet";
import {
  TripManagementPanel,
  TripSettingsPanel,
  TripOverviewPanel,
  MapTabPanel,
  AIItineraryTabPanel,
  RecommendationsTabPanel,
  BudgetTabPanel,
} from "@/components/planner/panels";
import {
  MapPin,
  Calendar,
  Save,
  Share,
  Route,
  Star,
  Loader2,
  Sparkles,
  Calculator,
  UserCheck,
  Gem,
  Car,
  Bot,
  Compass,
  Navigation,
  Clock,
  Fuel,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
} from "lucide-react";

/* ──── Framer Motion config ──── */
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const fadeSlideUp = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT_EXPO } },
  exit: { opacity: 0, y: -12, transition: { duration: 0.2 } },
};

const staggerContainer = {
  animate: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } },
};

const staggerChild = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT_EXPO } },
};

const tabFade = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE_OUT_EXPO } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15 } },
};


/* ──── Main Page ──── */
const PlanTrip = () => {
  const tp = useTripPlanner();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const bp = useBreakpoint();
  // Controlled so the active tab survives switching between layouts.
  const [activeTab, setActiveTab] = useState("route");
  // Desktop left column and mobile sheet: planner tabs or trip settings.
  const [pane, setPane] = useState<"plan" | "trip">("plan");
  // Plan pushed into Day by Day (AI itinerary import or a Co-Pilot day split).
  const [importedDays, setImportedDays] = useState<DayPlan[] | null>(null);

  const importAIDays = () => {
    if (!tp.aiItineraryAsDays?.length) return;
    setImportedDays([...tp.aiItineraryAsDays]);
    setActiveTab("itinerary");
    toast.success(`Imported ${tp.aiItineraryAsDays.length} days into Day by Day`);
  };

  const splitDay = (dayNumber: number) => {
    const next = splitDayPlan(tp.dayPlans, dayNumber);
    if (!next) {
      toast.error(`Couldn't split day ${dayNumber}`, {
        description: tp.dayPlans.length ? "That day has fewer than two items to divide." : "Open Day by Day first so there's a plan to split.",
      });
      return;
    }
    setImportedDays(next);
    setActiveTab("itinerary");
    toast.success(`Split day ${dayNumber} into two`, { description: `Your plan is now ${next.length} days.` });
  };

  // The Map tab only exists on tablet; elsewhere the map is always on screen.
  useEffect(() => {
    if (bp !== "tablet" && activeTab === "map") setActiveTab("route");
  }, [bp, activeTab]);

  const validCoordWaypoints = tp.waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
  const endWp = tp.waypoints.find(wp => wp.type === 'end' && wp.lat !== 0);
  const startWp = tp.waypoints.find(wp => wp.type === 'start' && wp.lat !== 0);
  const targetWp = endWp || startWp;

  /* ── Shared pieces, composed by the three layouts below ── */
  const tripActions = (
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => tp.saveTrip(false)}
                  disabled={tp.saving || validCoordWaypoints.length < 2}
                  className={`glass-subtle hover:glow-primary rounded-xl ${!tp.user ? "cursor-not-allowed opacity-50" : ""}`}
                >
                  {tp.saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  {tp.saving ? 'Saving…' : !tp.user ? 'Sign in' : tp.currentTripId ? 'Update' : 'Save'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={tp.shareTrip}
                  disabled={!tp.currentTripId}
                  className={`glass-subtle rounded-xl ${!tp.currentTripId ? "cursor-not-allowed opacity-50" : ""}`}
                >
                  <Share className="h-4 w-4 mr-2" />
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
                  disabled={validCoordWaypoints.length < 2}
                />
              </div>
  );

  const tripSettingsStack = (
    <>
                <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.1 }}>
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
                    onStartNew={tp.startNewTrip}
                    onLoadTrip={tp.loadTrip}
                  />
                </motion.div>

                <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.2 }}>
                  <TripSettingsPanel
                    user={tp.user}
                    tripData={tp.tripData}
                    setTripData={tp.setTripData}
                    calculateFuelCost={tp.calculateFuelCost}
                    routeDistance={tp.routeData.distance}
                    saving={tp.saving}
                    optimizing={tp.optimizing}
                    canOptimizeRoute={tp.canOptimizeRoute}
                    waypointCount={validCoordWaypoints.length}
                    onOptimize={tp.handleOptimizeRouteClick}
                    onSave={() => tp.saveTrip(false)}
                  />
                </motion.div>

                <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.3 }}>
                  <TripOverviewPanel
                    waypoints={tp.waypoints}
                    routeData={tp.routeData}
                    adjustedDuration={tp.adjustedDuration}
                    isHillRoute={tp.isHillRoute}
                    calculateFuelCost={tp.calculateFuelCost}
                  />
                </motion.div>

                {/* Weather Widget */}
                {targetWp && (
                  <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.35 }}>
                    <WeatherWidget lat={targetWp.lat} lng={targetWp.lng} locationName={targetWp.name} />
                  </motion.div>
                )}

                {/* Permit Gate */}
                {tp.permitStates.length > 0 && (
                  <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.4 }}>
                    <PermitGate detectedStates={tp.permitStates} />
                  </motion.div>
                )}

                {/* Road Watch Dashboard */}
                <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.45 }}>
                  <RoadWatchDashboard />
                </motion.div>

                {/* Survival PDF */}
                <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.5 }}>
                  <Card className="premium-card">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-sm">Offline Survival Kit</p>
                          <p className="text-xs text-muted-foreground">Itinerary + emergency contacts for offline use</p>
                        </div>
                        <SurvivalPDF
                          tripTitle={tp.tripData.title}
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
                    </CardContent>
                  </Card>
                </motion.div>
    </>
  );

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

  const renderPlannerTabs = (withMapTab: boolean) => (
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              {/* Row 1 — Planning Tabs */}
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 mb-1 scrollbar-hide">
                <TabsList className={`inline-flex w-max sm:grid sm:w-full ${withMapTab ? "sm:grid-cols-5" : "sm:grid-cols-4"} h-auto p-1 gap-1 bg-muted/40 backdrop-blur-sm rounded-2xl`}>
                  <TabsTrigger value="route" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <Route className="h-4 w-4" />
                    <span className="hidden sm:inline">Route</span>
                  </TabsTrigger>
                  <TabsTrigger value="itinerary" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <Calendar className="h-4 w-4" />
                    <span className="hidden sm:inline">Day by Day</span>
                    <span className="sm:hidden">Days</span>
                  </TabsTrigger>
                  {withMapTab && (
                  <TabsTrigger value="map" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <MapPin className="h-4 w-4" />
                    Map
                  </TabsTrigger>
                  )}
                  <TabsTrigger value="ai-itinerary" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <Sparkles className="h-4 w-4" />
                    <span className="hidden sm:inline">AI Plan</span>
                    <span className="sm:hidden">AI</span>
                  </TabsTrigger>
                  <TabsTrigger value="copilot" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <Bot className="h-4 w-4" />
                    <span className="hidden sm:inline">Co-Pilot</span>
                    <span className="sm:hidden">AI Chat</span>
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Row 2 — Explore Tabs */}
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide">
                <TabsList className="inline-flex w-max sm:grid sm:w-full sm:grid-cols-5 h-auto p-1 gap-1 bg-muted/40 backdrop-blur-sm rounded-2xl">
                  <TabsTrigger value="recommendations" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <Star className="h-4 w-4" />
                    Suggest
                  </TabsTrigger>
                  <TabsTrigger value="budget" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <Calculator className="h-4 w-4" />
                    Budget
                  </TabsTrigger>
                  <TabsTrigger value="pilots" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <UserCheck className="h-4 w-4" />
                    <span className="hidden sm:inline">Local Pilots</span>
                    <span className="sm:hidden">Pilots</span>
                  </TabsTrigger>
                  <TabsTrigger value="culture" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <Gem className="h-4 w-4" />
                    <span className="hidden sm:inline">Hidden Gems</span>
                    <span className="sm:hidden">Gems</span>
                  </TabsTrigger>
                  <TabsTrigger value="transport" className="gap-1.5 rounded-xl data-[state=active]:shadow-md data-[state=active]:bg-background transition-all">
                    <Car className="h-4 w-4" />
                    Transport
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* ── Tab Content ── */}
              <div className="mt-5">
                {/* Route Tab */}
                <TabsContent value="route" className="space-y-4 mt-0">
                  <motion.div {...tabFade}>
                    <Card className="premium-card">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary to-orange-400 flex items-center justify-center shadow-md">
                            <MapPin className="h-4 w-4 text-white" />
                          </div>
                          Plan Your Route
                        </CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                          Add destinations to create your perfect journey. Start with your starting point and ending destination.
                        </p>
                      </CardHeader>
                      <CardContent>
                        <RoutePlanner
                          onRouteChange={tp.handleRouteChange}
                          initialWaypoints={tp.waypoints}
                          selectedRouteIndex={tp.selectedRouteIndex}
                        />
                        <div className="mt-4 empty:hidden">
                          <RouteEventBanner
                            routeData={tp.routeData}
                            tripData={tp.tripData}
                            durationMin={tp.adjustedDuration}
                            onAddStop={tp.addNightHalt}
                          />
                        </div>
                        {tp.routeOptions.length > 1 && (
                          <div className="mt-4">
                            <RouteOptions
                              options={tp.routeOptions}
                              selectedIndex={tp.selectedRouteIndex}
                              onSelect={tp.setSelectedRouteIndex}
                              durationFactor={tp.isHillRoute ? 1.5 : 1}
                              startDate={tp.tripData.startDate}
                            />
                          </div>
                        )}
                        <div className="mt-4">
                          <NightHaltDrawer
                            waypoints={tp.waypoints}
                            routeData={tp.routeData}
                            onAdd={tp.addStayAsNightHalt}
                          />
                        </div>
                        <div className="mt-4">
                          <RouteIntelPanel
                            waypoints={tp.waypoints}
                            routeData={tp.routeData}
                            durationMin={tp.adjustedDuration}
                            tripData={tp.tripData}
                            setTripData={tp.setTripData}
                            onAddHalt={tp.addNightHalt}
                            permitStates={tp.permitStates}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </TabsContent>

                {/* Day by Day Tab */}
                <TabsContent value="itinerary" className="space-y-4 mt-0">
                  <motion.div {...tabFade}>
                    <DayByDay
                      waypoints={tp.waypoints}
                      routeData={tp.routeData}
                      onDaysChange={tp.setDayPlans}
                      importedDays={importedDays}
                    />
                  </motion.div>
                </TabsContent>

                {/* Map Tab (tablet only; desktop and mobile show the map permanently) */}
                {withMapTab && (
                  <TabsContent value="map" className="space-y-4 mt-0">
                    <motion.div {...tabFade}>{renderMap("card")}</motion.div>
                  </TabsContent>
                )}

                {/* AI Itinerary Tab */}
                <TabsContent value="ai-itinerary" className="space-y-4 mt-0">
                  <motion.div {...tabFade}>
                    <AIItineraryTabPanel
                      generatingItinerary={tp.generatingItinerary}
                      aiItinerary={tp.aiItinerary}
                      waypointCount={tp.waypoints.length}
                      hasStartDate={!!tp.tripData.startDate}
                      hasEndDate={!!tp.tripData.endDate}
                      onGenerate={tp.generateAIItinerary}
                      onAbort={tp.abortItinerary}
                      hasImportableDays={!!tp.aiItineraryAsDays?.length}
                      onImportToDayByDay={importAIDays}
                    />
                  </motion.div>
                </TabsContent>

                {/* Co-Pilot Tab */}
                <TabsContent value="copilot" className="space-y-4 mt-0">
                  <motion.div {...tabFade}>
                    <CoPilotPanel
                      tripContext={tp.copilotContext}
                      onAddStop={tp.addStopByName}
                      onSplitDay={splitDay}
                    />
                  </motion.div>
                </TabsContent>

                {/* Recommendations Tab */}
                <TabsContent value="recommendations" className="space-y-4 mt-0">
                  <motion.div {...tabFade}>
                    <RecommendationsTabPanel
                      generatingRecommendations={tp.generatingRecommendations}
                      aiRecommendations={tp.aiRecommendations}
                      onGenerate={tp.getDestinationRecommendations}
                      onAddToRoute={tp.addRecommendationAsWaypoint}
                    />
                  </motion.div>
                </TabsContent>

                {/* Budget Tab */}
                <TabsContent value="budget" className="space-y-4 mt-0">
                  <motion.div {...tabFade}>
                    <BudgetTabPanel
                      generatingBudget={tp.generatingBudget}
                      aiBudget={tp.aiBudget}
                      waypointCount={tp.waypoints.length}
                      onGenerate={tp.generateBudgetBreakdown}
                    />
                  </motion.div>
                </TabsContent>

                {/* Local Pilots Tab */}
                <TabsContent value="pilots" className="space-y-4 mt-0">
                  <motion.div {...tabFade}>
                    <LocalPilotsSection />
                  </motion.div>
                </TabsContent>

                {/* Hidden Gems Tab */}
                <TabsContent value="culture" className="space-y-4 mt-0">
                  <motion.div {...tabFade}>
                    <Card className="premium-card">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-fuchsia-500 to-pink-400 flex items-center justify-center shadow-md">
                            <Gem className="h-4 w-4 text-white" />
                          </div>
                          Curated Experiences & Hidden Gems
                        </CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                          GI-tagged handicrafts, community homestays, and off-the-map encounters
                        </p>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {CULTURAL_SPOTS.map(spot => (
                          <CulturalSpotlight key={spot.id} spot={spot} />
                        ))}
                      </CardContent>
                    </Card>
                  </motion.div>
                </TabsContent>

                {/* Transport Tab */}
                <TabsContent value="transport" className="space-y-4 mt-0">
                  <motion.div {...tabFade}>
                    <TransportRentals />
                  </motion.div>
                </TabsContent>
              </div>
            </Tabs>
  );

  const hero = (
    <>
      {/* ═══ HERO SECTION ═══ */}
      <section className="planner-hero pt-16 lg:pt-[4.5rem]">
        <div className="planner-hero-aurora" />
        <div className="planner-hero-grain" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="py-6 sm:py-8"
          >
            {/* Title + Actions Row */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-primary animate-pulse-glow" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                    Expedition Planner
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground font-display tracking-tight">
                  {tp.tripData.title || "Untitled Expedition"}
                </h1>
                {tp.tripData.description && (
                  <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
                    {tp.tripData.description}
                  </p>
                )}
              </div>

              {tripActions}
            </div>

            {/* Quick Stats Bar */}
            {tp.waypoints.length > 0 && (
              <motion.div
                variants={staggerContainer}
                initial="initial"
                animate="animate"
                className="grid grid-cols-2 sm:grid-cols-4 gap-3"
              >
                {[
                  { icon: Navigation, value: String(validCoordWaypoints.length), label: "Stops", gradient: "from-primary to-orange-400" },
                  { icon: Route, value: tp.routeData.distance ? `${tp.routeData.distance.toFixed(0)}` : "—", label: "km Total", gradient: "from-blue-500 to-cyan-400" },
                  { icon: Clock, value: tp.adjustedDuration ? `${Math.floor(tp.adjustedDuration / 60)}h` : "—", label: tp.isHillRoute ? "hrs (buffered)" : "hours", gradient: "from-violet-500 to-purple-400" },
                  { icon: Fuel, value: tp.routeData.distance ? tp.calculateFuelCost() >= 1000 ? `₹${(tp.calculateFuelCost() / 1000).toFixed(1)}k` : `₹${tp.calculateFuelCost()}` : "—", label: "Fuel Est.", gradient: "from-emerald-500 to-teal-400" },
                ].map((stat, i) => (
                  <motion.div key={stat.label} variants={staggerChild} className="planner-stat-orb group">
                    <div className={`planner-stat-icon-ring bg-gradient-to-br ${stat.gradient}`}>
                      <stat.icon className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-center min-w-0">
                      <div className="text-xl sm:text-2xl font-bold text-foreground tabular-nums tracking-tight leading-none">
                        {stat.value}
                      </div>
                      <div className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 uppercase tracking-wider font-medium">
                        {stat.label}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </motion.div>
        </div>
      </section>
    </>
  );


  const paneSwitch = (
    <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/50" role="tablist" aria-label="Planner sections">
      {([
        ["plan", "Plan"],
        ["trip", "Trip settings"],
      ] as const).map(([key, label]) => (
        <button
          key={key}
          role="tab"
          aria-selected={pane === key}
          onClick={() => setPane(key)}
          className={`flex-1 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
            pane === key ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const routeSummary = tp.routeData.distance
    ? `${tp.routeData.distance.toFixed(0)} km · ${tp.adjustedDuration ? `${Math.floor(tp.adjustedDuration / 60)}h ${Math.round(tp.adjustedDuration % 60)}m` : "—"} · ${validCoordWaypoints.length} stops`
    : "Add a start and destination to plan your route";

  /* ═══ MOBILE (< 768px): full-screen map + draggable bottom sheet ═══ */
  if (bp === "mobile") {
    return (
      <div className="h-[100dvh] overflow-hidden bg-background">
        <SEO
          title="Plan Your Northeast India Trip — Routes, Permits & Survival"
          description="Drag-and-drop trip planner for Northeast India with biker mode, pit stops, permits, weather, and AI-generated day-by-day itineraries."
        />
        <Header />
        <div className="fixed inset-x-0 top-16 bottom-0 px-2 pt-2 pb-[15vh]">{renderMap("fill")}</div>

        <PlannerBottomSheet
          header={
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-base font-bold font-display tracking-tight truncate">
                    {tp.tripData.title || "Untitled Expedition"}
                  </h1>
                  <p className="text-xs text-muted-foreground font-mono tabular-nums truncate">{routeSummary}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {/* Road incident reporting lives in the sheet header: always reachable, never covering the map. */}
                  <IncidentReporter
                    currentLocation={tp.waypoints.find(wp => wp.type === 'start')?.name}
                    buttonClassName="h-9 w-9 [&_svg]:h-5 [&_svg]:w-5"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => tp.saveTrip(false)}
                    disabled={tp.saving || validCoordWaypoints.length < 2}
                    className="h-9 w-9 p-0 rounded-xl"
                    aria-label={!tp.user ? "Sign in to save" : tp.currentTripId ? "Update trip" : "Save trip"}
                  >
                    {tp.saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              {paneSwitch}
            </div>
          }
        >
          {pane === "plan" ? (
            <div className="pt-1 pb-6">{renderPlannerTabs(false)}</div>
          ) : (
            <div className="space-y-4 pt-1 pb-6">
              {tripActions}
              {tripSettingsStack}
            </div>
          )}
        </PlannerBottomSheet>

      </div>
    );
  }

  /* ═══ DESKTOP (≥ 1024px): planner 40% | sticky map 60% ═══ */
  if (bp === "desktop") {
    return (
      <div className="min-h-screen bg-background">
        <SEO
          title="Plan Your Northeast India Trip — Routes, Permits & Survival"
          description="Drag-and-drop trip planner for Northeast India with biker mode, pit stops, permits, weather, and AI-generated day-by-day itineraries."
        />
        <Header />
        {hero}
        <main className="mx-auto max-w-[1600px] px-6 lg:px-8 py-6">
          <div className="grid gap-6" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(0, 3fr)" }}>
            <div className="min-w-0 space-y-4">
              {paneSwitch}
              {pane === "plan" ? renderPlannerTabs(false) : <div className="space-y-4">{tripSettingsStack}</div>}
            </div>
            <div className="min-w-0">
              <div className="sticky top-20 h-[calc(100vh-6rem)]">{renderMap("fill")}</div>
            </div>
          </div>
        </main>
        <IncidentReporter currentLocation={tp.waypoints.find(wp => wp.type === 'start')?.name} />
        <Footer />
      </div>
    );
  }

  /* ═══ TABLET (768–1023px): stacked layout with the Map as a tab ═══ */
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Plan Your Northeast India Trip — Routes, Permits & Survival"
        description="Drag-and-drop trip planner for Northeast India with biker mode, pit stops, permits, weather, and AI-generated day-by-day itineraries."
      />
      <Header />

      {hero}

      {/* ═══ MAIN CONTENT ═══ */}
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="flex flex-col lg:grid gap-6 lg:gap-8" style={{ gridTemplateColumns: sidebarOpen ? '1fr 2fr' : '0fr 1fr' }}>

          {/* ── LEFT SIDEBAR — Trip Settings ── */}
          <AnimatePresence initial={false}>
            {sidebarOpen && (
              <motion.aside
                key="sidebar"
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                className="order-2 lg:order-1 space-y-4 overflow-hidden"
              >
                {tripSettingsStack}
              </motion.aside>
            )}
          </AnimatePresence>

          {/* ── RIGHT PANEL — Main Planner Content ── */}
          <div className="order-1 lg:order-2">
            {/* Sidebar Toggle + Section Title */}
            <div className="flex items-center gap-3 mb-5">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="hidden lg:flex h-9 w-9 rounded-xl glass-subtle hover:glow-primary"
                aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              >
                {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
              </Button>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight">Bespoke Itinerary</h2>
                <p className="text-sm text-muted-foreground">{tp.tripData.title}</p>
              </div>
            </div>

            {renderPlannerTabs(true)}
          </div>
        </div>
      </main>

      {/* Floating incident reporter */}
      <IncidentReporter currentLocation={tp.waypoints.find(wp => wp.type === 'start')?.name} />

      <Footer />
    </div>
  );
};

export default PlanTrip;
