import { useState, useCallback, useEffect, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useTrips } from '@/hooks/useTrips';
import { useItineraryStore } from '@/store/itineraryStore';
import { useAuth } from '@/hooks/useAuth';
import type { TripState } from '@/hooks/useTripState';
import { DEFAULT_TRIP_DATA } from '@/types';
import type { Trip } from '@/types';

/* ------------------------------------------------------------------ */
/*  Trip persistence: save / load / delete / share / export +          */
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
    if (!state.tripData.title.trim()) errors.push('Trip title is required');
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
    if (state.tripData.travelers < 1)
      errors.push('At least 1 traveler is required');
    if (state.tripData.mileage <= 0)
      errors.push('Vehicle mileage must be greater than 0');
    return errors;
  }, [state.tripData, state.waypoints]);

  /* ---- auto-save ------------------------------------------------ */
  const triggerAutoSave = useCallback(() => {
    if (!autoSaveEnabled || !user || !currentTripId || saving) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      if (hasUnsavedChanges && state.waypoints.length >= 2) {
        // We call saveTrip with silent=true below; the function is declared later
        // but referenced via the stable ref pattern used by the orchestrator.
        saveTripInternal(true);
      }
    }, 3000);
  }, [autoSaveEnabled, user, currentTripId, saving, hasUnsavedChanges, state.waypoints.length]);

  useEffect(() => {
    if (currentTripId) {
      setHasUnsavedChanges(true);
      triggerAutoSave();
    }
  }, [state.tripData, state.waypoints, state.routeData, state.dayPlans, currentTripId, triggerAutoSave]);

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
    try {
      const tripToSave = {
        title: state.tripData.title.trim(),
        description: state.tripData.description?.trim() || '',
        start_location:
          state.waypoints.find(w => w.type === 'start')?.name ||
          state.tripData.startLocation,
        end_location:
          state.waypoints.find(w => w.type === 'end')?.name ||
          state.tripData.endLocation,
        start_date: state.tripData.startDate || null,
        end_date: state.tripData.endDate || null,
        travelers: state.tripData.travelers || 1,
        budget: state.tripData.budget || 0,
        vehicle_type: state.tripData.vehicleType || 'car',
        fuel_type: state.tripData.fuelType || 'petrol',
        mileage: state.tripData.mileage || 15,
        fuel_price: state.tripData.fuelPrice || 110,
        total_distance: state.routeData.distance || 0,
        estimated_fuel_cost: state.calculateFuelCost(),
        status: 'draft',
        is_public: false,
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
        setHasUnsavedChanges(false);
        if (!silent)
          toast({
            title: 'Trip Updated!',
            description: 'Your trip has been updated successfully.',
          });
      } else {
        savedTrip = await createTrip(tripToSave);
        setCurrentTripId(savedTrip.id);
        setHasUnsavedChanges(false);
        if (!silent)
          toast({
            title: 'Trip Saved!',
            description: 'Your trip has been saved successfully.',
          });
      }

      const { setCurrentItinerary } = useItineraryStore.getState();
      setCurrentItinerary({
        id: savedTrip.id,
        title: state.tripData.title,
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
    }
  };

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
        travelers: trip.travelers,
        budget: trip.budget || 50000,
        vehicleType: trip.vehicle_type || 'car',
        fuelType: trip.fuel_type || 'petrol',
        mileage: trip.mileage || 15,
        fuelPrice: trip.fuel_price || 110,
      });

      if (trip.trip_data) {
        if (trip.trip_data.waypoints) state.setWaypoints(trip.trip_data.waypoints);
        if (trip.trip_data.routeData) state.setRouteData(trip.trip_data.routeData);
        if (trip.trip_data.dayPlans) state.setDayPlans(trip.trip_data.dayPlans);
      }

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
    setHasUnsavedChanges(false);
    toast({
      title: 'New Trip Started',
      description: 'Ready to plan your new adventure!',
    });
  }, [hasUnsavedChanges, currentTripId, toast, state]);

  const shareTrip = useCallback(async () => {
    if (!currentTripId) {
      toast({
        title: 'Save Trip First',
        description: 'Please save your trip before sharing',
        variant: 'destructive',
      });
      return;
    }

    const shareUrl = `${window.location.origin}/trip/${currentTripId}`;

    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({
        title: 'Link Copied!',
        description: 'Trip share link has been copied to clipboard.',
      });
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = shareUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      toast({
        title: 'Link Copied!',
        description: 'Trip share link has been copied to clipboard.',
      });
    }
  }, [currentTripId, toast]);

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
    shareTrip,
    exportTrip,
  };
}

export type TripPersistence = ReturnType<typeof useTripPersistence>;
