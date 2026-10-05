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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
} from "lucide-react";


// Trip planning component - no hardcoded API keys, all secure via edge functions
const PlanTrip = () => {
  const tp = useTripPlanner();

  const validCoordWaypoints = tp.waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);

  // ---- AI Co-Pilot ----
  const copilotContext = useMemo(() => ({
    title: tripData.title,
    start_date: tripData.startDate,
    end_date: tripData.endDate,
    travelers: tripData.travelers,
    budget: tripData.budget,
    vehicle_type: tripData.vehicleType,
    fuel_type: tripData.fuelType,
    mileage: tripData.mileage,
    total_distance: routeData.distance,
    total_duration: adjustedDuration ?? routeData.duration,
    is_hill_route: isHillRoute,
    permit_states: permitStates,
    waypoints: waypoints.map(wp => ({
      name: wp.name,
      address: wp.address,
      lat: wp.lat,
      lng: wp.lng,
      type: wp.type,
    })),
    dayPlans,
  }), [tripData, routeData, adjustedDuration, isHillRoute, permitStates, waypoints, dayPlans]);

  const handleCopilotAddStop = useCallback(async (placeName: string) => {
    try {
      const results = await geocodeAddress(placeName);
      const hit = results[0];
      if (!hit) {
        toast({
          title: "Couldn't locate that place",
          description: `No map match for "${placeName}". Add it manually in the Route tab.`,
          variant: "destructive",
        });
        return;
      }

      setWaypoints(prev => {
        if (prev.some(wp => wp.name.toLowerCase() === placeName.toLowerCase())) return prev;
        const newStop: Waypoint = {
          id: `wp-${Date.now()}`,
          name: placeName,
          address: hit.address,
          lat: hit.lat,
          lng: hit.lng,
          placeId: hit.placeId,
          type: 'waypoint',
        };
        const endIndex = prev.findIndex(wp => wp.type === 'end');
        if (endIndex === -1) return [...prev, newStop];
        return [...prev.slice(0, endIndex), newStop, ...prev.slice(endIndex)];
      });

      toast({
        title: "Stop added",
        description: `${placeName} was added to your route. Recalculating…`,
      });
    } catch (error) {
      toast({
        title: "Failed to add stop",
        description: error instanceof Error ? error.message : 'Try adding it manually.',
        variant: "destructive",
      });
    }
  }, [toast]);

  const handleCopilotSplitDay = useCallback((dayNumber: number) => {
    const base = importedDays && importedDays.length ? importedDays : dayPlans;
    if (!base || base.length === 0) {
      toast({
        title: "No itinerary yet",
        description: "Build or generate your day-by-day plan first.",
        variant: "destructive",
      });
      return;
    }
    const next = splitDayPlan(base as any, dayNumber);
    if (next === base) {
      toast({
        title: "Nothing to split",
        description: `Day ${dayNumber} doesn't have enough items to split.`,
        variant: "destructive",
      });
      return;
    }
    setImportedDays(next);
    toast({ title: "Day split", description: `Day ${dayNumber} was split into two days.` });
  }, [importedDays, dayPlans, toast]);

  const applyAIItineraryToDays = useCallback(() => {
    const days = aiItineraryToDays(aiItinerary?.days || []);
    if (days.length === 0) {
      toast({
        title: "Nothing to apply",
        description: "Generate the AI itinerary first.",
        variant: "destructive",
      });
      return;
    }
    setImportedDays(days);
    toast({
      title: "Applied to your itinerary",
      description: `${days.length} days are now editable in the Day by Day tab.`,
    });
  }, [aiItinerary, toast]);


  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Plan Your Northeast India Trip — Routes, Permits & Survival"
        description="Drag-and-drop trip planner for Northeast India with biker mode, pit stops, permits, weather, and AI-generated day-by-day itineraries."
      />
      <Header />

      <main className="container mx-auto px-4 py-8">
        <div className="flex flex-col lg:grid lg:grid-cols-3 gap-6 lg:gap-8">

          {/* ═══ Left Panel — Trip Settings (below main on mobile) ═══ */}
          <div className="order-2 lg:order-1 lg:col-span-1 space-y-4 lg:space-y-6">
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

            <TripOverviewPanel
              waypoints={tp.waypoints}
              routeData={tp.routeData}
              adjustedDuration={tp.adjustedDuration}
              isHillRoute={tp.isHillRoute}
              calculateFuelCost={tp.calculateFuelCost}
            />

            {/* Weather Widget — shows forecast for destination */}
            {(() => {
              const endWp = tp.waypoints.find(wp => wp.type === 'end' && wp.lat !== 0);
              const startWp = tp.waypoints.find(wp => wp.type === 'start' && wp.lat !== 0);
              const targetWp = endWp || startWp;
              return targetWp ? (
                <WeatherWidget lat={targetWp.lat} lng={targetWp.lng} locationName={targetWp.name} />
              ) : null;
            })()}

            {/* Permit Gate — auto-appears when NE restricted states are detected */}
            {tp.permitStates.length > 0 && (
              <PermitGate detectedStates={tp.permitStates} />
            )}

            {/* Road Watch Dashboard */}
            <RoadWatchDashboard />

            {/* Survival PDF */}
            <Card>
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
          </div>


          {/* ═══ Center Panel — Trip Planner (first on mobile) ═══ */}
          <div className="order-1 lg:order-2 lg:col-span-2">
            {/* Header bar */}
            <div className="flex flex-col gap-4 mb-6">
              <div className="flex justify-between items-center flex-wrap gap-3">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold">Bespoke Itinerary</h1>
                  <p className="text-muted-foreground">{tp.tripData.title}</p>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => tp.saveTrip(false)}
                    disabled={tp.saving || validCoordWaypoints.length < 2}
                    className={!tp.user ? "cursor-not-allowed opacity-50" : ""}
                  >
                    {tp.saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                    {tp.saving ? 'Saving...' : !tp.user ? 'Sign in to Save' : tp.currentTripId ? 'Update' : 'Save'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={tp.shareTrip}
                    disabled={!tp.currentTripId}
                    className={!tp.currentTripId ? "cursor-not-allowed opacity-50" : ""}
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

              {/* Quick Stats Bar */}
              {tp.waypoints.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-muted/50 rounded-lg ne-texture">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{validCoordWaypoints.length}</div>
                    <div className="text-xs text-muted-foreground">Destinations</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{tp.routeData.distance ? `${tp.routeData.distance.toFixed(0)}` : '-'}</div>
                    <div className="text-xs text-muted-foreground">km Total</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">
                      {tp.adjustedDuration ? `${Math.floor(tp.adjustedDuration / 60)}` : '-'}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {tp.isHillRoute ? "hrs (w/ buffer)" : "hours"}
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">
                      {tp.routeData.distance
                        ? tp.calculateFuelCost() >= 1000
                          ? `₹${(tp.calculateFuelCost() / 1000).toFixed(1)}k`
                          : `₹${tp.calculateFuelCost()}`
                        : '-'}
                    </div>
                    <div className="text-xs text-muted-foreground">Fuel Est.</div>
                  </div>
                </div>
              )}
            </div>

            {/* ═══ Tabs ═══ */}
            <Tabs defaultValue="route" className="w-full">
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 mb-1">
                <TabsList className="inline-flex w-max sm:grid sm:w-full sm:grid-cols-4">
                  <TabsTrigger value="route" className="gap-1.5">
                    <Route className="h-4 w-4" />
                    <span className="hidden sm:inline">Route</span>
                  </TabsTrigger>
                  <TabsTrigger value="itinerary" className="gap-1.5">
                    <Calendar className="h-4 w-4" />
                    <span className="hidden sm:inline">Day by Day</span>
                    <span className="sm:hidden">Days</span>
                  </TabsTrigger>
                  <TabsTrigger value="map" className="gap-1.5">
                    <MapPin className="h-4 w-4" />
                    Map
                  </TabsTrigger>
                  <TabsTrigger value="ai-itinerary" className="gap-1.5">
                    <Sparkles className="h-4 w-4" />
                    <span className="hidden sm:inline">AI Plan</span>
                    <span className="sm:hidden">AI</span>
                  </TabsTrigger>
                </TabsList>
              </div>
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <TabsList className="inline-flex w-max sm:grid sm:w-full sm:grid-cols-5">
                  <TabsTrigger value="recommendations" className="gap-1.5">
                    <Star className="h-4 w-4" />
                    Suggest
                  </TabsTrigger>
                  <TabsTrigger value="budget" className="gap-1.5">
                    <Calculator className="h-4 w-4" />
                    Budget
                  </TabsTrigger>
                  <TabsTrigger value="pilots" className="gap-1.5">
                    <UserCheck className="h-4 w-4" />
                    <span className="hidden sm:inline">Local Pilots</span>
                    <span className="sm:hidden">Pilots</span>
                  </TabsTrigger>
                  <TabsTrigger value="culture" className="gap-1.5">
                    <Gem className="h-4 w-4" />
                    <span className="hidden sm:inline">Hidden Gems</span>
                    <span className="sm:hidden">Gems</span>
                  </TabsTrigger>
                  <TabsTrigger value="transport" className="gap-1.5">
                    <Car className="h-4 w-4" />
                    Transport
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* ── Route Tab ── */}
              <TabsContent value="route" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <MapPin className="h-5 w-5 mr-2" />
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
                    />
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ── Day by Day Tab ── */}
              <TabsContent value="itinerary" className="space-y-4">
                <DayByDay
                  waypoints={tp.waypoints}
                  routeData={tp.routeData}
                  onDaysChange={tp.setDayPlans}
                />
              </TabsContent>

              {/* ── AI Itinerary Tab ── */}
              <TabsContent value="ai-itinerary" className="space-y-4">
                <AIItineraryTabPanel
                  generatingItinerary={tp.generatingItinerary}
                  aiItinerary={tp.aiItinerary}
                  waypointCount={tp.waypoints.length}
                  hasStartDate={!!tp.tripData.startDate}
                  hasEndDate={!!tp.tripData.endDate}
                  onGenerate={tp.generateAIItinerary}
                />
              </TabsContent>

              {/* ── Recommendations Tab ── */}
              <TabsContent value="recommendations" className="space-y-4">
                <RecommendationsTabPanel
                  generatingRecommendations={tp.generatingRecommendations}
                  aiRecommendations={tp.aiRecommendations}
                  onGenerate={tp.getDestinationRecommendations}
                  onAddToRoute={tp.addRecommendationAsWaypoint}
                />
              </TabsContent>

              {/* ── Budget Tab ── */}
              <TabsContent value="budget" className="space-y-4">
                <BudgetTabPanel
                  generatingBudget={tp.generatingBudget}
                  aiBudget={tp.aiBudget}
                  waypointCount={tp.waypoints.length}
                  onGenerate={tp.generateBudgetBreakdown}
                />
              </TabsContent>

              {/* ── Map Tab ── */}
              <TabsContent value="map" className="space-y-4">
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
              </TabsContent>

              {/* ── Local Pilots Tab ── */}
              <TabsContent value="pilots" className="space-y-4">
                <LocalPilotsSection />
              </TabsContent>

              {/* ── Cultural Spotlights / Hidden Gems Tab ── */}
              <TabsContent value="culture" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Gem className="h-5 w-5 text-forest" />
                      Curated Experiences & Hidden Gems
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      GI-tagged handicrafts, community homestays, and off-the-map cultural encounters along your route.
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {CULTURAL_SPOTS.map(spot => (
                      <CulturalSpotlight key={spot.id} spot={spot} />
                    ))}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ── Transport & Rentals Tab ── */}
              <TabsContent value="transport" className="space-y-4">
                <TransportRentals />
              </TabsContent>

            </Tabs>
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
