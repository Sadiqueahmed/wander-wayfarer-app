import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useTrips } from '@/hooks/useTrips';
import { useItineraryStore } from '@/store/itineraryStore';
import { useAuth } from '@/hooks/useAuth';
import type { TripState } from '@/hooks/useTripState';
import { DEFAULT_TRIP_DATA } from '@/types';
import type { Trip } from '@/types';
import { track } from "@/lib/telemetry/analytics";
import { tripTitle } from '@/lib/planner/tripTitle';

/* ------------------------------------------------------------------ */
/*  Trip persistence: save / load / delete / export +                 */
/*  auto-save timer                                                    */
/* ------------------------------------------------------------------ */

export function useTripPersistence(state: TripState) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { createTrip, updateTrip, trips, loading: tripsLoading } = useTrips();
  const { saveItinerary } = useItineraryStore();

  /* ---- local state ----------------------------------------------- */
  const [saving, setSaving] = useState(false);
  const [currentTripId, setCurrentTripId] = useState<string | null>(null);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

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

  const scheduleAutoSave = useCallback(() => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      // A save in flight reschedules itself when it finishes, if needed.
      if (savingRef.current || contentKeyRef.current === savedKeyRef.current) return;
      void saveRef.current(true);
    }, 3000);
  }, []);

  useEffect(() => {
    if (!currentTripId) return;
    if (justLoadedRef.current) {
      justLoadedRef.current = false;
      savedKeyRef.current = contentKey;
    }
    const changed = contentKey !== savedKeyRef.current;
    setHasUnsavedChanges(changed);
    if (changed && autoSaveEnabled && user) scheduleAutoSave();
  }, [contentKey, currentTripId, autoSaveEnabled, user, scheduleAutoSave]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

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
        // No status here: saving must not undo "We made it" (P8.2). New trips start as drafts below.
        trip_data: {
          waypoints: state.waypoints.filter(
            wp => wp.lat !== 0 && wp.lng !== 0,
          ),
          routeData: state.routeData,
          dayPlans: state.dayPlans || [],
        },
      };

      let savedTrip;
      if (currentTripId) {
        savedTrip = await updateTrip(currentTripId, tripToSave);
        savedKeyRef.current = keyAtSave;
        setHasUnsavedChanges(contentKeyRef.current !== keyAtSave);
        if (!silent)
          toast({
            title: 'Trip Updated!',
            description: 'Your trip has been updated successfully.',
          });
      } else {
        // New trips start private; sharing is turned on from the Share dialog (P4.5).
        savedTrip = await createTrip({ ...tripToSave, status: 'draft', is_public: false });
        track('trip_saved');
        savedKeyRef.current = keyAtSave;
        setCurrentTripId(savedTrip.id);
        setHasUnsavedChanges(contentKeyRef.current !== keyAtSave);
        if (!silent)
          toast({
            title: 'Trip Saved!',
            description: 'Your trip has been saved successfully.',
          });
      }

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
      // Edited while saving: save those edits too.
      if (autoSaveEnabled && savedKeyRef.current !== null && contentKeyRef.current !== savedKeyRef.current) {
        scheduleAutoSave();
      }
    }
  };
  saveRef.current = saveTripInternal;

  const saveTrip = (silent = false) => saveTripInternal(silent);

  const loadTrip = useCallback(
    (trip: Trip) => {
      state.setTripData({
        title: trip.title,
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
      setCurrentTripId(trip.id);
      setShowLoadDialog(false);
      toast({
        title: 'Trip Loaded',
        description: `${trip.title} has been loaded successfully.`,
      });
    },
    [toast, state.setTripData, state.setWaypoints, state.setRouteData, state.setDayPlans],
  );

  const startNewTrip = useCallback(() => {
    if (hasUnsavedChanges && currentTripId) {
      const confirmed = window.confirm(
        'You have unsaved changes. Are you sure you want to start a new trip?',
      );
      if (!confirmed) return;
    }

    state.setTripData({ ...DEFAULT_TRIP_DATA });
    state.setWaypoints([]);
    state.setRouteData({});
    state.setDayPlans([]);
    setCurrentTripId(null);
    savedKeyRef.current = null;
    setHasUnsavedChanges(false);
    toast({
      title: 'New Trip Started',
      description: 'Ready to plan your new adventure!',
    });
  }, [hasUnsavedChanges, currentTripId, toast, state]);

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
    startNewTrip,
    exportTrip,
  };
}

export type TripPersistence = ReturnType<typeof useTripPersistence>;
