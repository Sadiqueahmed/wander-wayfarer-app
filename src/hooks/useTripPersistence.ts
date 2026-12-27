import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { toast as sonnerToast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useTrips } from '@/hooks/useTrips';
import { supabase } from '@/integrations/supabase/client';
import { statusToSave } from '@/lib/trips/tripStage';
import { useItineraryStore } from '@/store/itineraryStore';
import { useAuth } from '@/hooks/useAuth';
import type { TripState } from '@/hooks/useTripState';
import { DEFAULT_TRIP_DATA } from '@/types';
import type { Trip } from '@/types';
import { track } from "@/lib/telemetry/analytics";
import { isOldAutoTitle, tripTitle } from '@/lib/planner/tripTitle';
import { clearPlanDraft, hasPlan, notePlanDraftSaved, writePlanDraft, type PlanDraft } from '@/lib/planner/planDraft';

/* ------------------------------------------------------------------ */
/*  Trip persistence: save / load / delete / export +                 */
/*  auto-save timer                                                    */
/*                                                                     */
/*  "Plan never forgets" (2026-12-21): the plan is copied to the phone */
/*  on every edit (lib/planner/planDraft), saved to the account as a   */
/*  Draft trip once both ends are on the map, and saved at once when   */
/*  the rider leaves Plan or puts the app away.                        */
/* ------------------------------------------------------------------ */

export interface PersistenceOptions {
  /** A trip link (/plan?trip=…) is still opening: don't start a new trip meanwhile. */
  holdCreate?: boolean;
}

/** Both ends of the route are on the map. */
const endsPlaced = (waypoints: TripState['waypoints']) =>
  ['start', 'end'].every((type) => waypoints.some((w) => w.type === type && w.lat !== 0 && w.lng !== 0));

export function useTripPersistence(state: TripState, { holdCreate = false }: PersistenceOptions = {}) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { createTrip, updateTrip, trips, loading: tripsLoading } = useTrips();
  const queryClient = useQueryClient();
  const { saveItinerary } = useItineraryStore();

  /* ---- local state ----------------------------------------------- */
  const [saving, setSaving] = useState(false);
  const [currentTripId, setCurrentTripId] = useState<string | null>(null);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  /**
   * The trip being edited, read by saves. A ref, not the state: a save can
   * run after Plan has closed (the save on leaving), and it must update the
   * trip it created rather than create a second one.
   */
  const tripIdRef = useRef<string | null>(null);
  const setTripId = useCallback((id: string | null) => {
    tripIdRef.current = id;
    setCurrentTripId(id);
  }, []);
  const mountedRef = useRef(true);

  /* ---- validation ----------------------------------------------- */
  const validateTripData = useCallback(() => {
    const errors: string[] = [];
    if (!tripTitle(state.tripData.title, state.waypoints)) errors.push('Trip title is required');
    if (state.waypoints.length < 2)
      errors.push('Please add at least start and end locations');
    if (state.tripData.startDate && state.tripData.endDate) {
      if (
        new Date(state.tripData.startDate) > new Date(state.tripData.endDate)
      ) {
        errors.push('End date must be after start date');
      }
    }
    if (state.tripData.budget && state.tripData.budget < 0)
      errors.push('Budget cannot be negative');
    // Travelers and mileage may be left empty (0); the estimate uses typical values (R1.32).
    if (state.tripData.travelers < 0)
      errors.push('Travelers cannot be negative');
    if (state.tripData.mileage < 0)
      errors.push('Vehicle mileage cannot be negative');
    return errors;
  }, [state.tripData, state.waypoints]);

  /* ---- auto-save ------------------------------------------------ */
  // Auto-save compares content, not renders: it saves only when the trip
  // differs from what was last saved or loaded, 3 s after the last edit. (It
  // used to mark the trip changed whenever a save finished, so an idle screen
  // saved, and toasted, every few seconds.)
  const contentKey = useMemo(
    () =>
      JSON.stringify([state.tripData, state.waypoints, state.routeData, state.dayPlans]),
    [state.tripData, state.waypoints, state.routeData, state.dayPlans],
  );
  const contentKeyRef = useRef(contentKey);
  contentKeyRef.current = contentKey;
  /** The content as last saved or loaded. */
  const savedKeyRef = useRef<string | null>(null);
  /** Set by loadTrip: the next content is the loaded trip, not an edit. */
  const justLoadedRef = useRef(false);
  const savingRef = useRef(false);
  const saveRef = useRef<(silent: boolean) => Promise<void>>(async () => {});
  /** The save running now, if any (it never rejects: errors are caught inside). */
  const inFlightRef = useRef<Promise<void> | null>(null);

  const scheduleAutoSave = useCallback(() => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      // A save in flight reschedules itself when it finishes, if needed.
      if (savingRef.current || contentKeyRef.current === savedKeyRef.current) return;
      void saveRef.current(true);
    }, 3000);
  }, []);

  const { tripData, waypoints, dayPlans } = state;
  useEffect(() => {
    if (currentTripId && justLoadedRef.current) {
      justLoadedRef.current = false;
      savedKeyRef.current = contentKey;
    }
    const changed = contentKey !== savedKeyRef.current;

    // Every edit is kept on the phone, so leaving Plan never loses it.
    if (hasPlan(waypoints)) {
      writePlanDraft({
        tripId: currentTripId,
        userId: user?.id ?? null,
        tripData,
        waypoints,
        dayPlans,
        synced: !!currentTripId && !changed,
      });
    }

    if (currentTripId) {
      setHasUnsavedChanges(changed);
      if (changed && autoSaveEnabled && user) scheduleAutoSave();
      return;
    }
    // Not saved yet: once both ends are on the map it becomes a Draft trip in the account.
    if (user && autoSaveEnabled && !holdCreate && endsPlaced(waypoints)) scheduleAutoSave();
    // contentKey stands for tripData, waypoints and dayPlans.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentKey, currentTripId, autoSaveEnabled, user, holdCreate, scheduleAutoSave]);

  /** Save now what's waiting for the 3 s timer (leaving Plan, app put away). */
  const flushAutoSave = useCallback(() => {
    if (!autoSaveTimerRef.current) return;
    clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = null;
    // A save in flight saves the rest itself when it finishes.
    if (savingRef.current || contentKeyRef.current === savedKeyRef.current) return;
    void saveRef.current(true);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushAutoSave();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flushAutoSave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flushAutoSave);
      mountedRef.current = false;
      // Leaving Plan (the permit link, Stays, Back): save now, not in 3 s.
      flushAutoSave();
    };
  }, [flushAutoSave]);

  /* ---- CRUD operations ------------------------------------------ */
  const saveTripInternal = async (silent = false) => {
    if (!user) {
      if (!silent) {
        toast({
          title: 'Authentication Required',
          description:
            'Please sign in to save your trip. Redirecting to auth page...',
          variant: 'destructive',
        });
        window.location.href = '/auth?redirect=%2Fplan';
      }
      return;
    }

    const validationErrors = validateTripData();
    if (validationErrors.length > 0 && !silent) {
      toast({
        title: 'Validation Error',
        description: validationErrors[0],
        variant: 'destructive',
      });
      return;
    }
    if (validationErrors.length > 0 && silent) return;

    setSaving(true);
    savingRef.current = true;
    const keyAtSave = contentKeyRef.current;
    const tripId = tripIdRef.current;
    try {
      const tripToSave = {
        title: tripTitle(state.tripData.title, state.waypoints),
        description: state.tripData.description?.trim() || '',
        start_location:
          state.waypoints.find(w => w.type === 'start')?.name ||
          state.tripData.startLocation,
        end_location:
          state.waypoints.find(w => w.type === 'end')?.name ||
          state.tripData.endLocation,
        start_date: state.tripData.startDate || null,
        end_date: state.tripData.endDate || null,
        // Unset stays unset (null), not a made-up number (R1.32).
        travelers: state.tripData.travelers || 1,
        budget: state.tripData.budget || null,
        vehicle_type: state.tripData.vehicleType || null,
        fuel_type: state.tripData.fuelType || 'petrol',
        mileage: state.tripData.mileage || null,
        fuel_price: state.tripData.fuelPrice || null,
        total_distance: state.routeData.distance || 0,
        estimated_fuel_cost: state.calculateFuelCost(),
        // No status here: saving must not undo "We made it" (P8.2). It's set below, guarded (T0.2).
        trip_data: {
          waypoints: state.waypoints.filter(
            wp => wp.lat !== 0 && wp.lng !== 0,
          ),
          routeData: state.routeData,
          dayPlans: state.dayPlans || [],
        },
      };

      let savedTrip;
      if (tripId) {
        savedTrip = await updateTrip(tripId, tripToSave);
        // Draft ↔ planned as the plan fills in or empties (T0.2). Only ever touches a trip that is
        // still draft or planned, so a done trip or a ride in progress stays as it is.
        const status = statusToSave(tripToSave);
        if (savedTrip && savedTrip.status !== status && ['draft', 'planned', 'planning', null].includes(savedTrip.status)) {
          await supabase.from('trips').update({ status }).eq('id', tripId).in('status', ['draft', 'planned']);
          // Home only: refetching the trips list here would reload Plan mid-edit.
          queryClient.invalidateQueries({ queryKey: ['home', 'active-trip'] });
        }
        savedKeyRef.current = keyAtSave;
        setHasUnsavedChanges(contentKeyRef.current !== keyAtSave);
        if (!silent)
          toast({
            title: 'Trip Updated!',
            description: 'Your trip has been updated successfully.',
          });
      } else {
        // New trips start private; sharing is turned on from the Share dialog (P4.5).
        savedTrip = await createTrip({ ...tripToSave, status: statusToSave(tripToSave), is_public: false });
        if (!savedTrip?.id) throw new Error("The trip didn't save. Try again in a moment.");
        track('trip_saved');
        queryClient.invalidateQueries({ queryKey: ['home', 'active-trip'] });
        savedKeyRef.current = keyAtSave;
        setTripId(savedTrip.id);
        setHasUnsavedChanges(contentKeyRef.current !== keyAtSave);
        if (!silent)
          toast({
            title: 'Trip Saved!',
            description: 'Your trip has been saved successfully.',
          });
      }

      notePlanDraftSaved(savedTrip.id, user.id, contentKeyRef.current === keyAtSave);

      const { setCurrentItinerary } = useItineraryStore.getState();
      setCurrentItinerary({
        id: savedTrip.id,
        title: tripTitle(state.tripData.title, state.waypoints),
        waypoints: state.waypoints
          .filter(wp => wp.lat !== 0 && wp.lng !== 0)
          .map((wp, index) => ({
            id: wp.id,
            name: wp.name,
            lat: wp.lat,
            lng: wp.lng,
            type: wp.type,
            order: index,
          })),
        days: state.dayPlans || [],
        routeData: state.routeData,
        createdAt: savedTrip.created_at || new Date().toISOString(),
        updatedAt: savedTrip.updated_at || new Date().toISOString(),
        isPublic: false,
      });
      saveItinerary();
    } catch (error) {
      console.error('Error saving trip:', error);
      if (!silent) {
        toast({
          title: 'Save Failed',
          description:
            error instanceof Error
              ? error.message
              : 'Failed to save trip. Please try again.',
          variant: 'destructive',
        });
      }
    } finally {
      setSaving(false);
      savingRef.current = false;
      // Edited while saving: save those edits too (at once if Plan has closed meanwhile).
      if (autoSaveEnabled && savedKeyRef.current !== null && contentKeyRef.current !== savedKeyRef.current) {
        if (mountedRef.current) scheduleAutoSave();
        else void saveRef.current(true);
      }
    }
  };
  saveRef.current = (silent: boolean) => {
    const run = saveTripInternal(silent);
    inFlightRef.current = run;
    return run;
  };

  const saveTrip = (silent = false) => saveRef.current(silent);

  const loadTrip = useCallback(
    (trip: Trip, { quiet = false }: { quiet?: boolean } = {}) => {
      state.setTripData({
        // An old street-address title Plan made (T0.2): drop it so the route names the trip by town.
        title: isOldAutoTitle(trip.title, trip.start_location, trip.end_location) ? '' : trip.title,
        description: trip.description || '',
        startLocation: trip.start_location,
        endLocation: trip.end_location,
        startDate: trip.start_date || '',
        endDate: trip.end_date || '',
        travelers: trip.travelers || 0,
        budget: trip.budget || 0,
        vehicleType: trip.vehicle_type || '',
        fuelType: trip.fuel_type || 'petrol',
        mileage: trip.mileage || 0,
        fuelPrice: trip.fuel_price || 0,
      });

      if (trip.trip_data) {
        if (trip.trip_data.waypoints) state.setWaypoints(trip.trip_data.waypoints);
        if (trip.trip_data.routeData) state.setRouteData(trip.trip_data.routeData);
        if (trip.trip_data.dayPlans) state.setDayPlans(trip.trip_data.dayPlans);
      }

      justLoadedRef.current = true;
      setTripId(trip.id);
      setShowLoadDialog(false);
      // Coming back to the trip you were on needs no announcement.
      if (!quiet)
        toast({
          title: 'Trip Loaded',
          description: `${trip.title} has been loaded successfully.`,
        });
    },
    [toast, setTripId, state.setTripData, state.setWaypoints, state.setRouteData, state.setDayPlans],
  );
  const loadTripRef = useRef(loadTrip);
  loadTripRef.current = loadTrip;

  /**
   * Put the phone's copy back on screen: a plan not yet in the account, or
   * edits that didn't reach it (no signal). They're saved again from here.
   */
  const adoptDraft = useCallback(
    (draft: PlanDraft) => {
      state.setTripData({ ...DEFAULT_TRIP_DATA, ...draft.tripData });
      state.setWaypoints(draft.waypoints);
      state.setDayPlans(draft.dayPlans);
      justLoadedRef.current = false;
      savedKeyRef.current = null;
      setTripId(draft.tripId);
    },
    [setTripId, state.setTripData, state.setWaypoints, state.setDayPlans],
  );

  /**
   * "New trip" (Plan's top bar): put this trip away and start an empty plan.
   * Nothing is lost: the trip is saved first and stays in Me → Trips, and the
   * toast's Open brings it straight back. Only a plan that can't be saved (a
   * guest, or no signal) asks first.
   */
  const startNewTrip = useCallback(async () => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = null;
    // A save in flight may be creating this trip: let it finish, so its id is kept.
    await inFlightRef.current;
    const isDirty = () => contentKeyRef.current !== savedKeyRef.current;
    if (user && isDirty() && endsPlaced(state.waypoints)) await saveRef.current(true);
    if (hasPlan(state.waypoints) && (isDirty() || !tripIdRef.current)) {
      const ok = window.confirm(
        tripIdRef.current
          ? "Your latest changes didn't save (no signal?). Start a new trip anyway?"
          : "This plan isn't saved to your trips. Start a new trip anyway?",
      );
      if (!ok) return;
    }

    const keptId = tripIdRef.current;
    const keptTitle = tripTitle(state.tripData.title, state.waypoints) || 'Your trip';

    state.setTripData({ ...DEFAULT_TRIP_DATA });
    state.setWaypoints([]);
    state.setRouteData({});
    state.setDayPlans([]);
    setTripId(null);
    savedKeyRef.current = null;
    setHasUnsavedChanges(false);
    clearPlanDraft();

    if (!keptId) return;
    sonnerToast(`${keptTitle} is kept in your trips`, {
      duration: 8000,
      action: {
        label: 'Open',
        onClick: async () => {
          const { data, error } = await supabase.from('trips').select('*').eq('id', keptId).maybeSingle();
          if (error || !data) {
            sonnerToast.error("We couldn't open that trip", { description: 'Find it in Me → Trips.' });
            return;
          }
          loadTripRef.current(data as unknown as Trip, { quiet: true });
        },
      },
    });
  }, [user, state, setTripId]);

  const exportTrip = useCallback(() => {
    if (
      state.waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0).length < 2
    ) {
      toast({
        title: 'No Route to Export',
        description: 'Please plan a route before exporting',
        variant: 'destructive',
      });
      return;
    }

    const tripDetails = {
      ...state.tripData,
      waypoints: state.waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0),
      routeData: state.routeData,
      dayPlans: state.dayPlans,
      fuelCost: state.calculateFuelCost(),
      totalDistance: state.routeData.distance || 0,
      exportedAt: new Date().toISOString(),
    };

    const dataStr = JSON.stringify(tripDetails, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${state.tripData.title.replace(/[^a-zA-Z0-9]/g, '_')}_trip_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: 'Trip Exported!',
      description: 'Your trip has been exported as JSON file.',
    });
  }, [state.waypoints, state.tripData, state.routeData, state.dayPlans, state.calculateFuelCost, toast]);

  return {
    // Auth
    user,

    // State
    saving,
    currentTripId,
    showLoadDialog,
    setShowLoadDialog,
    autoSaveEnabled,
    setAutoSaveEnabled,
    hasUnsavedChanges,

    // Trip list
    trips,
    tripsLoading,

    // Actions
    saveTrip,
    loadTrip,
    adoptDraft,
    startNewTrip,
    exportTrip,
  };
}

export type TripPersistence = ReturnType<typeof useTripPersistence>;
