import { useTripState } from '@/hooks/useTripState';
import { useTripPrefill } from '@/hooks/useTripPrefill';
import { useMapInteraction } from '@/hooks/useMapInteraction';
import { useTripAI } from '@/hooks/useTripAI';
import { useTripPersistence } from '@/hooks/useTripPersistence';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { insertNightHalt, NIGHT_HALT_PREFIX } from '@/lib/geo/nightHalt';
import type { Stay } from '@/types/stay';
import { searchPlaces } from '@/lib/mapbox/geocoding';
import { clearPlanDraft, draftPickup, readPlanDraft, type DraftPickup } from '@/lib/planner/planDraft';
import type { DayPlan } from '@/types';

/* ------------------------------------------------------------------ */
/*  Thin orchestrator — composes focused sub-hooks into a single       */
/*  interface consumed by PlanTrip.tsx and its panel components.        */
/*                                                                     */
/*  Sub-hooks:                                                         */
/*    useTripState       — core state + derived values                 */
/*    useTripPrefill     — URL search-param prefill                    */
/*    useMapInteraction  — picker mode, biker mode, waypoint drag */
/*    useTripAI          — AI itinerary, stop ideas, budget            */
/*    useTripPersistence — save/load/share/export, auto-save           */
/* ------------------------------------------------------------------ */

export function useTripPlanner() {
  const state = useTripState();
  const { tripId: linkedTripId, template, shared, via, hasLink } = useTripPrefill(state);
  const map = useMapInteraction(state);
  const ai = useTripAI(state);
  const { loading: authLoading, user: authUser } = useAuth();

  /*
   * "Plan never forgets": what to pick up from the phone's copy, decided once
   * the account is known. Plain /plan reopens the trip you were on (or the
   * unsaved plan); a trip link with newer edits on this phone takes those.
   */
  const [pickup, setPickup] = useState<DraftPickup | null>(null);
  useEffect(() => {
    if (authLoading || pickup) return;
    setPickup(draftPickup(readPlanDraft(authUser?.id ?? null), linkedTripId, hasLink));
  }, [authLoading, authUser, pickup, linkedTripId, hasLink]);
  const openTripId = linkedTripId ?? (pickup?.kind === 'open' ? pickup.tripId : undefined);
  /** The trip to open (or the copy to restore) has been dealt with. */
  const [settled, setSettled] = useState(false);

  // Don't start a new Draft trip while the one to reopen is still on its way.
  const persist = useTripPersistence(state, { holdCreate: !settled });

  /** Days from the phone's copy; PlanTrip puts them in Days. */
  const [restoredDays, setRestoredDays] = useState<DayPlan[] | null>(null);

  // /plan?trip=<id> (from Profile, or Back to Plan): open that saved trip once the list has loaded.
  const openedLinkedTrip = useRef(false);
  const { user, trips, tripsLoading, loadTrip, adoptDraft } = persist;
  useEffect(() => {
    if (!pickup || openedLinkedTrip.current) return;
    if (pickup.kind === 'restore') {
      openedLinkedTrip.current = true;
      adoptDraft(pickup.draft);
      if (pickup.draft.dayPlans.length) setRestoredDays(pickup.draft.dayPlans);
      setSettled(true);
      return;
    }
    if (!openTripId) {
      openedLinkedTrip.current = true;
      setSettled(true);
      return;
    }
    if (authLoading || tripsLoading) return;
    if (!user) {
      openedLinkedTrip.current = true;
      setSettled(true);
      toast('Sign in to open this trip');
      return;
    }
    const trip = trips.find((t) => t.id === openTripId);
    // An empty list can mean the query hasn't started yet; wait for trips to arrive.
    if (!trip && trips.length === 0) return;
    openedLinkedTrip.current = true;
    setSettled(true);
    // Reopening the trip you were on is quiet; it's simply there again.
    if (trip) loadTrip(trip, { quiet: true });
    else if (linkedTripId) toast.error("We couldn't find that trip", { description: 'It may have been deleted, or it belongs to another account.' });
    else clearPlanDraft(); // The kept trip was deleted elsewhere: start fresh.
  }, [pickup, openTripId, linkedTripId, authLoading, user, trips, tripsLoading, loadTrip, adoptDraft]);

  // The address names the open trip, so Back from Permits or Stays lands on it again.
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTripId = searchParams.get('trip');
  const hadTripId = useRef(false);
  useEffect(() => {
    const id = persist.currentTripId;
    if (id) {
      hadTripId.current = true;
      if (urlTripId !== id) setSearchParams({ trip: id }, { replace: true });
    } else if (hadTripId.current && urlTripId) {
      // "New trip": the address no longer points at the old one.
      setSearchParams({}, { replace: true });
    }
  }, [persist.currentTripId, urlTripId, setSearchParams]);

  /**
   * Add a named stop before the destination (co-pilot ideas). It's looked up
   * on the map first; if that fails it's still added, unplaced, for the rider
   * to fix in Route. Resolves true when the stop landed on the map.
   */
  const addStopByName = useCallback(async (placeName: string, near?: string): Promise<boolean> => {
    let found: Awaited<ReturnType<typeof searchPlaces>>[number] | undefined;
    try {
      found = (await searchPlaces(near ? `${placeName}, ${near}` : placeName, { limit: 1 }))[0];
    } catch {
      found = undefined;
    }
    const wp = {
      id: `wp-${Date.now()}`,
      name: placeName,
      address: found?.address || near || '',
      lat: found?.lat || 0,
      lng: found?.lng || 0,
      type: 'waypoint' as const,
    };
    state.setWaypoints((prev) => {
      const endIdx = prev.findIndex((w) => w.type === 'end');
      if (endIdx === -1) return [...prev, wp];
      return [...prev.slice(0, endIdx), wp, ...prev.slice(endIdx)];
    });
    if (!found) {
      toast.warning(`Added ${placeName}, but couldn't find it on the map`, { description: 'Pick it from the suggestions in Route.' });
    }
    return !!found;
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

  /**
   * Add a place as a daytime stop in route order: a cafe (R1.45e) or a pump,
   * dhaba, ATM or mechanic from Along your route (R1.35c). Not an overnight halt.
   */
  const addRouteStop = useCallback(
    (place: { id: string; name: string; address: string; lat: number; lng: number }, idPrefix = 'stop') => {
      setWaypoints((prev) =>
        insertNightHalt(
          prev,
          { id: `${idPrefix}-${place.id}-${Date.now()}`, name: place.name, address: place.address, lat: place.lat, lng: place.lng, type: 'waypoint' as const },
          routeData.coordinates,
        ),
      );
    },
    [setWaypoints, routeData.coordinates],
  );
  const addCafeStop = useCallback(
    (cafe: { id: string; name: string; address: string; lat: number; lng: number }) => addRouteStop(cafe, 'cafe'),
    [addRouteStop],
  );

  /*
   * /plan?trip=<id>&via=… (a cafe's "Add as stop", R1.45g): once that trip is
   * open and its route has drawn, add the stop in route order, once.
   */
  const addedVia = useRef(false);
  const tripOpen = !!linkedTripId && persist.currentTripId === linkedTripId;
  const viaLine = routeData.coordinates;
  useEffect(() => {
    if (!via || addedVia.current || !tripOpen || !viaLine || viaLine.length < 2) return;
    addedVia.current = true;
    addCafeStop({ id: via.id ?? 'stop', name: via.name, address: via.name, lat: via.lat, lng: via.lng });
    toast.success(`Added ${via.name}`, { description: `It's in ${state.tripData.title || 'your trip'}, in route order. Save to keep it.` });
  }, [via, tripOpen, viaLine, addCafeStop, state.tripData.title]);

  /** Stops the rider marked as overnight. The Route overview and the Days tab both split on them. */
  const [overnightIds, setOvernightIds] = useState<ReadonlySet<string>>(() => new Set());
  const toggleOvernight = useCallback((id: string) => {
    setOvernightIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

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

    /** The trip template this planner was opened with (P4.4). */
    template,
    /** The shared trip this planner was opened to copy (P4.5). */
    shared,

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
    calculateFuelCost: state.calculateFuelCost,

    // ---- Map interaction (from useMapInteraction) ----
    bikerMapMode: map.bikerMapMode,
    setBikerMapMode: map.setBikerMapMode,
    isPickerMode: map.isPickerMode,
    pickingFor: map.pickingFor,
    enablePickerMode: map.enablePickerMode,
    cancelPicker: map.cancelPicker,
    handleRouteChange: map.handleRouteChange,
    handleMapLocationSelect: map.handleMapLocationSelect,
    handleWaypointDrag: map.handleWaypointDrag,

    // ---- AI features (from useTripAI) ----
    generatingItinerary: ai.generatingItinerary,
    generatingBudget: ai.generatingBudget,
    aiItinerary: ai.aiItinerary,
    aiBudget: ai.aiBudget,
    copilotContext: ai.copilotContext,
    generateAIItinerary: ai.generateAIItinerary,
    abortItinerary: ai.abortItinerary,
    getDestinationRecommendations: ai.getDestinationRecommendations,
    generateBudgetBreakdown: ai.generateBudgetBreakdown,
    addStopByName,
    addStayAsNightHalt,
    addNightHalt,
    addCafeStop,
    addRouteStop,
    overnightIds,
    toggleOvernight,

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
    /** Days restored from the phone's copy of an unsaved plan (PlanTrip shows them). */
    restoredDays,
    exportTrip: persist.exportTrip,
  };
}

/** Re-export TripData for backwards compatibility */
export type { TripData } from '@/types';
