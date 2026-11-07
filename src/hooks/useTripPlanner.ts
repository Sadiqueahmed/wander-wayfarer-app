import { useTripState } from '@/hooks/useTripState';
import { useTripPrefill } from '@/hooks/useTripPrefill';
import { useMapInteraction } from '@/hooks/useMapInteraction';
import { useTripAI } from '@/hooks/useTripAI';
import { useTripPersistence } from '@/hooks/useTripPersistence';
import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { insertNightHalt, NIGHT_HALT_PREFIX } from '@/lib/geo/nightHalt';
import type { Stay } from '@/types/stay';

/* ------------------------------------------------------------------ */
/*  Thin orchestrator — composes focused sub-hooks into a single       */
/*  interface consumed by PlanTrip.tsx and its panel components.        */
/*                                                                     */
/*  Sub-hooks:                                                         */
/*    useTripState       — core state + derived values                 */
/*    useTripPrefill     — URL search-param prefill                    */
/*    useMapInteraction  — picker mode, POI, biker mode, waypoint drag */
/*    useTripAI          — AI itinerary, recommendations, budget, opt  */
/*    useTripPersistence — save/load/share/export, auto-save           */
/* ------------------------------------------------------------------ */

export function useTripPlanner() {
  const state = useTripState();
  const linkedTripId = useTripPrefill(state);
  const map = useMapInteraction(state);
  const ai = useTripAI(state);
  const persist = useTripPersistence(state);

  // /plan?trip=<id> (from Profile): open that saved trip once the list has loaded.
  const openedLinkedTrip = useRef(false);
  const { loading: authLoading } = useAuth();
  const { user, trips, tripsLoading, loadTrip } = persist;
  useEffect(() => {
    if (!linkedTripId || openedLinkedTrip.current || authLoading || tripsLoading) return;
    if (!user) {
      openedLinkedTrip.current = true;
      toast('Sign in to open this trip');
      return;
    }
    const trip = trips.find((t) => t.id === linkedTripId);
    // An empty list can mean the query hasn't started yet; wait for trips to arrive.
    if (!trip && trips.length === 0) return;
    openedLinkedTrip.current = true;
    if (trip) loadTrip(trip);
    else toast.error("We couldn't find that trip", { description: 'It may have been deleted, or it belongs to another account.' });
  }, [linkedTripId, authLoading, user, trips, tripsLoading, loadTrip]);

  /** Add a stop by name (used by Co-Pilot "add_stop" actions). */
  const addStopByName = useCallback(async (placeName: string) => {
    const newId = `wp-${Date.now()}`;
    const wp = {
      id: newId,
      name: placeName,
      address: '',
      lat: 0,
      lng: 0,
      type: 'waypoint' as const,
    };
    // Insert before the end waypoint
    state.setWaypoints((prev) => {
      const endIdx = prev.findIndex((w) => w.type === 'end');
      if (endIdx === -1) return [...prev, wp];
      return [...prev.slice(0, endIdx), wp, ...prev.slice(endIdx)];
    });
  }, [state]);

  /** Add an overnight stop at known coordinates, placed in route order. */
  const { setWaypoints, routeData } = state;
  const addNightHalt = useCallback(
    (halt: { key: string; name: string; address: string; lat: number; lng: number }) => {
      setWaypoints((prev) =>
        insertNightHalt(
          prev,
          { id: `${NIGHT_HALT_PREFIX}${halt.key}-${Date.now()}`, name: halt.name, address: halt.address, lat: halt.lat, lng: halt.lng, type: 'waypoint' as const },
          routeData.coordinates,
        ),
      );
    },
    [setWaypoints, routeData.coordinates],
  );

  /** Add a homestay as a night-halt stop. */
  const addStayAsNightHalt = useCallback((stay: Stay) => {
    if (stay.latitude == null || stay.longitude == null) return;
    addNightHalt({
      key: stay.id,
      name: `${stay.name}, ${stay.village}`,
      address: `${stay.village}, ${stay.state}`,
      lat: stay.latitude,
      lng: stay.longitude,
    });
  }, [addNightHalt]);

  return {
    // ---- Auth (from persistence) ----
    user: persist.user,

    // ---- Core state (from useTripState) ----
    tripData: state.tripData,
    setTripData: state.setTripData,
    waypoints: state.waypoints,
    setWaypoints: state.setWaypoints,
    routeData: state.routeData,
    setRouteData: state.setRouteData,
    dayPlans: state.dayPlans,
    setDayPlans: state.setDayPlans,
    routeOptions: state.routeOptions,
    selectedRouteIndex: state.selectedRouteIndex,
    setSelectedRouteIndex: state.setSelectedRouteIndex,

    // ---- Derived values (from useTripState) ----
    permitStates: state.permitStates,
    isHillRoute: state.isHillRoute,
    adjustedDuration: state.adjustedDuration,
    canOptimizeRoute: state.canOptimizeRoute,
    calculateFuelCost: state.calculateFuelCost,

    // ---- Map interaction (from useMapInteraction) ----
    showPOIs: map.showPOIs,
    setShowPOIs: map.setShowPOIs,
    poiFilters: map.poiFilters,
    setPoiFilters: map.setPoiFilters,
    bikerMapMode: map.bikerMapMode,
    setBikerMapMode: map.setBikerMapMode,
    isPickerMode: map.isPickerMode,
    pickingFor: map.pickingFor,
    enablePickerMode: map.enablePickerMode,
    cancelPicker: map.cancelPicker,
    handleRouteChange: map.handleRouteChange,
    handleMapLocationSelect: map.handleMapLocationSelect,
    handleWaypointDrag: map.handleWaypointDrag,
    addRecommendationAsWaypoint: map.addRecommendationAsWaypoint,

    // ---- AI features (from useTripAI) ----
    generatingItinerary: ai.generatingItinerary,
    generatingRecommendations: ai.generatingRecommendations,
    generatingBudget: ai.generatingBudget,
    optimizing: ai.optimizing,
    aiItinerary: ai.aiItinerary,
    aiItineraryAsDays: ai.aiItineraryAsDays,
    aiRecommendations: ai.aiRecommendations,
    aiBudget: ai.aiBudget,
    copilotContext: ai.copilotContext,
    handleOptimizeRouteClick: ai.handleOptimizeRouteClick,
    generateAIItinerary: ai.generateAIItinerary,
    abortItinerary: ai.abortItinerary,
    getDestinationRecommendations: ai.getDestinationRecommendations,
    generateBudgetBreakdown: ai.generateBudgetBreakdown,
    addStopByName,
    addStayAsNightHalt,
    addNightHalt,

    // ---- Persistence (from useTripPersistence) ----
    saving: persist.saving,
    currentTripId: persist.currentTripId,
    showLoadDialog: persist.showLoadDialog,
    setShowLoadDialog: persist.setShowLoadDialog,
    autoSaveEnabled: persist.autoSaveEnabled,
    setAutoSaveEnabled: persist.setAutoSaveEnabled,
    hasUnsavedChanges: persist.hasUnsavedChanges,
    trips: persist.trips,
    tripsLoading: persist.tripsLoading,
    saveTrip: persist.saveTrip,
    loadTrip: persist.loadTrip,
    startNewTrip: persist.startNewTrip,
    shareTrip: persist.shareTrip,
    exportTrip: persist.exportTrip,
  };
}

/** Re-export TripData for backwards compatibility */
export type { TripData } from '@/types';
