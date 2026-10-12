import { useState } from "react";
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
import { Button } from "@/components/ui/button";
import SEO from "@/components/SEO";
import { useTripPlanner } from "@/hooks/useTripPlanner";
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
  Clock,
  Fuel,
  Navigation,
  ChevronRight,
} from "lucide-react";

/* ──── Framer variants ──── */
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1];

const fadeSlideUp = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT_EXPO } },
  exit: { opacity: 0, y: -12, transition: { duration: 0.2 } },
};

const staggerContainer = {
  animate: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } },
};

const statCardVariant = {
  initial: { opacity: 0, y: 20, scale: 0.95 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: EASE_OUT_EXPO } },
};

const tabContentVariant = {
  initial: { opacity: 0, y: 16, scale: 0.995 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: EASE_OUT_EXPO } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15 } },
};

/* ──── Tab definitions ──── */
const TABS = [
  { id: "route", label: "Route", icon: Route, accent: "from-primary to-orange-400" },
  { id: "itinerary", label: "Day Plan", icon: Calendar, accent: "from-blue-500 to-cyan-400" },
  { id: "map", label: "Map", icon: MapPin, accent: "from-emerald-500 to-teal-400" },
  { id: "ai-itinerary", label: "AI Plan", icon: Sparkles, accent: "from-violet-500 to-purple-400" },
  { id: "copilot", label: "Co-Pilot", icon: Bot, accent: "from-rose-500 to-pink-400" },
  { id: "recommendations", label: "Discover", icon: Star, accent: "from-amber-500 to-yellow-400" },
  { id: "budget", label: "Budget", icon: Calculator, accent: "from-emerald-400 to-lime-400" },
  { id: "pilots", label: "Pilots", icon: UserCheck, accent: "from-sky-500 to-blue-400" },
  { id: "culture", label: "Gems", icon: Gem, accent: "from-fuchsia-500 to-pink-400" },
  { id: "transport", label: "Rentals", icon: Car, accent: "from-orange-500 to-red-400" },
] as const;

type TabId = typeof TABS[number]["id"];

/* ──── Stat Card ──── */
function StatOrb({ icon: Icon, value, label, gradient, delay }: {
  icon: React.ElementType;
  value: string;
  label: string;
  gradient: string;
  delay: number;
}) {
  return (
    <motion.div
      variants={statCardVariant}
      className="planner-stat-orb group"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`planner-stat-icon-ring bg-gradient-to-br ${gradient}`}>
        <Icon className="h-4 w-4 text-white" />
      </div>
      <div className="text-center min-w-0">
        <div className="text-xl sm:text-2xl font-bold text-foreground tabular-nums tracking-tight leading-none">
          {value}
        </div>
        <div className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 uppercase tracking-wider font-medium">
          {label}
        </div>
      </div>
    </motion.div>
  );
}

/* ──── Main Page ──── */
const PlanTrip = () => {
  const tp = useTripPlanner();
  const [activeTab, setActiveTab] = useState<TabId>("route");

  const validCoordWaypoints = tp.waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);

  const endWp = tp.waypoints.find(wp => wp.type === 'end' && wp.lat !== 0);
  const startWp = tp.waypoints.find(wp => wp.type === 'start' && wp.lat !== 0);
  const targetWp = endWp || startWp;

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Plan Your Northeast India Trip — Routes, Permits & Survival"
        description="Drag-and-drop trip planner for Northeast India with biker mode, pit stops, permits, weather, and AI-generated day-by-day itineraries."
      />
      <Header />

      {/* ═══ HERO BANNER ═══ */}
      <section className="planner-hero">
        <div className="planner-hero-aurora" />
        <div className="planner-hero-grain" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="flex flex-col gap-5 py-6 sm:py-8"
          >
            {/* Title + Actions Row */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Compass className="h-5 w-5 text-primary animate-pulse-glow" />
                  <span className="text-xs font-semibold uppercase tracking-widest text-primary">
                    Expedition Planner
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground font-display">
                  {tp.tripData.title || "Untitled Expedition"}
                </h1>
                {tp.tripData.description && (
                  <p className="text-sm text-muted-foreground max-w-md">
                    {tp.tripData.description}
                  </p>
                )}
              </div>

              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => tp.saveTrip(false)}
                  disabled={tp.saving || validCoordWaypoints.length < 2}
                  className={`glass-subtle hover:glow-primary ${!tp.user ? "cursor-not-allowed opacity-50" : ""}`}
                >
                  {tp.saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  {tp.saving ? 'Saving…' : !tp.user ? 'Sign in' : tp.currentTripId ? 'Update' : 'Save'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={tp.shareTrip}
                  disabled={!tp.currentTripId}
                  className={`glass-subtle ${!tp.currentTripId ? "cursor-not-allowed opacity-50" : ""}`}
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
            </div>

            {/* ── Stat Orbs ── */}
            <motion.div
              variants={staggerContainer}
              initial="initial"
              animate="animate"
              className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4"
            >
              <StatOrb
                icon={Navigation}
                value={String(validCoordWaypoints.length)}
                label="Stops"
                gradient="from-primary to-orange-400"
                delay={0}
              />
              <StatOrb
                icon={Route}
                value={tp.routeData.distance ? `${tp.routeData.distance.toFixed(0)}` : "—"}
                label="km Distance"
                gradient="from-blue-500 to-cyan-400"
                delay={80}
              />
              <StatOrb
                icon={Clock}
                value={tp.adjustedDuration ? `${Math.floor(tp.adjustedDuration / 60)}h` : "—"}
                label={tp.isHillRoute ? "hrs (buffered)" : "Travel Time"}
                gradient="from-violet-500 to-purple-400"
                delay={160}
              />
              <StatOrb
                icon={Fuel}
                value={
                  tp.routeData.distance
                    ? tp.calculateFuelCost() >= 1000
                      ? `₹${(tp.calculateFuelCost() / 1000).toFixed(1)}k`
                      : `₹${tp.calculateFuelCost()}`
                    : "—"
                }
                label="Fuel Est."
                gradient="from-emerald-500 to-teal-400"
                delay={240}
              />
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ═══ UNIFIED PILL TAB BAR ═══ */}
      <div className="sticky top-[3.75rem] lg:top-[4.5rem] z-30 planner-tab-bar-wrapper">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="planner-tab-bar scrollbar-hide" aria-label="Planner sections">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`planner-tab-pill ${isActive ? "planner-tab-pill--active" : ""}`}
                >
                  <TabIcon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap text-sm font-medium">{tab.label}</span>
                  {isActive && (
                    <motion.div
                      layoutId="tab-active-bg"
                      className={`absolute inset-0 rounded-xl bg-gradient-to-r ${tab.accent} opacity-[0.12]`}
                      transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                    />
                  )}
                  {isActive && (
                    <motion.div
                      layoutId="tab-active-bar"
                      className="absolute -bottom-[1px] left-2 right-2 h-[2px] rounded-full bg-primary"
                      transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* ═══ MAIN CONTENT GRID ═══ */}
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-6 lg:gap-8">

          {/* ── LEFT SIDEBAR (3 cols) ── */}
          <aside className="order-2 lg:order-1 lg:col-span-3 space-y-4">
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
              <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.4 }}>
                <WeatherWidget lat={targetWp.lat} lng={targetWp.lng} locationName={targetWp.name} />
              </motion.div>
            )}

            {/* Permit Gate */}
            {tp.permitStates.length > 0 && (
              <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.45 }}>
                <PermitGate detectedStates={tp.permitStates} />
              </motion.div>
            )}

            {/* Road Watch */}
            <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.5 }}>
              <RoadWatchDashboard />
            </motion.div>

            {/* Survival PDF */}
            <motion.div {...fadeSlideUp} transition={{ ...fadeSlideUp.animate.transition, delay: 0.55 }}>
              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm">Offline Survival Kit</p>
                    <p className="text-xs text-muted-foreground">Itinerary + emergency contacts</p>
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
              </div>
            </motion.div>
          </aside>

          {/* ── MAIN CONTENT (9 cols) ── */}
          <div className="order-1 lg:order-2 lg:col-span-9">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                variants={tabContentVariant}
                initial="initial"
                animate="animate"
                exit="exit"
                className="min-h-[50vh]"
              >
                {/* ── Route Tab ── */}
                {activeTab === "route" && (
                  <div className="planner-content-card space-y-4">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary to-orange-400 flex items-center justify-center shadow-md">
                        <MapPin className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold">Plan Your Route</h2>
                        <p className="text-sm text-muted-foreground">
                          Add destinations to create your perfect journey
                        </p>
                      </div>
                    </div>
                    <RoutePlanner
                      onRouteChange={tp.handleRouteChange}
                      initialWaypoints={tp.waypoints}
                    />
                  </div>
                )}

                {/* ── Day by Day ── */}
                {activeTab === "itinerary" && (
                  <div className="planner-content-card">
                    <DayByDay
                      waypoints={tp.waypoints}
                      routeData={tp.routeData}
                      onDaysChange={tp.setDayPlans}
                    />
                  </div>
                )}

                {/* ── Map ── */}
                {activeTab === "map" && (
                  <div className="planner-content-card">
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
                    />
                  </div>
                )}

                {/* ── AI Itinerary ── */}
                {activeTab === "ai-itinerary" && (
                  <div className="planner-content-card">
                    <AIItineraryTabPanel
                      generatingItinerary={tp.generatingItinerary}
                      aiItinerary={tp.aiItinerary}
                      waypointCount={tp.waypoints.length}
                      hasStartDate={!!tp.tripData.startDate}
                      hasEndDate={!!tp.tripData.endDate}
                      onGenerate={tp.generateAIItinerary}
                    />
                  </div>
                )}

                {/* ── Co-Pilot ── */}
                {activeTab === "copilot" && (
                  <div className="planner-content-card">
                    <CoPilotPanel
                      tripContext={tp.copilotContext}
                      onAddStop={tp.addStopByName}
                    />
                  </div>
                )}

                {/* ── Recommendations ── */}
                {activeTab === "recommendations" && (
                  <div className="planner-content-card">
                    <RecommendationsTabPanel
                      generatingRecommendations={tp.generatingRecommendations}
                      aiRecommendations={tp.aiRecommendations}
                      onGenerate={tp.getDestinationRecommendations}
                      onAddToRoute={tp.addRecommendationAsWaypoint}
                    />
                  </div>
                )}

                {/* ── Budget ── */}
                {activeTab === "budget" && (
                  <div className="planner-content-card">
                    <BudgetTabPanel
                      generatingBudget={tp.generatingBudget}
                      aiBudget={tp.aiBudget}
                      waypointCount={tp.waypoints.length}
                      onGenerate={tp.generateBudgetBreakdown}
                    />
                  </div>
                )}

                {/* ── Local Pilots ── */}
                {activeTab === "pilots" && (
                  <div className="planner-content-card">
                    <LocalPilotsSection />
                  </div>
                )}

                {/* ── Hidden Gems ── */}
                {activeTab === "culture" && (
                  <div className="planner-content-card space-y-4">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-fuchsia-500 to-pink-400 flex items-center justify-center shadow-md">
                        <Gem className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold">Curated Experiences & Hidden Gems</h2>
                        <p className="text-sm text-muted-foreground">
                          GI-tagged handicrafts, community homestays, and off-the-map encounters
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {CULTURAL_SPOTS.map(spot => (
                        <CulturalSpotlight key={spot.id} spot={spot} />
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Transport ── */}
                {activeTab === "transport" && (
                  <div className="planner-content-card">
                    <TransportRentals />
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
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
