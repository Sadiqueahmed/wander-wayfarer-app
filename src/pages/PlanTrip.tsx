import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RoutePlanner from "@/components/planner/RoutePlanner";
import DayByDay from "@/components/planner/DayByDay";
import MapCanvas from "@/components/planner/MapCanvas";
import CollaboratorsLayer from "@/components/planner/CollaboratorsLayer";
import InteractiveMap from "@/components/InteractiveMap";
import ExportDialog from "@/components/planner/ExportDialog";
import PermitGate, { detectPermitStates } from "@/components/northeast/PermitGate";
import RoadWatchDashboard from "@/components/northeast/RoadWatchDashboard";
import WeatherWidget from "@/components/planner/WeatherWidget";
import IncidentReporter from "@/components/northeast/IncidentReporter";
import SurvivalPDF from "@/components/northeast/SurvivalPDF";
import TransportRentals from "@/components/planner/TransportRentals";
import LocalPilotCard, { SAMPLE_PILOTS } from "@/components/northeast/LocalPilotCard";
import LocalPilotsSection from "@/components/northeast/LocalPilotsSection";
import CulturalSpotlight, { CULTURAL_SPOTS } from "@/components/northeast/CulturalSpotlight";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useTrips } from "@/hooks/useTrips";
import { useItineraryStore } from "@/store/itineraryStore";
import { geocodeAddress } from '@/lib/mapsService';
import { supabase } from "@/integrations/supabase/client";
import { streamAIItinerary } from "@/lib/streamAIItinerary";
import CoPilotPanel from "@/components/planner/CoPilotPanel";
import { aiItineraryToDays, splitDayPlan } from "@/lib/aiItineraryToDays";
import SEO from "@/components/SEO";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { 
  MapPin, 
  Plus, 
  Calendar, 
  Clock, 
  DollarSign, 
  Car, 
  Navigation,
  Settings,
  Save,
  Share,
  Download,
  Trash2,
  GripVertical,
  Sparkles,
  Fuel,
  Calculator,
  Route,
  Users,
  Heart,
  Star,
  FolderOpen,
  Play,
  Loader2,
  Bed,
  Utensils,
  Mountain,
  ShieldAlert,
  Gem,
  UserCheck,
  Bike,
} from "lucide-react";


interface Waypoint {
  id: string;
  placeId?: string;
  name: string;
  lat: number;
  lng: number;
  type: 'start' | 'end' | 'waypoint';
  address?: string;
}

interface RouteData {
  distance?: number;
  duration?: number;
  steps?: any[];
  coordinates?: { lat: number; lng: number }[];
}

// Trip planning component - no hardcoded API keys, all secure via edge functions
const PlanTrip = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const { createTrip, updateTrip, trips, loading: tripsLoading } = useTrips();
  const { currentItinerary, updateWaypoints, saveItinerary } = useItineraryStore();
  
  const [user, setUser] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [currentTripId, setCurrentTripId] = useState<string | null>(null);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [generatingItinerary, setGeneratingItinerary] = useState(false);
  const [generatingRecommendations, setGeneratingRecommendations] = useState(false);
  const [generatingBudget, setGeneratingBudget] = useState(false);
  const [aiItinerary, setAiItinerary] = useState<any>(null);
  const [importedDays, setImportedDays] = useState<any[] | null>(null);
  const [aiRecommendations, setAiRecommendations] = useState<any>(null);
  const [aiBudget, setAiBudget] = useState<any>(null);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  
  const [tripData, setTripData] = useState({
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
    fuelPrice: 110
  });

  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
  const [routeData, setRouteData] = useState<RouteData>({});
  const [dayPlans, setDayPlans] = useState<any[]>([]);
  const [showPOIs, setShowPOIs] = useState(false);
  const [poiFilters, setPoiFilters] = useState({ fuel: false, food: false });
  const [bikerMapMode, setBikerMapMode] = useState(false);
  const [isPickerMode, setIsPickerMode] = useState(false);
  const [pickingFor, setPickingFor] = useState<'start' | 'end' | 'waypoint' | null>(null);

  // Northeast-specific: detect permit requirements from waypoint names
  const permitStates = useMemo(() => {
    const names = waypoints.map(wp => wp.name + " " + (wp.address || ""));
    return detectPermitStates(names);
  }, [waypoints]);

  // Northeast-specific: check if route passes through hill terrain for Mountain Buffer
  const isHillRoute = useMemo(() => {
    const hillKeywords = ["pass", "valley", "tawang", "sela", "shillong", "cherrapunji", "ziro", "kohima", "aizawl", "gangtok", "darjeeling", "sikkim", "arunachal", "nagaland", "meghalaya", "mizoram", "manipur", "tripura"];
    const routeText = waypoints.map(wp => wp.name.toLowerCase() + " " + (wp.address || "").toLowerCase()).join(" ");
    return hillKeywords.some(kw => routeText.includes(kw));
  }, [waypoints]);

  // Mountain Buffer: 1.5x for hill routes
  const adjustedDuration = useMemo(() => {
    if (!routeData.duration) return null;
    return isHillRoute ? routeData.duration * 1.5 : routeData.duration;
  }, [routeData.duration, isHillRoute]);

  const hasValidCoordinates = useCallback((waypoint: Waypoint) => waypoint.lat !== 0 && waypoint.lng !== 0, []);

  const unresolvedWaypoints = useMemo(
    () => waypoints.filter((wp) => wp.name.trim() && !hasValidCoordinates(wp)),
    [waypoints, hasValidCoordinates]
  );

  const validWaypointCount = useMemo(
    () => waypoints.filter(hasValidCoordinates).length,
    [waypoints, hasValidCoordinates]
  );

  const canOptimizeRoute = useMemo(() => {
    const hasStart = waypoints.some((wp) => wp.type === 'start' && hasValidCoordinates(wp));
    const hasEnd = waypoints.some((wp) => wp.type === 'end' && hasValidCoordinates(wp));
    return unresolvedWaypoints.length === 0 && validWaypointCount >= 3 && hasStart && hasEnd;
  }, [waypoints, unresolvedWaypoints.length, validWaypointCount, hasValidCoordinates]);


  // Check authentication status
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    getUser();

    // Subscribe to auth changes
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

    // Calculate dates for this/next year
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

    // Clear params so refresh doesn't re-trigger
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

    // Also update waypoints with names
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

  // Open a saved trip from /plan?trip=<id> (e.g. from the profile page)
  const loadedFromUrlRef = useRef(false);
  useEffect(() => {
    const tripId = searchParams.get('trip');
    if (!tripId || loadedFromUrlRef.current) return;
    loadedFromUrlRef.current = true;

    (async () => {
      const { data, error } = await supabase
        .from('trips')
        .select('*')
        .eq('id', tripId)
        .maybeSingle();

      if (error || !data) {
        toast({
          title: "Trip not found",
          description: "We couldn't open that saved trip. It may have been deleted.",
          variant: "destructive",
        });
        return;
      }

      loadTrip(data);
    })();
  }, [searchParams]);




  const triggerAutoSave = useCallback(() => {
    if (!autoSaveEnabled || !user || !currentTripId || saving) return;
    
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      if (hasUnsavedChanges && waypoints.length >= 2) {
        saveTrip(true); // Silent save
      }
    }, 3000); // Auto-save after 3 seconds of inactivity
  }, [autoSaveEnabled, user, currentTripId, saving, hasUnsavedChanges, waypoints.length]);

  // Track changes for auto-save
  useEffect(() => {
    if (currentTripId) {
      setHasUnsavedChanges(true);
      triggerAutoSave();
    }
  }, [tripData, waypoints, routeData, dayPlans, currentTripId, triggerAutoSave]);

  // Cleanup auto-save timer
  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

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

  const handleMapLocationSelect = (lat: number, lng: number, address: string) => {
    if (!pickingFor) return;

    const locationLabel = pickingFor === 'start' ? 'Starting' : pickingFor === 'end' ? 'Ending' : 'Stop';

    setWaypoints(prev => {
      let updated = [...prev];
      
      if (pickingFor === 'start' || pickingFor === 'end') {
        // For start/end, find and update or create
        const existingIndex = updated.findIndex(wp => wp.type === pickingFor);
        
        if (existingIndex !== -1) {
          // Update existing
          updated[existingIndex] = {
            ...updated[existingIndex],
            name: address,
            lat,
            lng,
            address
          };
        } else {
          // Create new start/end waypoint
          const newWaypoint: Waypoint = {
            id: pickingFor,
            name: address,
            lat,
            lng,
            type: pickingFor,
            address
          };
          
          // Ensure proper order: start should be first, end should be last
          if (pickingFor === 'start') {
            updated.unshift(newWaypoint);
          } else {
            updated.push(newWaypoint);
          }
        }
      } else {
        // Add regular waypoint
        const newWaypoint: Waypoint = {
          id: Date.now().toString(),
          name: address,
          lat,
          lng,
          type: 'waypoint',
          address
        };
        
        // Insert before the end waypoint
        const endIndex = updated.findIndex(wp => wp.type === 'end');
        if (endIndex !== -1) {
          updated.splice(endIndex, 0, newWaypoint);
        } else {
          updated.push(newWaypoint);
        }
      }
      
      return updated;
    });

    // Exit picker mode
    setIsPickerMode(false);
    setPickingFor(null);

    toast({
      title: "✓ Location Selected",
      description: `${locationLabel} location: ${address.length > 50 ? address.substring(0, 50) + '...' : address}`,
    });
  };

  const enablePickerMode = (type: 'start' | 'end' | 'waypoint') => {
    setIsPickerMode(true);
    setPickingFor(type);
    toast({
      title: "Pick on Map",
      description: `Click anywhere on the map to select ${type === 'start' ? 'start' : type === 'end' ? 'end' : 'a stop'} location`,
    });
  };

  const calculateFuelCost = useCallback(() => {
    const totalDistance = routeData.distance || 0;
    if (!tripData.mileage || tripData.mileage <= 0) return 0;
    const fuelNeeded = totalDistance / tripData.mileage;
    return Math.round(fuelNeeded * tripData.fuelPrice);
  }, [routeData.distance, tripData.mileage, tripData.fuelPrice]);

  const addRecommendationAsWaypoint = useCallback(async (rec: any) => {
    const query = `${rec.name}, ${rec.location}, ${rec.state}`;
    toast({ title: '📍 Adding to route...', description: query });

    try {
      const [result] = await geocodeAddress(query);
      const lat = result?.lat || 0;
      const lng = result?.lng || 0;

      const newWp: Waypoint = {
        id: Date.now().toString(),
        name: rec.name,
        lat,
        lng,
        type: 'waypoint',
        address: result?.address || query,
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

  const validateTripData = useCallback(() => {
    const errors: string[] = [];
    
    if (!tripData.title.trim()) {
      errors.push("Trip title is required");
    }
    
    if (waypoints.length < 2) {
      errors.push("Please add at least start and end locations");
    }
    
    if (tripData.startDate && tripData.endDate) {
      const start = new Date(tripData.startDate);
      const end = new Date(tripData.endDate);
      if (start > end) {
        errors.push("End date must be after start date");
      }
    }
    
    if (tripData.budget && tripData.budget < 0) {
      errors.push("Budget cannot be negative");
    }
    
    if (tripData.travelers < 1) {
      errors.push("At least 1 traveler is required");
    }
    
    if (tripData.mileage <= 0) {
      errors.push("Vehicle mileage must be greater than 0");
    }
    
    return errors;
  }, [tripData, waypoints]);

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

    // Validate trip data
    const validationErrors = validateTripData();
    if (validationErrors.length > 0 && !silent) {
      toast({
        title: "Validation Error",
        description: validationErrors[0],
        variant: "destructive"
      });
      return;
    }
    
    if (validationErrors.length > 0 && silent) {
      return; // Skip silent save if validation fails
    }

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
        if (!silent) {
          toast({
            title: "Trip Updated!",
            description: "Your trip has been updated successfully.",
          });
        }
      } else {
        savedTrip = await createTrip(tripToSave);
        setCurrentTripId(savedTrip.id);
        setHasUnsavedChanges(false);
        if (!silent) {
          toast({
            title: "Trip Saved!",
            description: "Your trip has been saved successfully.",
          });
        }
      }
      
      // Update current itinerary in store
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
      
      // Save to store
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

  const loadTrip = (trip: any) => {
    setTripData({
      title: trip.title,
      description: trip.description || "",
      startLocation: trip.start_location,
      endLocation: trip.end_location,
      startDate: trip.start_date || "",
      endDate: trip.end_date || "",
      travelers: trip.travelers || 2,
      budget: trip.budget || 50000,
      vehicleType: trip.vehicle_type || "car",
      fuelType: trip.fuel_type || "petrol",
      mileage: trip.mileage || 15,
      fuelPrice: trip.fuel_price || 110
    });

    if (trip.trip_data) {
      if (trip.trip_data.waypoints) {
        setWaypoints(trip.trip_data.waypoints);
      }
      if (trip.trip_data.routeData) {
        setRouteData(trip.trip_data.routeData);
      }
      if (trip.trip_data.dayPlans) {
        setDayPlans(trip.trip_data.dayPlans);
      }
    }

    setCurrentTripId(trip.id);
    setShowLoadDialog(false);
    
    toast({
      title: "Trip Loaded",
      description: `${trip.title} has been loaded successfully.`,
    });
  };

  const startNewTrip = () => {
    if (hasUnsavedChanges && currentTripId) {
      const confirmed = window.confirm("You have unsaved changes. Are you sure you want to start a new trip?");
      if (!confirmed) return;
    }
    
    setTripData({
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
      fuelPrice: 110
    });
    setWaypoints([]);
    setRouteData({});
    setDayPlans([]);
    setCurrentTripId(null);
    setHasUnsavedChanges(false);
    toast({
      title: "New Trip Started",
      description: "Ready to plan your new adventure!",
    });
  };

  const shareTrip = async () => {
    if (!currentTripId) {
      toast({
        title: "Save Trip First",
        description: "Please save your trip before sharing",
        variant: "destructive"
      });
      return;
    }
    
    const shareUrl = `${window.location.origin}/trip/${currentTripId}`;
    
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({
        title: "Link Copied!",
        description: "Trip share link has been copied to clipboard.",
      });
    } catch (error) {
      // Fallback for browsers that don't support clipboard API
      const textArea = document.createElement('textarea');
      textArea.value = shareUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      
      toast({
        title: "Link Copied!",
        description: "Trip share link has been copied to clipboard.",
      });
    }
  };

  const exportTrip = () => {
    if (waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0).length < 2) {
      toast({
        title: "No Route to Export",
        description: "Please plan a route before exporting",
        variant: "destructive"
      });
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
    
    toast({
      title: "Trip Exported!",
      description: "Your trip has been exported as JSON file.",
    });
  };

  const optimizeRoute = async () => {
    if (unresolvedWaypoints.length > 0) {
      const pending = unresolvedWaypoints[0];
      toast({
        title: "Coordinates required",
        description: `Add a confirmed map result for ${pending.name} before optimizing the route.`,
        variant: "destructive"
      });
      return;
    }

    const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
    
    if (validWaypoints.length < 3) {
      toast({
        title: "More Waypoints Needed",
        description: "Add at least one intermediate stop to optimize the route",
        variant: "destructive"
      });
      return;
    }

    const hasStart = validWaypoints.some(wp => wp.type === 'start');
    const hasEnd = validWaypoints.some(wp => wp.type === 'end');
    
    if (!hasStart || !hasEnd) {
      toast({
        title: "Route Incomplete",
        description: "Please set both start and end locations",
        variant: "destructive"
      });
      return;
    }

    setOptimizing(true);
    try {
      const { data, error } = await supabase.functions.invoke('optimize-route', {
        body: {
          waypoints: validWaypoints,
          preferences: {
            priority: 'distance', // Can be expanded: 'distance', 'time', 'fuel'
            vehicleType: tripData.vehicleType,
            fuelType: tripData.fuelType
          }
        }
      });

      if (error) throw error;

      if (data?.optimized_waypoints) {
        setWaypoints(data.optimized_waypoints);
        
        toast({
          title: "✨ Route Optimized!",
          description: data.reasoning || "Your route has been optimized for efficiency.",
        });

        // Show estimated savings if available
        if (data.estimated_savings) {
          const { distance_percent, time_percent } = data.estimated_savings;
          setTimeout(() => {
            toast({
              title: "Estimated Savings",
              description: `Distance: ${distance_percent}% shorter, Time: ${time_percent}% faster`,
            });
          }, 1500);
        }
      }
    } catch (error) {
      console.error('Route optimization error:', error);
      toast({
        title: "Optimization Failed",
        description: error instanceof Error ? error.message : "Failed to optimize route. Please try again.",
        variant: "destructive"
      });
    } finally {
      setOptimizing(false);
    }
  };

  const handleOptimizeRouteClick = () => {
    if (!canOptimizeRoute) {
      if (unresolvedWaypoints.length > 0) {
        const pendingNames = unresolvedWaypoints.slice(0, 2).map((wp) => wp.name).join(', ');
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
  };

  const generateAIItinerary = async () => {
    if (waypoints.length < 2) {
      toast({
        title: "Not enough waypoints",
        description: "Add at least start and end locations to generate an itinerary",
        variant: "destructive"
      });
      return;
    }

    if (!tripData.startDate || !tripData.endDate) {
      toast({
        title: "Missing dates",
        description: "Please set start and end dates for your trip",
        variant: "destructive"
      });
      return;
    }

    setGeneratingItinerary(true);
    setAiItinerary({ days: [] });

    await streamAIItinerary(
      waypoints.map(wp => ({
        id: wp.id,
        name: wp.name,
        address: wp.address,
        type: wp.type,
      })),
      {
        start_date: tripData.startDate,
        end_date: tripData.endDate,
        budget: tripData.budget,
        travelers: tripData.travelers,
        vehicle_type: tripData.vehicleType,
        fuel_type: tripData.fuelType,
        mileage: tripData.mileage,
      },
      {
        onPartial: (partial) => {
          setAiItinerary({ ...partial });
        },
        onDone: (final) => {
          setAiItinerary(final);
          setGeneratingItinerary(false);
          toast({
            title: "✨ Itinerary Generated!",
            description: `Created a ${final.days?.length || 0}-day detailed plan for your trip`,
          });
        },
        onError: (err) => {
          console.error('Itinerary generation error:', err);
          setGeneratingItinerary(false);
          toast({
            title: "Generation Failed",
            description: err.message || "Failed to generate itinerary",
            variant: "destructive",
          });
        },
      },
      {
        distanceKm: routeData.distance,
        durationMin: adjustedDuration ?? routeData.duration,
        isHillRoute,
        legs: (routeData.steps || []).map((leg: any, i: number) => ({
          from: waypoints[i]?.name,
          to: waypoints[i + 1]?.name,
          distanceKm: (leg?.distanceMeters ?? leg?.distance?.value ?? 0) / 1000,
          durationMin: (parseFloat(String(leg?.duration ?? leg?.duration?.value ?? 0)) || 0) / 60,
        })),
      }
    );
  };


  const getDestinationRecommendations = async () => {
    setGeneratingRecommendations(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('ai-recommend-destinations', {
        body: { 
          preferences: {
            travelStyle: tripData.vehicleType,
            budget: tripData.budget,
            travelers: tripData.travelers,
            duration: tripData.startDate && tripData.endDate ? 
              Math.ceil((new Date(tripData.endDate).getTime() - new Date(tripData.startDate).getTime()) / (1000 * 60 * 60 * 24)) : 
              undefined,
            vehicleType: tripData.vehicleType,
            interests: 'Northeast India unexplored hidden gems, biking, trekking, cultural heritage, tribal villages',
            season: tripData.startDate ? new Date(tripData.startDate).toLocaleString('en', { month: 'long' }) : undefined,
          }
        }
      });

      if (error) throw error;

      if (data) {
        setAiRecommendations(data);
        toast({
          title: "✨ NE Recommendations Ready!",
          description: `Found ${data.recommendations?.length || 0} Northeast India destinations for you`,
        });
      }
    } catch (error) {
      console.error('Recommendations error:', error);
      toast({
        title: "Generation Failed",
        description: error instanceof Error ? error.message : "Failed to get recommendations",
        variant: "destructive"
      });
    } finally {
      setGeneratingRecommendations(false);
    }
  };

  const generateBudgetBreakdown = async () => {
    if (waypoints.length < 1) {
      toast({
        title: "No destinations",
        description: "Add at least one destination to generate a budget breakdown",
        variant: "destructive"
      });
      return;
    }

    setGeneratingBudget(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('ai-budget-breakdown', {
        body: { 
          waypoints: waypoints.map(wp => ({
            id: wp.id,
            name: wp.name,
            address: wp.address
          })),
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
        toast({
          title: "✨ Budget Breakdown Ready!",
          description: `Total estimated: ₹${data.total_estimated_cost?.toLocaleString() || 0}`,
        });
      }
    } catch (error) {
      console.error('Budget breakdown error:', error);
      toast({
        title: "Generation Failed",
        description: error instanceof Error ? error.message : "Failed to generate budget breakdown",
        variant: "destructive"
      });
    } finally {
      setGeneratingBudget(false);
    }
  };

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
          {/* Left Panel - Trip Settings (moved below main content on mobile) */}
          <div className="order-2 lg:order-1 lg:col-span-1 space-y-4 lg:space-y-6">
            {/* Trip Management */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <FolderOpen className="h-5 w-5 mr-2" />
                    Trip Management
                  </div>
                  {hasUnsavedChanges && currentTripId && (
                    <Badge variant="secondary" className="text-xs">
                      Unsaved
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {user && (
                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <Label htmlFor="auto-save" className="text-sm cursor-pointer">
                      Auto-save
                    </Label>
                    <Switch
                      id="auto-save"
                      checked={autoSaveEnabled}
                      onCheckedChange={setAutoSaveEnabled}
                    />
                  </div>
                )}
                <Button 
                  onClick={startNewTrip}
                  variant="outline"
                  className="w-full"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  New Trip
                </Button>
                
                <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="w-full">
                      <FolderOpen className="h-4 w-4 mr-2" />
                      Load Saved Trip
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-md">
                    <DialogHeader>
                      <DialogTitle>Load Saved Trip</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {tripsLoading ? (
                        <div className="flex items-center justify-center py-4">
                          <Loader2 className="h-6 w-6 animate-spin" />
                        </div>
                      ) : trips.length === 0 ? (
                        <p className="text-center text-muted-foreground py-4">
                          No saved trips found
                        </p>
                      ) : (
                        trips.map((trip) => (
                          <Card key={trip.id} className="cursor-pointer hover:border-primary/20 transition-colors">
                            <CardContent className="p-4" onClick={() => loadTrip(trip)}>
                              <div className="flex justify-between items-start">
                                <div>
                                  <h4 className="font-medium">{trip.title}</h4>
                                  <p className="text-sm text-muted-foreground">
                                    {trip.start_location} → {trip.end_location}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {new Date(trip.created_at).toLocaleDateString()}
                                  </p>
                                </div>
                                <Badge variant={trip.status === 'completed' ? 'default' : 'secondary'}>
                                  {trip.status}
                                </Badge>
                              </div>
                            </CardContent>
                          </Card>
                        ))
                      )}
                    </div>
                  </DialogContent>
                </Dialog>
                
                {currentTripId && (
                  <div className="text-xs text-center text-muted-foreground">
                    Current trip ID: {currentTripId.slice(0, 8)}...
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Settings className="h-5 w-5 mr-2" />
                  Trip Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Trip Title</label>
                  <Input
                    value={tripData.title}
                    onChange={(e) => setTripData({...tripData, title: e.target.value})}
                    placeholder="My Amazing Trip"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block">Description</label>
                  <Input
                    value={tripData.description}
                    onChange={(e) => setTripData({...tripData, description: e.target.value})}
                    placeholder="Brief description of your trip"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Start Date</label>
                    <Input
                      type="date"
                      value={tripData.startDate}
                      onChange={(e) => setTripData({...tripData, startDate: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block">End Date</label>
                    <Input
                      type="date"
                      value={tripData.endDate}
                      onChange={(e) => setTripData({...tripData, endDate: e.target.value})}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block">Budget (₹)</label>
                  <Input
                    type="number"
                    value={tripData.budget}
                    onChange={(e) => setTripData({...tripData, budget: Number(e.target.value)})}
                    placeholder="50000"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Travelers</label>
                    <Input
                      type="number"
                      min="1"
                      value={tripData.travelers}
                      onChange={(e) => setTripData({...tripData, travelers: Number(e.target.value)})}
                      placeholder="2"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block">Vehicle Type</label>
                    <Select value={tripData.vehicleType} onValueChange={(value) => setTripData({...tripData, vehicleType: value})}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="car">Car</SelectItem>
                        <SelectItem value="bike">Motorcycle</SelectItem>
                        <SelectItem value="bus">Bus</SelectItem>
                        <SelectItem value="suv">SUV</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Fuel Calculator */}
                <div className="border-t pt-4">
                  <h4 className="font-medium mb-3 flex items-center">
                    <Fuel className="h-4 w-4 mr-2" />
                    Fuel Calculator
                  </h4>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium mb-2 block">Fuel Type</label>
                      <Select value={tripData.fuelType} onValueChange={(value) => setTripData({...tripData, fuelType: value})}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="petrol">Petrol</SelectItem>
                          <SelectItem value="diesel">Diesel</SelectItem>
                          <SelectItem value="cng">CNG</SelectItem>
                          <SelectItem value="electric">Electric</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-2 block">Price/L (₹)</label>
                      <Input
                        type="number"
                        value={tripData.fuelPrice}
                        onChange={(e) => setTripData({...tripData, fuelPrice: Number(e.target.value)})}
                        className="text-sm"
                      />
                    </div>
                  </div>
                  
                  <div className="mt-3">
                    <label className="text-sm font-medium mb-2 block">Mileage (km/L)</label>
                    <Input
                      type="number"
                      value={tripData.mileage}
                      onChange={(e) => setTripData({...tripData, mileage: Number(e.target.value)})}
                      className="text-sm"
                    />
                  </div>
                  
                  <div className="mt-3 p-3 bg-muted rounded-lg">
                    <div className="flex items-center justify-between text-sm">
                      <span>Estimated Fuel Cost:</span>
                      <span className="font-bold text-primary">₹{calculateFuelCost().toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button 
                    onClick={handleOptimizeRouteClick}
                    disabled={optimizing || saving}
                    aria-disabled={!canOptimizeRoute}
                    className={`flex-1 gradient-hero text-white border-0 ${!canOptimizeRoute ? 'opacity-50 cursor-not-allowed' : ''}`}
                    title={!canOptimizeRoute ? "All selected stops need valid coordinates before optimization" : "AI-powered route optimization for efficiency"}
                  >
                    {optimizing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Optimizing...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 mr-2" />
                        AI Optimize Route
                      </>
                    )}
                  </Button>
                  <Button 
                    onClick={() => saveTrip(false)}
                    disabled={saving || waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0).length < 2}
                    variant="outline"
                    className={!user ? "cursor-not-allowed opacity-50" : ""}
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Trip Stats */}
            <Card>
              <CardHeader>
                <CardTitle>Trip Overview</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="border-b pb-2">
                    <div className="text-sm text-muted-foreground mb-1">Start Location</div>
                    <div className="text-sm font-medium">
                      {waypoints.find(wp => wp.type === 'start')?.name || 'Not set'}
                    </div>
                  </div>
                  <div className="border-b pb-2">
                    <div className="text-sm text-muted-foreground mb-1">End Location</div>
                    <div className="text-sm font-medium">
                      {waypoints.find(wp => wp.type === 'end')?.name || 'Not set'}
                    </div>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Distance</span>
                    <span className="font-medium">
                      {routeData.distance ? `${routeData.distance.toFixed(0)} km` : 'Not calculated'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Estimated Fuel</span>
                    <span className="font-medium">
                      {routeData.distance ? `₹${calculateFuelCost().toLocaleString()}` : '-'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Travel Time</span>
                    <div className="text-right">
                      <span className="font-medium">
                        {adjustedDuration ? `${Math.floor(adjustedDuration / 60)}h ${Math.floor(adjustedDuration % 60)}m` : 'Not calculated'}
                      </span>
                      {isHillRoute && adjustedDuration && (
                        <div className="flex items-center gap-1 text-xs text-travel-warning justify-end mt-0.5">
                          <Mountain className="h-3 w-3" />
                          1.5× Mountain Buffer
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Stop Points</span>
                    <span className="font-medium">{waypoints.filter(wp => wp.type === 'waypoint' && wp.lat !== 0).length}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Weather Widget — shows forecast for destination */}
            {(() => {
              const endWp = waypoints.find(wp => wp.type === 'end' && wp.lat !== 0);
              const startWp = waypoints.find(wp => wp.type === 'start' && wp.lat !== 0);
              const targetWp = endWp || startWp;
              return targetWp ? (
                <WeatherWidget
                  lat={targetWp.lat}
                  lng={targetWp.lng}
                  locationName={targetWp.name}
                />
              ) : null;
            })()}

            {/* Permit Gate — auto-appears when NE restricted states are detected */}
            {permitStates.length > 0 && (
              <PermitGate detectedStates={permitStates} />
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
                    tripTitle={tripData.title}
                    waypoints={waypoints}
                    tripData={{
                      startDate: tripData.startDate,
                      endDate: tripData.endDate,
                      travelers: tripData.travelers,
                      vehicleType: tripData.vehicleType,
                    }}
                    detectedStates={permitStates}
                  />
                </div>
              </CardContent>
            </Card>
          </div>


          {/* Center Panel - Trip Planner (shown first on mobile) */}
          <div className="order-1 lg:order-2 lg:col-span-2">
            <div className="flex flex-col gap-4 mb-6">
              <div className="flex justify-between items-center flex-wrap gap-3">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold">Bespoke Itinerary</h1>
                  <p className="text-muted-foreground">{tripData.title}</p>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => saveTrip(false)}
                    disabled={saving || waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0).length < 2}
                    className={!user ? "cursor-not-allowed opacity-50" : ""}
                  >
                    {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                    {saving ? 'Saving...' : !user ? 'Sign in to Save' : currentTripId ? 'Update' : 'Save'}
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={shareTrip}
                    disabled={!currentTripId}
                    className={!currentTripId ? "cursor-not-allowed opacity-50" : ""}
                  >
                    <Share className="h-4 w-4 mr-2" />
                    Share
                  </Button>
                  <ExportDialog
                    tripData={tripData}
                    waypoints={waypoints}
                    routeData={routeData}
                    dayPlans={dayPlans}
                    aiItinerary={aiItinerary}
                    aiBudget={aiBudget}
                    fuelCost={calculateFuelCost()}
                    disabled={waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0).length < 2}
                  />
                </div>
              </div>
              
              {/* Quick Stats Bar */}
              {waypoints.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-muted/50 rounded-lg ne-texture">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0).length}</div>
                    <div className="text-xs text-muted-foreground">Destinations</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{routeData.distance ? `${routeData.distance.toFixed(0)}` : '-'}</div>
                    <div className="text-xs text-muted-foreground">km Total</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">
                      {adjustedDuration ? `${Math.floor(adjustedDuration / 60)}` : '-'}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {isHillRoute ? "hrs (w/ buffer)" : "hours"}
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{routeData.distance ? (calculateFuelCost() >= 1000 ? `₹${(calculateFuelCost() / 1000).toFixed(1)}k` : `₹${calculateFuelCost()}`) : '-'}</div>
                    <div className="text-xs text-muted-foreground">Fuel Est.</div>
                  </div>
                </div>
              )}
            </div>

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
                      onRouteChange={handleRouteChange}
                      initialWaypoints={waypoints}
                    />
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="itinerary" className="space-y-4">
                <DayByDay 
                  waypoints={waypoints}
                  routeData={routeData}
                  onDaysChange={setDayPlans}
                />
              </TabsContent>

              <TabsContent value="ai-itinerary" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Sparkles className="h-5 w-5 mr-2" />
                      AI-Generated Itinerary
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      Let AI create a detailed day-by-day plan with activities, timings, and recommendations based on your route.
                    </p>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      onClick={generateAIItinerary} 
                      disabled={generatingItinerary || waypoints.length < 2 || !tripData.startDate || !tripData.endDate} 
                      className="w-full mb-4 gradient-hero text-white border-0"
                    >
                      {generatingItinerary ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Generating Smart Itinerary...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4 mr-2" />
                          Generate Smart Itinerary
                        </>
                      )}
                    </Button>
                    
                    {!tripData.startDate || !tripData.endDate ? (
                      <div className="p-4 bg-muted rounded-lg text-center text-sm text-muted-foreground">
                        Please set start and end dates in Trip Settings to generate an itinerary
                      </div>
                    ) : waypoints.length < 2 ? (
                      <div className="p-4 bg-muted rounded-lg text-center text-sm text-muted-foreground">
                        Add at least start and end locations to generate an itinerary
                      </div>
                    ) : null}
                    
                    {aiItinerary?.days?.length > 0 && (
                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" onClick={applyAIItineraryToDays}>
                            <Calendar className="h-4 w-4 mr-2" />
                            Use this itinerary
                          </Button>
                          <span className="text-xs text-muted-foreground self-center">
                            Copies these days into the editable Day by Day tab (exports & sharing included).
                          </span>
                        </div>

                        {aiItinerary.days.map((day: any, idx: number) => (
                          <Card key={idx}>
                            <CardHeader className="pb-3">
                              <CardTitle className="text-lg flex flex-wrap items-center gap-2">
                                <span>Day {day.day_number}: {day.location}</span>
                                {day.pace && (
                                  <Badge variant={day.pace === 'hard' ? 'destructive' : 'secondary'} className="capitalize">
                                    {day.pace} pace
                                  </Badge>
                                )}
                                {day.drive_distance_km ? (
                                  <Badge variant="outline">
                                    {Math.round(day.drive_distance_km)} km
                                    {day.drive_time_hours ? ` · ${Number(day.drive_time_hours).toFixed(1)}h` : ''}
                                  </Badge>
                                ) : null}
                              </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 text-sm">
                              <div><strong>Morning:</strong> {day.morning?.activity} {day.morning?.time ? `(${day.morning.time})` : ''}</div>
                              <div><strong>Afternoon:</strong> {day.afternoon?.activity} {day.afternoon?.time ? `(${day.afternoon.time})` : ''}</div>
                              <div><strong>Evening:</strong> {day.evening?.activity} {day.evening?.time ? `(${day.evening.time})` : ''}</div>
                              {day.food?.suggestion && (
                                <div className="flex items-start gap-2">
                                  <Utensils className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                                  <span>{day.food.suggestion}{day.food.estimated_cost ? ` — ₹${day.food.estimated_cost}` : ''}</span>
                                </div>
                              )}
                              {day.accommodation?.suggestion && (
                                <div className="flex items-start gap-2">
                                  <Bed className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                                  <span>{day.accommodation.suggestion}{day.accommodation.estimated_cost ? ` — ₹${day.accommodation.estimated_cost}` : ''}</span>
                                </div>
                              )}
                              {day.road_note && (
                                <div className="flex items-start gap-2">
                                  <Mountain className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                                  <span className="text-muted-foreground">{day.road_note}</span>
                                </div>
                              )}
                              {day.fuel_note && (
                                <div className="flex items-start gap-2">
                                  <Fuel className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                                  <span className="text-muted-foreground">{day.fuel_note}</span>
                                </div>
                              )}
                              {day.permit_note && (
                                <div className="flex items-start gap-2">
                                  <ShieldAlert className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                                  <span className="text-muted-foreground">{day.permit_note}</span>
                                </div>
                              )}
                              {day.connectivity_note && (
                                <div className="text-muted-foreground">📶 {day.connectivity_note}</div>
                              )}
                              {day.warning && (
                                <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive">
                                  ⚠️ {day.warning}
                                </div>
                              )}
                              {day.notes && <div className="text-muted-foreground">{day.notes}</div>}
                              {day.daily_total ? (
                                <div className="font-medium">Day total: ₹{Number(day.daily_total).toLocaleString('en-IN')}</div>
                              ) : null}
                            </CardContent>
                          </Card>
                        ))}

                        {aiItinerary.tips?.length > 0 && (
                          <Card>
                            <CardHeader className="pb-2">
                              <CardTitle className="text-base">Practical tips</CardTitle>
                            </CardHeader>
                            <CardContent>
                              <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
                                {aiItinerary.tips.map((t: string, i: number) => <li key={i}>{t}</li>)}
                              </ul>
                            </CardContent>
                          </Card>
                        )}
                      </div>
                    )}

                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="recommendations" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Star className="h-5 w-5 mr-2" />
                      AI Northeast India Recommendations
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      Discover unexplored Northeast India gems — personalized from our database of 50+ destinations plus AI-discovered hidden spots.
                    </p>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      onClick={getDestinationRecommendations} 
                      disabled={generatingRecommendations} 
                      className="w-full mb-4 gradient-hero text-white border-0"
                    >
                      {generatingRecommendations ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Discovering Northeast Gems...
                        </>
                      ) : (
                        <>
                          <Star className="h-4 w-4 mr-2" />
                          Get NE Recommendations
                        </>
                      )}
                    </Button>
                    {aiRecommendations?.recommendations && (
                      <div className="space-y-3">
                        {aiRecommendations.overall_tips && aiRecommendations.overall_tips.length > 0 && (
                          <Card className="bg-muted/50 border-dashed">
                            <CardContent className="p-4">
                              <h4 className="font-semibold text-sm mb-2">💡 Travel Tips</h4>
                              <ul className="text-sm text-muted-foreground space-y-1">
                                {aiRecommendations.overall_tips.map((tip: string, i: number) => (
                                  <li key={i}>• {tip}</li>
                                ))}
                              </ul>
                            </CardContent>
                          </Card>
                        )}
                        {aiRecommendations.recommendations.map((rec: any, idx: number) => (
                          <Card key={idx} className="hover:border-primary/40 transition-colors">
                            <CardContent className="p-4">
                              <div className="flex justify-between items-start mb-2">
                                <div className="flex items-center gap-2">
                                  <h4 className="font-semibold">{rec.name}</h4>
                                  {rec.discovery_status === 'hidden_gem' && (
                                    <Badge variant="secondary" className="text-xs bg-emerald-500/10 text-emerald-600">
                                      <Gem className="h-3 w-3 mr-1" />Hidden Gem
                                    </Badge>
                                  )}
                                  {rec.discovery_status === 'off_the_map' && (
                                    <Badge variant="secondary" className="text-xs bg-amber-500/10 text-amber-600">
                                      🗺️ Off the Map
                                    </Badge>
                                  )}
                                  {rec.permit_required && (
                                    <Badge variant="outline" className="text-xs">
                                      <ShieldAlert className="h-3 w-3 mr-1" />Permit
                                    </Badge>
                                  )}
                                </div>
                                <Badge className="gradient-hero text-white border-0">{rec.match_score}% Match</Badge>
                              </div>
                              <p className="text-sm text-muted-foreground mb-2">{rec.location}, {rec.state}</p>
                              <p className="text-sm mt-2">{rec.description}</p>
                              {rec.why_recommended && (
                                <p className="text-sm text-primary mt-2">💡 {rec.why_recommended}</p>
                              )}
                              <div className="flex items-center gap-3 mt-3 text-xs text-muted-foreground flex-wrap">
                                {rec.best_time_to_visit && <span>📅 {rec.best_time_to_visit}</span>}
                                {rec.estimated_cost_per_day && <span>💰 ₹{rec.estimated_cost_per_day}/day</span>}
                                {rec.best_for && rec.best_for.length > 0 && (
                                  <div className="flex gap-1">
                                    {rec.best_for.slice(0, 3).map((tag: string, i: number) => (
                                      <Badge key={i} variant="outline" className="text-xs">{tag}</Badge>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                className="mt-3 w-full border-primary/30 hover:bg-primary/10 text-primary"
                                onClick={() => addRecommendationAsWaypoint(rec)}
                              >
                                <Route className="h-4 w-4 mr-2" />
                                Plan this route
                              </Button>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="budget" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Calculator className="h-5 w-5 mr-2" />
                      AI Budget Breakdown
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      Get a detailed cost estimate for accommodation, food, fuel, and activities based on your trip details.
                    </p>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      onClick={generateBudgetBreakdown} 
                      disabled={generatingBudget || waypoints.length < 1} 
                      className="w-full mb-4 gradient-hero text-white border-0"
                    >
                      {generatingBudget ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Calculating Budget...
                        </>
                      ) : (
                        <>
                          <Calculator className="h-4 w-4 mr-2" />
                          Generate Budget Breakdown
                        </>
                      )}
                    </Button>
                    
                    {waypoints.length < 1 && (
                      <div className="p-4 bg-muted rounded-lg text-center text-sm text-muted-foreground">
                        Add destinations to generate a budget breakdown
                      </div>
                    )}
                    
                    {aiBudget && (
                      <div className="space-y-4">
                        <div className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg border border-primary/20">
                          <div className="text-3xl font-bold text-primary">₹{aiBudget.total_estimated_cost?.toLocaleString()}</div>
                          <div className="text-sm text-muted-foreground mt-1">Total Estimated Cost</div>
                        </div>
                        {aiBudget.categories && (
                          <div className="space-y-2">
                            <h4 className="font-medium text-sm mb-3">Category Breakdown</h4>
                            <div className="flex justify-between p-3 border-b hover:bg-muted/50 transition-colors rounded">
                              <span className="flex items-center gap-2"><Bed className="h-4 w-4" />Accommodation</span>
                              <span className="font-semibold">₹{aiBudget.categories.accommodation?.total?.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between p-3 border-b hover:bg-muted/50 transition-colors rounded">
                              <span className="flex items-center gap-2"><Utensils className="h-4 w-4" />Food</span>
                              <span className="font-semibold">₹{aiBudget.categories.food?.total?.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between p-3 border-b hover:bg-muted/50 transition-colors rounded">
                              <span className="flex items-center gap-2"><Fuel className="h-4 w-4" />Fuel</span>
                              <span className="font-semibold">₹{aiBudget.categories.fuel?.total?.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between p-3 hover:bg-muted/50 transition-colors rounded">
                              <span className="flex items-center gap-2"><Star className="h-4 w-4" />Activities</span>
                              <span className="font-semibold">₹{aiBudget.categories.activities?.total?.toLocaleString()}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="map" className="space-y-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <h3 className="text-lg font-semibold">Interactive Route Map</h3>
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Biker Mode toggle */}
                          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border bg-muted/50">
                            <Bike className="h-4 w-4 text-neon-orange" />
                            <Label className="text-xs font-medium cursor-pointer" htmlFor="plan-biker-mode">Biker</Label>
                            <Switch
                              id="plan-biker-mode"
                              checked={bikerMapMode}
                              onCheckedChange={setBikerMapMode}
                            />
                          </div>

                          {!bikerMapMode && (
                            <>
                              {!isPickerMode ? (
                                <>
                                  <Button
                                    variant="default"
                                    size="sm"
                                    onClick={() => enablePickerMode('waypoint')}
                                    className="gradient-hero text-white border-0"
                                  >
                                    <MapPin className="h-4 w-4 mr-1" />
                                    <span className="hidden sm:inline">Add Location on Map</span>
                                    <span className="sm:hidden">Add on Map</span>
                                  </Button>
                                  <Button
                                    variant={showPOIs ? "default" : "outline"}
                                    size="sm"
                                    onClick={() => setShowPOIs(!showPOIs)}
                                  >
                                    <MapPin className="h-4 w-4 mr-1" />
                                    <span className="hidden sm:inline">Points of Interest</span>
                                    <span className="sm:hidden">POIs</span>
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <div className="flex items-center gap-2 px-3 py-1 bg-primary/10 rounded-md text-xs sm:text-sm font-medium">
                                    Click map to select {pickingFor === 'start' ? 'start' : pickingFor === 'end' ? 'end' : 'stop'}
                                  </div>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setIsPickerMode(false);
                                      setPickingFor(null);
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      
                      {!bikerMapMode && isPickerMode && (
                      <div className="flex gap-2 p-3 bg-muted rounded-lg flex-wrap">
                          <span className="text-sm font-medium">Select type:</span>
                          <Button
                            variant={pickingFor === 'start' ? "default" : "outline"}
                            size="sm"
                            onClick={() => enablePickerMode('start')}
                          >
                            Start
                          </Button>
                          <Button
                            variant={pickingFor === 'waypoint' ? "default" : "outline"}
                            size="sm"
                            onClick={() => enablePickerMode('waypoint')}
                          >
                            Stop
                          </Button>
                          <Button
                            variant={pickingFor === 'end' ? "default" : "outline"}
                            size="sm"
                            onClick={() => enablePickerMode('end')}
                          >
                            End
                          </Button>
                        </div>
                      )}
                      
                      {!bikerMapMode && showPOIs && (
                        <div className="flex gap-2 p-3 bg-muted rounded-lg">
                          <span className="text-sm font-medium">Show:</span>
                          <Button
                            variant={poiFilters.fuel ? "default" : "outline"}
                            size="sm"
                            onClick={() => setPoiFilters(prev => ({ ...prev, fuel: !prev.fuel }))}
                          >
                            <Fuel className="h-4 w-4 mr-1" />
                            Fuel Stations
                          </Button>
                          <Button
                            variant={poiFilters.food ? "default" : "outline"}
                            size="sm"
                            onClick={() => setPoiFilters(prev => ({ ...prev, food: !prev.food }))}
                          >
                            Restaurants
                          </Button>
                        </div>
                      )}
                    </div>
                    
                    <div ref={mapContainerRef} className="relative h-[350px] sm:h-[450px] lg:h-[600px] overflow-hidden rounded-xl">
                      <CollaboratorsLayer tripKey={currentTripId} containerRef={mapContainerRef} />
                      {bikerMapMode ? (
                        <InteractiveMap
                          className="h-full w-full"
                          showSearch={true}
                          showControls={true}
                          initialCenter={{ lat: 26.0, lng: 92.5 }}
                          initialZoom={7}
                          waypoints={waypoints}
                        />
                      ) : (
                        <MapCanvas
                          waypoints={waypoints}
                          routeData={routeData}
                          isPickerMode={isPickerMode}
                          onWaypointDrag={(waypointId, lat, lng) => {
                            setWaypoints(prev => prev.map(wp => 
                              wp.id === waypointId 
                                ? { ...wp, lat, lng }
                                : wp
                            ));
                          }}
                          showPOIs={showPOIs}
                          poiFilters={poiFilters}
                          onLocationSelect={handleMapLocationSelect}
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Local Pilots Tab */}
              <TabsContent value="pilots" className="space-y-4">
                <LocalPilotsSection />
              </TabsContent>

              {/* Cultural Spotlights / Hidden Gems Tab */}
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

              {/* Transport & Rentals Tab */}
              <TabsContent value="transport" className="space-y-4">
                <TransportRentals />
              </TabsContent>

            </Tabs>
          </div>
        </div>
      </main>

      {/* Floating incident reporter */}
      <IncidentReporter currentLocation={waypoints.find(wp => wp.type === 'start')?.name} />

      <Footer />
    </div>
  );
};

export default PlanTrip;
