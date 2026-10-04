import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useTrips } from "@/hooks/useTrips";
import { useItineraryStore } from "@/store/itineraryStore";
import { supabase } from "@/integrations/supabase/client";
import { streamAIItinerary } from "@/lib/streamAIItinerary";
import { searchPlaces } from "@/lib/mapbox/geocoding";
import { detectPermitStates } from "@/components/northeast/PermitGate";
import type { Waypoint, RouteData } from "@/types";

/* ------------------------------------------------------------------ */
/*  Default values                                                     */
/* ------------------------------------------------------------------ */

const DEFAULT_TRIP_DATA = {
  title: "My India Adventure",
  description: "",
  startLocation: "",
  endLocation: "",
  startDate: "",
  endDate: "",
  travelers: 2,
  budget: 50000,
  vehicleType: "car",
  fuelType: "petrol",
  mileage: 15,
  fuelPrice: 110,
};

export type TripData = typeof DEFAULT_TRIP_DATA;

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */

export function useTripPlanner() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const { createTrip, updateTrip, trips, loading: tripsLoading } = useTrips();
  const { currentItinerary, updateWaypoints, saveItinerary } = useItineraryStore();

  /* ---- core state ------------------------------------------------ */
  const [user, setUser] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [currentTripId, setCurrentTripId] = useState<string | null>(null);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [optimizing, setOptimizing] = useState(false);

  /* ---- AI state -------------------------------------------------- */
  const [generatingItinerary, setGeneratingItinerary] = useState(false);
  const [generatingRecommendations, setGeneratingRecommendations] = useState(false);
  const [generatingBudget, setGeneratingBudget] = useState(false);
  const [aiItinerary, setAiItinerary] = useState<any>(null);
  const [aiRecommendations, setAiRecommendations] = useState<any>(null);
  const [aiBudget, setAiBudget] = useState<any>(null);

  /* ---- trip data ------------------------------------------------- */
  const [tripData, setTripData] = useState<TripData>({ ...DEFAULT_TRIP_DATA });
  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
  const [routeData, setRouteData] = useState<RouteData>({});
  const [dayPlans, setDayPlans] = useState<any[]>([]);

  /* ---- map interaction ------------------------------------------- */
  const [showPOIs, setShowPOIs] = useState(false);
  const [poiFilters, setPoiFilters] = useState({ fuel: false, food: false });
  const [bikerMapMode, setBikerMapMode] = useState(false);
  const [isPickerMode, setIsPickerMode] = useState(false);
  const [pickingFor, setPickingFor] = useState<'start' | 'end' | 'waypoint' | null>(null);

  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  /* ---- derived values ------------------------------------------- */
  const permitStates = useMemo(() => {
    const names = waypoints.map(wp => wp.name + " " + (wp.address || ""));
    return detectPermitStates(names);
  }, [waypoints]);

  const isHillRoute = useMemo(() => {
    const hillKeywords = ["pass", "valley", "tawang", "sela", "shillong", "cherrapunji", "ziro", "kohima", "aizawl", "gangtok", "darjeeling", "sikkim", "arunachal", "nagaland", "meghalaya", "mizoram", "manipur", "tripura"];
    const routeText = waypoints.map(wp => wp.name.toLowerCase() + " " + (wp.address || "").toLowerCase()).join(" ");
    return hillKeywords.some(kw => routeText.includes(kw));
  }, [waypoints]);

  const adjustedDuration = useMemo(() => {
    if (!routeData.duration) return null;
    return isHillRoute ? routeData.duration * 1.5 : routeData.duration;
  }, [routeData.duration, isHillRoute]);

  const hasValidCoordinates = useCallback(
    (waypoint: Waypoint) => waypoint.lat !== 0 && waypoint.lng !== 0,
    []
  );

  const unresolvedWaypoints = useMemo(
    () => waypoints.filter(wp => wp.name.trim() && !hasValidCoordinates(wp)),
    [waypoints, hasValidCoordinates]
  );

  const validWaypointCount = useMemo(
    () => waypoints.filter(hasValidCoordinates).length,
    [waypoints, hasValidCoordinates]
  );

  const canOptimizeRoute = useMemo(() => {
    const hasStart = waypoints.some(wp => wp.type === 'start' && hasValidCoordinates(wp));
    const hasEnd = waypoints.some(wp => wp.type === 'end' && hasValidCoordinates(wp));
    return unresolvedWaypoints.length === 0 && validWaypointCount >= 3 && hasStart && hasEnd;
  }, [waypoints, unresolvedWaypoints.length, validWaypointCount, hasValidCoordinates]);

  const calculateFuelCost = useCallback(() => {
    const totalDistance = routeData.distance || 0;
    if (!tripData.mileage || tripData.mileage <= 0) return 0;
    const fuelNeeded = totalDistance / tripData.mileage;
    return Math.round(fuelNeeded * tripData.fuelPrice);
  }, [routeData.distance, tripData.mileage, tripData.fuelPrice]);

  /* ================================================================ */
  /*  Effects                                                          */
  /* ================================================================ */

  // Auth listener
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    getUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Pre-fill from festival link (Northeast Cultural Map)
  useEffect(() => {
    const festival = searchParams.get('festival');
    if (!festival) return;

    const lat = parseFloat(searchParams.get('lat') || '0');
    const lng = parseFloat(searchParams.get('lng') || '0');
    const state = searchParams.get('state') || '';
    const startMonth = parseInt(searchParams.get('startMonth') || '0');
    const startDay = parseInt(searchParams.get('startDay') || '1');
    const endMonth = parseInt(searchParams.get('endMonth') || '0');
    const endDay = parseInt(searchParams.get('endDay') || '1');

    const now = new Date();
    let year = now.getFullYear();
    const festStart = new Date(year, startMonth - 1, startDay);
    if (festStart < now) year += 1;

    const start = new Date(year, startMonth - 1, startDay);
    const end = new Date(year, endMonth - 1, endDay);
    const pad = (n: number) => String(n).padStart(2, '0');
    const fmtDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    setTripData(prev => ({
      ...prev,
      title: `${festival} Trip`,
      endLocation: `${festival}, ${state}`,
      startDate: fmtDate(start),
      endDate: fmtDate(end),
    }));

    setWaypoints(prev => {
      const existing = prev.length > 0 ? prev : [
        { id: 'start', name: '', lat: 0, lng: 0, type: 'start' as const },
        { id: 'end', name: '', lat: 0, lng: 0, type: 'end' as const },
      ];
      return existing.map(wp =>
        wp.type === 'end' ? { ...wp, name: `${festival}, ${state}`, lat, lng } : wp
      );
    });

    setSearchParams({}, { replace: true });

    toast({
      title: `🎉 ${festival}`,
      description: `Trip pre-filled for ${fmtDate(start)} → ${fmtDate(end)} in ${state}. Set your starting point and plan your route!`,
    });
  }, []); // Run once on mount

  // Pre-fill from Hero search card
  useEffect(() => {
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const date = searchParams.get('date');
    const travelers = searchParams.get('travelers');

    if (!from && !to) return;

    setTripData(prev => ({
      ...prev,
      startLocation: from || prev.startLocation,
      endLocation: to || prev.endLocation,
      startDate: date || prev.startDate,
      travelers: travelers ? parseInt(travelers.replace('+', '')) || prev.travelers : prev.travelers,
    }));

    setWaypoints(prev => {
      const existing = prev.length > 0 ? prev : [
        { id: 'start', name: '', lat: 0, lng: 0, type: 'start' as const },
        { id: 'end', name: '', lat: 0, lng: 0, type: 'end' as const },
      ];
      return existing.map(wp => {
        if (wp.type === 'start' && from) return { ...wp, name: from };
        if (wp.type === 'end' && to) return { ...wp, name: to };
        return wp;
      });
    });

    setSearchParams({}, { replace: true });
  }, []);

  /* ---- auto-save ------------------------------------------------ */
  const triggerAutoSave = useCallback(() => {
    if (!autoSaveEnabled || !user || !currentTripId || saving) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      if (hasUnsavedChanges && waypoints.length >= 2) {
        saveTrip(true);
      }
    }, 3000);
  }, [autoSaveEnabled, user, currentTripId, saving, hasUnsavedChanges, waypoints.length]);

  useEffect(() => {
    if (currentTripId) {
      setHasUnsavedChanges(true);
      triggerAutoSave();
    }
  }, [tripData, waypoints, routeData, dayPlans, currentTripId, triggerAutoSave]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  /* ================================================================ */
  /*  Handlers                                                         */
  /* ================================================================ */

  const handleRouteChange = useCallback((newWaypoints: Waypoint[], newRouteData: RouteData) => {
    setWaypoints(newWaypoints);
    setRouteData(newRouteData);
    updateWaypoints(newWaypoints.map((wp, index) => ({
      id: wp.id,
      name: wp.name,
      lat: wp.lat,
      lng: wp.lng,
      type: wp.type,
      order: index
    })));
  }, [updateWaypoints]);

  const handleMapLocationSelect = useCallback((lat: number, lng: number, address: string) => {
    if (!pickingFor) return;

    const locationLabel = pickingFor === 'start' ? 'Starting' : pickingFor === 'end' ? 'Ending' : 'Stop';

    setWaypoints(prev => {
      let updated = [...prev];

      if (pickingFor === 'start' || pickingFor === 'end') {
        const existingIndex = updated.findIndex(wp => wp.type === pickingFor);

        if (existingIndex !== -1) {
          updated[existingIndex] = {
            ...updated[existingIndex],
            name: address,
            lat,
            lng,
            address
          };
        } else {
          const newWaypoint: Waypoint = {
            id: pickingFor,
            name: address,
            lat,
            lng,
            type: pickingFor,
            address
          };

          if (pickingFor === 'start') {
            updated.unshift(newWaypoint);
          } else {
            updated.push(newWaypoint);
          }
        }
      } else {
        const newWaypoint: Waypoint = {
          id: Date.now().toString(),
          name: address,
          lat,
          lng,
          type: 'waypoint',
          address
        };

        const endIndex = updated.findIndex(wp => wp.type === 'end');
        if (endIndex !== -1) {
          updated.splice(endIndex, 0, newWaypoint);
        } else {
          updated.push(newWaypoint);
        }
      }

      return updated;
    });

    setIsPickerMode(false);
    setPickingFor(null);

    toast({
      title: "✓ Location Selected",
      description: `${locationLabel} location: ${address.length > 50 ? address.substring(0, 50) + '...' : address}`,
    });
  }, [pickingFor, toast]);

  const enablePickerMode = useCallback((type: 'start' | 'end' | 'waypoint') => {
    setIsPickerMode(true);
    setPickingFor(type);
    toast({
      title: "Pick on Map",
      description: `Click anywhere on the map to select ${type === 'start' ? 'start' : type === 'end' ? 'end' : 'a stop'} location`,
    });
  }, [toast]);

  const cancelPicker = useCallback(() => {
    setIsPickerMode(false);
    setPickingFor(null);
  }, []);

  const handleWaypointDrag = useCallback((waypointId: string, lat: number, lng: number) => {
    setWaypoints(prev => prev.map(wp =>
      wp.id === waypointId
        ? { ...wp, lat, lng }
        : wp
    ));
  }, []);

  const addRecommendationAsWaypoint = useCallback(async (rec: any) => {
    const query = `${rec.name}, ${rec.location}, ${rec.state}`;
    toast({ title: '📍 Adding to route...', description: query });

    try {
      const results = await searchPlaces(query, { limit: 1 });
      const lat = results[0]?.lat || 0;
      const lng = results[0]?.lng || 0;

      const newWp: Waypoint = {
        id: Date.now().toString(),
        name: rec.name,
        lat,
        lng,
        type: 'waypoint',
        address: results[0]?.address || query,
      };

      setWaypoints(prev => {
        const endIdx = prev.findIndex(wp => wp.type === 'end');
        const updated = [...prev];
        if (endIdx !== -1) {
          updated.splice(endIdx, 0, newWp);
        } else {
          updated.push(newWp);
        }
        return updated;
      });

      toast({ title: '✅ Added to route', description: `${rec.name} added as a waypoint` });
    } catch {
      toast({ title: 'Could not geocode', description: 'Add the location manually.', variant: 'destructive' });
    }
  }, [toast]);

  /* ---- validation ------------------------------------------------ */
  const validateTripData = useCallback(() => {
    const errors: string[] = [];
    if (!tripData.title.trim()) errors.push("Trip title is required");
    if (waypoints.length < 2) errors.push("Please add at least start and end locations");
    if (tripData.startDate && tripData.endDate) {
      if (new Date(tripData.startDate) > new Date(tripData.endDate)) {
        errors.push("End date must be after start date");
      }
    }
    if (tripData.budget && tripData.budget < 0) errors.push("Budget cannot be negative");
    if (tripData.travelers < 1) errors.push("At least 1 traveler is required");
    if (tripData.mileage <= 0) errors.push("Vehicle mileage must be greater than 0");
    return errors;
  }, [tripData, waypoints]);

  /* ---- CRUD operations ------------------------------------------ */
  const saveTrip = async (silent = false) => {
    if (!user) {
      if (!silent) {
        toast({
          title: "Authentication Required",
          description: "Please sign in to save your trip. Redirecting to auth page...",
          variant: "destructive"
        });
        window.location.href = '/auth';
      }
      return;
    }

    const validationErrors = validateTripData();
    if (validationErrors.length > 0 && !silent) {
      toast({ title: "Validation Error", description: validationErrors[0], variant: "destructive" });
      return;
    }
    if (validationErrors.length > 0 && silent) return;

    setSaving(true);
    try {
      const tripToSave = {
        title: tripData.title.trim(),
        description: tripData.description?.trim() || '',
        start_location: waypoints.find(w => w.type === 'start')?.name || tripData.startLocation,
        end_location: waypoints.find(w => w.type === 'end')?.name || tripData.endLocation,
        start_date: tripData.startDate || null,
        end_date: tripData.endDate || null,
        travelers: tripData.travelers || 1,
        budget: tripData.budget || 0,
        vehicle_type: tripData.vehicleType || 'car',
        fuel_type: tripData.fuelType || 'petrol',
        mileage: tripData.mileage || 15,
        fuel_price: tripData.fuelPrice || 110,
        total_distance: routeData.distance || 0,
        estimated_fuel_cost: calculateFuelCost(),
        status: 'draft',
        is_public: false,
        trip_data: {
          waypoints: waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0),
          routeData: routeData,
          dayPlans: dayPlans || []
        }
      };

      let savedTrip;
      if (currentTripId) {
        savedTrip = await updateTrip(currentTripId, tripToSave);
        setHasUnsavedChanges(false);
        if (!silent) toast({ title: "Trip Updated!", description: "Your trip has been updated successfully." });
      } else {
        savedTrip = await createTrip(tripToSave);
        setCurrentTripId(savedTrip.id);
        setHasUnsavedChanges(false);
        if (!silent) toast({ title: "Trip Saved!", description: "Your trip has been saved successfully." });
      }

      const { setCurrentItinerary } = useItineraryStore.getState();
      setCurrentItinerary({
        id: savedTrip.id,
        title: tripData.title,
        waypoints: waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0).map((wp, index) => ({
          id: wp.id,
          name: wp.name,
          lat: wp.lat,
          lng: wp.lng,
          type: wp.type,
          order: index
        })),
        days: dayPlans || [],
        routeData: routeData,
        createdAt: savedTrip.created_at || new Date().toISOString(),
        updatedAt: savedTrip.updated_at || new Date().toISOString(),
        isPublic: false
      });
      saveItinerary();
    } catch (error) {
      console.error('Error saving trip:', error);
      if (!silent) {
        toast({
          title: "Save Failed",
          description: error instanceof Error ? error.message : "Failed to save trip. Please try again.",
          variant: "destructive"
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const loadTrip = useCallback((trip: any) => {
    setTripData({
      title: trip.title,
      description: trip.description || "",
      startLocation: trip.start_location,
      endLocation: trip.end_location,
      startDate: trip.start_date || "",
      endDate: trip.end_date || "",
      travelers: trip.travelers,
      budget: trip.budget || 50000,
      vehicleType: trip.vehicle_type || "car",
      fuelType: trip.fuel_type || "petrol",
      mileage: trip.mileage || 15,
      fuelPrice: trip.fuel_price || 110
    });

    if (trip.trip_data) {
      if (trip.trip_data.waypoints) setWaypoints(trip.trip_data.waypoints);
      if (trip.trip_data.routeData) setRouteData(trip.trip_data.routeData);
      if (trip.trip_data.dayPlans) setDayPlans(trip.trip_data.dayPlans);
    }

    setCurrentTripId(trip.id);
    setShowLoadDialog(false);
    toast({ title: "Trip Loaded", description: `${trip.title} has been loaded successfully.` });
  }, [toast]);

  const startNewTrip = useCallback(() => {
    if (hasUnsavedChanges && currentTripId) {
      const confirmed = window.confirm("You have unsaved changes. Are you sure you want to start a new trip?");
      if (!confirmed) return;
    }

    setTripData({ ...DEFAULT_TRIP_DATA });
    setWaypoints([]);
    setRouteData({});
    setDayPlans([]);
    setCurrentTripId(null);
    setHasUnsavedChanges(false);
    toast({ title: "New Trip Started", description: "Ready to plan your new adventure!" });
  }, [hasUnsavedChanges, currentTripId, toast]);

  const shareTrip = useCallback(async () => {
    if (!currentTripId) {
      toast({ title: "Save Trip First", description: "Please save your trip before sharing", variant: "destructive" });
      return;
    }

    const shareUrl = `${window.location.origin}/trip/${currentTripId}`;

    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ title: "Link Copied!", description: "Trip share link has been copied to clipboard." });
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = shareUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      toast({ title: "Link Copied!", description: "Trip share link has been copied to clipboard." });
    }
  }, [currentTripId, toast]);

  const exportTrip = useCallback(() => {
    if (waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0).length < 2) {
      toast({ title: "No Route to Export", description: "Please plan a route before exporting", variant: "destructive" });
      return;
    }

    const tripDetails = {
      ...tripData,
      waypoints: waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0),
      routeData,
      dayPlans,
      fuelCost: calculateFuelCost(),
      totalDistance: routeData.distance || 0,
      exportedAt: new Date().toISOString()
    };

    const dataStr = JSON.stringify(tripDetails, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${tripData.title.replace(/[^a-zA-Z0-9]/g, '_')}_trip_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({ title: "Trip Exported!", description: "Your trip has been exported as JSON file." });
  }, [waypoints, tripData, routeData, dayPlans, calculateFuelCost, toast]);

  /* ---- AI features ---------------------------------------------- */
  const optimizeRoute = useCallback(async () => {
    if (unresolvedWaypoints.length > 0) {
      const pending = unresolvedWaypoints[0];
      toast({ title: "Coordinates required", description: `Add a confirmed map result for ${pending.name} before optimizing the route.`, variant: "destructive" });
      return;
    }

    const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
    if (validWaypoints.length < 3) {
      toast({ title: "More Waypoints Needed", description: "Add at least one intermediate stop to optimize the route", variant: "destructive" });
      return;
    }

    const hasStart = validWaypoints.some(wp => wp.type === 'start');
    const hasEnd = validWaypoints.some(wp => wp.type === 'end');
    if (!hasStart || !hasEnd) {
      toast({ title: "Route Incomplete", description: "Please set both start and end locations", variant: "destructive" });
      return;
    }

    setOptimizing(true);
    try {
      const { data, error } = await supabase.functions.invoke('optimize-route', {
        body: {
          waypoints: validWaypoints,
          preferences: {
            priority: 'distance',
            vehicleType: tripData.vehicleType,
            fuelType: tripData.fuelType
          }
        }
      });
      if (error) throw error;

      if (data?.optimized_waypoints) {
        setWaypoints(data.optimized_waypoints);
        toast({ title: "✨ Route Optimized!", description: data.reasoning || "Your route has been optimized for efficiency." });

        if (data.estimated_savings) {
          const { distance_percent, time_percent } = data.estimated_savings;
          setTimeout(() => {
            toast({ title: "Estimated Savings", description: `Distance: ${distance_percent}% shorter, Time: ${time_percent}% faster` });
          }, 1500);
        }
      }
    } catch (error) {
      console.error('Route optimization error:', error);
      toast({ title: "Optimization Failed", description: error instanceof Error ? error.message : "Failed to optimize route. Please try again.", variant: "destructive" });
    } finally {
      setOptimizing(false);
    }
  }, [unresolvedWaypoints, waypoints, tripData.vehicleType, tripData.fuelType, toast]);

  const handleOptimizeRouteClick = useCallback(() => {
    if (!canOptimizeRoute) {
      if (unresolvedWaypoints.length > 0) {
        const pendingNames = unresolvedWaypoints.slice(0, 2).map(wp => wp.name).join(', ');
        toast({
          title: "Confirm all stop coordinates",
          description: `Please select a map suggestion for ${pendingNames}${unresolvedWaypoints.length > 2 ? ' and the remaining stops' : ''} before using AI Optimize Route.`,
          variant: "destructive"
        });
        return;
      }
      toast({
        title: "More waypoints needed",
        description: "Add valid start, end, and at least one stop with coordinates to optimize the route.",
        variant: "destructive"
      });
      return;
    }
    void optimizeRoute();
  }, [canOptimizeRoute, unresolvedWaypoints, optimizeRoute, toast]);

  const generateAIItinerary = useCallback(async () => {
    if (waypoints.length < 2) {
      toast({ title: "Not enough waypoints", description: "Add at least start and end locations to generate an itinerary", variant: "destructive" });
      return;
    }
    if (!tripData.startDate || !tripData.endDate) {
      toast({ title: "Missing dates", description: "Please set start and end dates for your trip", variant: "destructive" });
      return;
    }

    setGeneratingItinerary(true);
    setAiItinerary({ days: [] });

    await streamAIItinerary(
      waypoints.map(wp => ({ id: wp.id, name: wp.name, address: wp.address, type: wp.type })),
      {
        start_date: tripData.startDate,
        end_date: tripData.endDate,
        budget: tripData.budget,
        travelers: tripData.travelers,
        vehicle_type: tripData.vehicleType,
      },
      {
        onPartial: (partial) => setAiItinerary({ ...partial }),
        onDone: (final) => {
          setAiItinerary(final);
          setGeneratingItinerary(false);
          toast({ title: "✨ Itinerary Generated!", description: `Created a ${final.days?.length || 0}-day detailed plan for your trip` });
        },
        onError: (err) => {
          console.error('Itinerary generation error:', err);
          setGeneratingItinerary(false);
          toast({ title: "Generation Failed", description: err.message || "Failed to generate itinerary", variant: "destructive" });
        },
      }
    );
  }, [waypoints, tripData, toast]);

  const getDestinationRecommendations = useCallback(async () => {
    setGeneratingRecommendations(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-recommend-destinations', {
        body: {
          preferences: {
            travelStyle: tripData.vehicleType,
            budget: tripData.budget,
            travelers: tripData.travelers,
            duration: tripData.startDate && tripData.endDate
              ? Math.ceil((new Date(tripData.endDate).getTime() - new Date(tripData.startDate).getTime()) / (1000 * 60 * 60 * 24))
              : undefined,
            vehicleType: tripData.vehicleType,
            interests: 'Northeast India unexplored hidden gems, biking, trekking, cultural heritage, tribal villages',
            season: tripData.startDate ? new Date(tripData.startDate).toLocaleString('en', { month: 'long' }) : undefined,
          }
        }
      });
      if (error) throw error;
      if (data) {
        setAiRecommendations(data);
        toast({ title: "✨ NE Recommendations Ready!", description: `Found ${data.recommendations?.length || 0} Northeast India destinations for you` });
      }
    } catch (error) {
      console.error('Recommendations error:', error);
      toast({ title: "Generation Failed", description: error instanceof Error ? error.message : "Failed to get recommendations", variant: "destructive" });
    } finally {
      setGeneratingRecommendations(false);
    }
  }, [tripData, toast]);

  const generateBudgetBreakdown = useCallback(async () => {
    if (waypoints.length < 1) {
      toast({ title: "No destinations", description: "Add at least one destination to generate a budget breakdown", variant: "destructive" });
      return;
    }

    setGeneratingBudget(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-budget-breakdown', {
        body: {
          waypoints: waypoints.map(wp => ({ id: wp.id, name: wp.name, address: wp.address })),
          tripData: {
            start_date: tripData.startDate,
            end_date: tripData.endDate,
            budget: tripData.budget,
            travelers: tripData.travelers,
            vehicle_type: tripData.vehicleType,
            fuel_type: tripData.fuelType,
            total_distance: routeData.distance,
            mileage: tripData.mileage
          }
        }
      });
      if (error) throw error;
      if (data) {
        setAiBudget(data);
        toast({ title: "✨ Budget Breakdown Ready!", description: `Total estimated: ₹${data.total_estimated_cost?.toLocaleString() || 0}` });
      }
    } catch (error) {
      console.error('Budget breakdown error:', error);
      toast({ title: "Generation Failed", description: error instanceof Error ? error.message : "Failed to generate budget breakdown", variant: "destructive" });
    } finally {
      setGeneratingBudget(false);
    }
  }, [waypoints, tripData, routeData.distance, toast]);

  /* ================================================================ */
  /*  Return                                                           */
  /* ================================================================ */

  return {
    // Core state
    user,
    saving,
    currentTripId,
    showLoadDialog,
    setShowLoadDialog,
    autoSaveEnabled,
    setAutoSaveEnabled,
    hasUnsavedChanges,
    optimizing,

    // Trip data
    tripData,
    setTripData,
    waypoints,
    setWaypoints,
    routeData,
    setRouteData,
    dayPlans,
    setDayPlans,

    // Map interaction
    showPOIs,
    setShowPOIs,
    poiFilters,
    setPoiFilters,
    bikerMapMode,
    setBikerMapMode,
    isPickerMode,
    pickingFor,

    // Derived values
    permitStates,
    isHillRoute,
    adjustedDuration,
    canOptimizeRoute,
    calculateFuelCost,
    trips,
    tripsLoading,

    // AI state
    generatingItinerary,
    generatingRecommendations,
    generatingBudget,
    aiItinerary,
    aiRecommendations,
    aiBudget,

    // Handlers
    handleRouteChange,
    handleMapLocationSelect,
    enablePickerMode,
    cancelPicker,
    handleWaypointDrag,
    addRecommendationAsWaypoint,
    saveTrip,
    loadTrip,
    startNewTrip,
    shareTrip,
    exportTrip,
    handleOptimizeRouteClick,
    generateAIItinerary,
    getDestinationRecommendations,
    generateBudgetBreakdown,
  };
}
