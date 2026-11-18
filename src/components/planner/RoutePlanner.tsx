import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { 
  MapPin, 
  Plus, 
  GripVertical, 
  Trash2, 
  Navigation,
  Fuel,
  Utensils,
  Filter,
  LocateFixed,
  Loader2
} from 'lucide-react';
import { locateErrorMessage, locateOrWhy } from '@/lib/planner/locate';
import MapPickerModal from './MapPickerModal';
import PlacesAutocomplete from './PlacesAutocomplete';
import { ForYouPicks } from '@/components/home/ForYouRow';
import { isValidCoordinate, isMapboxConfigured } from '@/config/mapbox';
import { searchPlaces } from '@/lib/mapbox/geocoding';
import { getRouteOptions } from '@/lib/mapbox/directions';
import { hoursMinutes, isHillRoute, ridingMinutes } from '@/lib/planner/ridingTime';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import type { Waypoint, RouteData } from '@/types';

export interface RouteChoice {
  /** Recommended route first, then Mapbox alternatives (only without intermediate stops). */
  options: RouteData[];
  selectedIndex: number;
}

interface RoutePlannerProps {
  onRouteChange: (waypoints: Waypoint[], routeData: RouteData, choice?: RouteChoice) => void;
  initialWaypoints?: Waypoint[];
  /** Which of the route options to use; changing it switches the active route. */
  selectedRouteIndex?: number;
}

const LOCATION_COLORS = {
  start: 'bg-travel-success',
  end: 'bg-destructive',
  waypoint: 'bg-travel-info'
} as const;

// Route planner - uses Mapbox APIs for geocoding and driving directions
const RoutePlanner: React.FC<RoutePlannerProps> = ({ onRouteChange, initialWaypoints, selectedRouteIndex }) => {
  const { toast } = useToast();
  const geocodeRequestRef = useRef<Record<string, number>>({});
  // The waypoints array last sent to the parent. When the parent passes that same
  // array back it's our own change echoing, not a new one, so the sync skips it.
  const sentRef = useRef<Waypoint[] | null>(null);
  // Debounce timer for route calculation
  const routeCalcTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [waypoints, setWaypoints] = useState<Waypoint[]>(
    initialWaypoints && initialWaypoints.length > 0 
      ? initialWaypoints 
      : [
          { id: 'start', name: '', lat: 0, lng: 0, type: 'start' },
          { id: 'end', name: '', lat: 0, lng: 0, type: 'end' }
        ]
  );
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [locatingStart, setLocatingStart] = useState(false);
  /** The stop whose search box is open; a placed stop otherwise shows its name as text. */
  const [editingWaypointId, setEditingWaypointId] = useState<string | null>(null);
  const [activeWaypoint, setActiveWaypoint] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ fuel: false, food: false });
  const [routeData, setRouteData] = useState<RouteData>({});
  const [routeOptions, setRouteOptions] = useState<RouteData[]>([]);
  const [nearbyPOIs, setNearbyPOIs] = useState<any[]>([]);
  const [resolvingWaypointId, setResolvingWaypointId] = useState<string | null>(null);

  const hasValidCoordinates = useCallback((waypoint: Waypoint) => waypoint.lat !== 0 && waypoint.lng !== 0, []);

  const geocodeLocation = useCallback(async (
    query: string,
    waypointId: string,
    options?: { placeId?: string; silent?: boolean; preferPlaceId?: boolean }
  ) => {
    if (!query.trim()) return false;

    const requestId = Date.now();
    geocodeRequestRef.current[waypointId] = requestId;
    setResolvingWaypointId(waypointId);

    try {
      const results = await searchPlaces(query, { limit: 1 });

      if (geocodeRequestRef.current[waypointId] !== requestId) {
        setResolvingWaypointId((c) => (c === waypointId ? null : c));
        return false;
      }

      if (results.length > 0) {
        const r = results[0];
        setWaypoints((prev) =>
          prev.map((wp) =>
            wp.id === waypointId
              ? {
                  ...wp,
                  name: options?.preferPlaceId ? (r.address || wp.name) : wp.name,
                  lat: r.lat,
                  lng: r.lng,
                  address: r.address || wp.address || query,
                  placeId: r.id,
                }
              : wp
          )
        );

        if (!options?.silent) {
          toast({ title: 'Location Found', description: `Found: ${r.address}` });
        }
        setResolvingWaypointId((c) => (c === waypointId ? null : c));
        return true;
      }

      if (!options?.silent) {
        toast({
          title: 'Coordinates unavailable',
          description: "We couldn't find coordinates for that location yet. Pick a suggestion or use the map picker.",
          variant: 'destructive',
        });
      }
      setResolvingWaypointId((c) => (c === waypointId ? null : c));
      return false;
    } catch (error) {
      console.warn('[RoutePlanner] Geocoding error:', error);
      if (!options?.silent) {
        toast({
          title: 'Geocoding failed',
          description: "We couldn't fetch coordinates for this location. Please try again or use the map picker.",
          variant: 'destructive',
        });
      }
      setResolvingWaypointId((c) => (c === waypointId ? null : c));
      return false;
    }
  }, [toast]);

  const resolveTypedLocation = useCallback(async (waypoint: Waypoint) => {
    const query = waypoint.name.trim();

    if (!query) {
      setWaypoints(prev => prev.map(wp =>
        wp.id === waypoint.id
          ? { ...wp, lat: 0, lng: 0, address: undefined, placeId: undefined }
          : wp
      ));
      return;
    }

    await geocodeLocation(query, waypoint.id, {
      placeId: waypoint.placeId,
      preferPlaceId: Boolean(waypoint.placeId),
    });
  }, [geocodeLocation]);

  const handleWaypointInputChange = useCallback((waypointId: string, newName: string) => {
    setWaypoints(prev => prev.map(wp => {
      if (wp.id !== waypointId) return wp;
      if (!newName.trim()) {
        return { ...wp, name: newName, lat: 0, lng: 0, address: undefined, placeId: undefined };
      }

      // Any edit away from the placed name drops the old coordinates (stops
      // from a template have no address, so compare with the name too).
      const locationChanged = newName.trim() !== (wp.address ?? wp.name).trim();

      return {
        ...wp,
        name: newName,
        ...(locationChanged ? { lat: 0, lng: 0, placeId: undefined } : {})
      };
    }));
  }, []);

  const handleManualResolve = useCallback((waypoint: Waypoint) => {
    void resolveTypedLocation(waypoint);
  }, [resolveTypedLocation]);

  const handleManualKeyDown = useCallback((event: React.KeyboardEvent, waypoint: Waypoint) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void resolveTypedLocation(waypoint);
    }
  }, [resolveTypedLocation]);

  const calculateRoute = async () => {
    const validWaypoints = waypoints.filter(hasValidCoordinates);

    if (validWaypoints.length < 2) {
      setRouteData({});
      return;
    }

    const start = validWaypoints.find(wp => wp.type === 'start');
    const end = validWaypoints.find(wp => wp.type === 'end');
    const intermediatePoints = validWaypoints.filter(wp => wp.type === 'waypoint');

    if (!start || !end) {
      toast({
        title: 'Missing Locations',
        description: 'Please add both start and end locations',
        variant: 'destructive'
      });
      return;
    }

    if (start.lat === 0 || start.lng === 0 || end.lat === 0 || end.lng === 0) {
      return;
    }

    try {
      const coordsInOrder: [number, number][] = [start, ...intermediatePoints, end].map(
        (wp) => [wp.lng, wp.lat]
      );

      const options = await getRouteOptions(coordsInOrder);
      const calculated = options[0];

      if (!calculated) {
        throw new Error('Unable to find driving directions between these locations.');
      }

      setRouteOptions(options);
      setRouteData(calculated);
      sentRef.current = waypoints;
      onRouteChange(waypoints, calculated, { options, selectedIndex: 0 });

      // Same riding time as the trip summary: hill routes get the 1.5× buffer.
      const hill = isHillRoute(validWaypoints);
      toast({
        title: 'Route Calculated',
        description: `${calculated.distance!.toFixed(0)} km · about ${hoursMinutes(
          ridingMinutes(calculated.duration!, hill)
        )} riding${hill ? ' (hill roads)' : ''}${
          options.length > 1 ? ` · ${options.length - 1} alternative${options.length > 2 ? 's' : ''} to compare` : ''
        }`,
      });
    } catch (error) {
      console.error('[RoutePlanner] Route calculation error:', error);
      setRouteData({});
      setRouteOptions([]);
      toast({
        title: 'Route Error',
        description:
          error instanceof Error
            ? error.message
            : 'Failed to calculate route. Please try different locations.',
        variant: 'destructive',
      });
    }
  };

  const addWaypoint = () => {
    const newWaypoint: Waypoint = {
      id: `waypoint-${Date.now()}`,
      name: '',
      lat: 0,
      lng: 0,
      type: 'waypoint'
    };

    setWaypoints(prev => {
      const endIndex = prev.findIndex(wp => wp.type === 'end');
      const newWaypoints = [...prev];
      newWaypoints.splice(endIndex, 0, newWaypoint);
      return newWaypoints;
    });
  };

  const removeWaypoint = (id: string) => {
    setWaypoints(prev => prev.filter(wp => wp.id !== id));
  };

  const openMapPicker = (waypointId: string) => {
    setActiveWaypoint(waypointId);
    setShowMapPicker(true);
  };

  /** Sets the start to where the rider is now. */
  const useMyLocationAsStart = async () => {
    setLocatingStart(true);
    const r = await locateOrWhy();
    setLocatingStart(false);
    if ('reason' in r) {
      toast({ title: "Couldn't find you", description: locateErrorMessage(r.reason), variant: 'destructive' });
      return;
    }
    const { name, lat, lng, address } = r.here;
    setWaypoints(prev => prev.map(wp => (wp.type === 'start' ? { ...wp, name, address, lat, lng, placeId: undefined } : wp)));
    setEditingWaypointId(id => (waypoints.find(wp => wp.type === 'start')?.id === id ? null : id));
  };

  const handleMapPickerSelect = (lat: number, lng: number, address: string) => {
    if (activeWaypoint) {
      setWaypoints(prev => prev.map(wp => 
        wp.id === activeWaypoint 
          ? { ...wp, lat, lng, address, name: address }
          : wp
      ));
    }
    setShowMapPicker(false);
    setActiveWaypoint(null);
  };

  const handleDragEnd = (result: any) => {
    if (!result.destination || result.destination.index === result.source.index) return;

    // Don't allow reordering start/end waypoints
    const sourceWaypoint = waypoints[result.source.index];
    const destIndex = result.destination.index;
    
    if (sourceWaypoint.type === 'start' || sourceWaypoint.type === 'end') return;
    if (destIndex === 0 || destIndex === waypoints.length - 1) return;

    const reorderedWaypoints = Array.from(waypoints);
    const [removed] = reorderedWaypoints.splice(result.source.index, 1);
    reorderedWaypoints.splice(result.destination.index, 0, removed);

    setWaypoints(reorderedWaypoints);
  };

  const searchNearbyPOIs = async () => {
    if (!routeData.coordinates || routeData.coordinates.length < 2 || (!filters.fuel && !filters.food)) {
      setNearbyPOIs([]);
      return;
    }

    try {
      // Pick 3 representative points along the route: start, middle, and end
      const sampleCoords = [
        routeData.coordinates[0],
        routeData.coordinates[Math.floor(routeData.coordinates.length / 2)],
        routeData.coordinates[routeData.coordinates.length - 1],
      ];

      const queries: string[] = [];
      if (filters.fuel) queries.push('fuel station');
      if (filters.food) queries.push('restaurant');

      const allPOIs: any[] = [];

      for (const coord of sampleCoords) {
        for (const q of queries) {
          const results = await searchPlaces(q, {
            proximity: [coord.lng, coord.lat],
            limit: 3,
          });

          results.forEach((r) => {
            allPOIs.push({
              id: r.id,
              name: r.name,
              type: q.includes('fuel') ? 'fuel' : 'food',
              lat: r.lat,
              lng: r.lng,
              address: r.address,
              isOpen: true,
            });
          });
        }
      }

      // Remove duplicates and limit results
      const uniquePOIs = allPOIs.filter(
        (poi, index, self) => self.findIndex((p) => p.id === poi.id) === index
      ).slice(0, 8);

      setNearbyPOIs(uniquePOIs);
    } catch (error) {
      console.error('[RoutePlanner] POI search error:', error);
      setNearbyPOIs([]);
    }
  };

  const addPOIAsWaypoint = (poi: any) => {
    const newWaypoint: Waypoint = {
      id: `poi-${poi.id}`,
      name: poi.name,
      lat: poi.lat,
      lng: poi.lng,
      type: 'waypoint'
    };

    setWaypoints(prev => {
      const endIndex = prev.findIndex(wp => wp.type === 'end');
      const newWaypoints = [...prev];
      newWaypoints.splice(endIndex, 0, newWaypoint);
      return newWaypoints;
    });

    toast({
      title: "Stop Added",
      description: `${poi.name} has been added to your route`,
    });
  };

  // Sync with parent waypoints when they change externally (e.g., from map picker)
  useEffect(() => {
    // Skip our own change coming back; apply anything else (prefill, map picker, co-pilot).
    if (initialWaypoints === sentRef.current) return;

    if (initialWaypoints && initialWaypoints.length > 0) {
      const isDifferent = JSON.stringify(initialWaypoints) !== JSON.stringify(waypoints);
      if (isDifferent) {
        setWaypoints(initialWaypoints);
      }
    }
  }, [initialWaypoints]);

  // Switch the active route when the parent picks a different option.
  useEffect(() => {
    if (selectedRouteIndex == null) return;
    const option = routeOptions[selectedRouteIndex];
    if (!option || option === routeData) return;
    setRouteData(option);
    sentRef.current = waypoints;
    onRouteChange(waypoints, option, { options: routeOptions, selectedIndex: selectedRouteIndex });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- react only to a new selection
  }, [selectedRouteIndex]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (routeCalcTimerRef.current) clearTimeout(routeCalcTimerRef.current);
    };
  }, []);

  // Recalculate route when waypoints change (debounced), and always notify parent of name changes
  useEffect(() => {
    const validWaypoints = waypoints.filter(hasValidCoordinates);

    // Always propagate waypoint data to parent for permit detection, mountain buffer, etc.
    sentRef.current = waypoints;
    onRouteChange(waypoints, routeData);

    if (validWaypoints.length >= 2) {
      // Debounce route calculation to avoid hammering the API
      if (routeCalcTimerRef.current) clearTimeout(routeCalcTimerRef.current);
      routeCalcTimerRef.current = setTimeout(() => {
        calculateRoute();
      }, 600);
    }
  }, [waypoints]);

  // Search POIs when filters change
  useEffect(() => {
    if (filters.fuel || filters.food) {
      searchNearbyPOIs();
    } else {
      setNearbyPOIs([]);
    }
  }, [filters, routeData]);

  return (
    <div className="space-y-4">
      {/* Quick Action Buttons */}
      <div className="flex flex-wrap items-center gap-2 p-3 bg-primary/5 rounded-lg border border-primary/10">
        <div className="min-w-[10rem] flex-1">
          <p className="text-sm font-medium mb-1">Quick Start</p>
          <p className="text-xs text-muted-foreground">Add destinations using search or map picker below</p>
        </div>
        <Button
          variant={showFilters ? "default" : "outline"}
          size="sm"
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter className="h-4 w-4 mr-2" />
          Find POIs
        </Button>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="flex gap-2 p-3 bg-muted/50 rounded-lg">
          <span className="text-sm font-medium self-center">Show:</span>
          <Button
            variant={filters.fuel ? "default" : "outline"}
            size="sm"
            onClick={() => setFilters(prev => ({ ...prev, fuel: !prev.fuel }))}
          >
            <Fuel className="h-4 w-4 mr-2" />
            Fuel Stations
          </Button>
          <Button
            variant={filters.food ? "default" : "outline"}
            size="sm"
            onClick={() => setFilters(prev => ({ ...prev, food: !prev.food }))}
          >
            <Utensils className="h-4 w-4 mr-2" />
            Restaurants
          </Button>
        </div>
      )}

      {/* Route Summary */}
      {routeData.distance && (
        <Card>
          <CardContent className="p-4">
            <div className="flex justify-between items-center text-sm">
              <div className="flex items-center space-x-4">
                <div className="flex items-center">
                  <Navigation className="h-4 w-4 mr-1 text-muted-foreground" />
                  <span>{routeData.distance?.toFixed(0)} km</span>
                </div>
                <div className="flex items-center">
                  <span>{hoursMinutes(ridingMinutes(routeData.duration || 0, isHillRoute(waypoints)))}</span>
                </div>
              </div>
              <Badge variant="secondary">{waypoints.filter(wp => wp.type === 'waypoint').length} stops</Badge>
            </div>
          </CardContent>
        </Card>
      )}


      {/* Empty State Helper */}
      {waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0).length === 0 && (
        <Card className="border-dashed">
          <CardContent className="p-6 text-center">
            <MapPin className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
            <h3 className="font-medium mb-2">No destinations added yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Start by adding your starting and ending locations using the search fields below, or click "Pick" to select locations on a map.
            </p>
            {/* Same as choosing the place in the destination box. */}
            <ForYouPicks
              onPick={({ name, lat, lng }) =>
                setWaypoints(prev => prev.map(wp =>
                  wp.type === 'end' ? { ...wp, name, address: name, lat, lng, placeId: undefined } : wp
                ))
              }
            />
          </CardContent>
        </Card>
      )}

      {/* Waypoints */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="waypoints">
          {(provided) => (
            <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-3">
                  {waypoints.map((waypoint, index) => (
                <Draggable 
                  key={waypoint.id} 
                  draggableId={waypoint.id} 
                  index={index}
                  isDragDisabled={waypoint.type === 'start' || waypoint.type === 'end'}
                >
                  {(provided, snapshot) => (
                    <Card 
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      className={`group hover:border-primary/20 transition-colors ${
                        snapshot.isDragging ? 'shadow-lg rotate-2' : ''
                      } ${waypoint.type === 'start' || waypoint.type === 'end' ? 'border-primary/40' : ''}`}
                    >
                      <CardContent className="p-3 sm:p-4">
                        <div className="flex items-center gap-2 sm:gap-3">
                          {waypoint.type === 'waypoint' && (
                            <div {...provided.dragHandleProps} className="shrink-0">
                              <GripVertical className="h-4 w-4 text-muted-foreground cursor-move hover:text-primary transition-colors" />
                            </div>
                          )}
                          
                           <div className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs font-bold text-primary-foreground ${LOCATION_COLORS[waypoint.type]}`}>
                            {waypoint.type === 'start' ? 'S' : 
                             waypoint.type === 'end' ? 'E' : 
                             String.fromCharCode(65 + waypoints.filter((wp, i) => i < index && wp.type === 'waypoint').length)}
                          </div>
                          
                           <div className="flex-1 min-w-0 relative">
                             {hasValidCoordinates(waypoint) && waypoint.name.trim() && editingWaypointId !== waypoint.id && resolvingWaypointId !== waypoint.id ? (
                               // Placed: the full name as wrapping text. Tap to change it.
                               (() => {
                                 const primary = waypoint.name.split(',')[0].trim();
                                 const full = waypoint.address || waypoint.name;
                                 const rest = full.startsWith(primary) ? full.slice(primary.length).replace(/^,\s*/, '') : full;
                                 return (
                                   <button
                                     type="button"
                                     onClick={() => setEditingWaypointId(waypoint.id)}
                                     className="block w-full rounded-md px-2 py-1 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                     aria-label={`${primary}. Tap to change this stop`}
                                   >
                                     <span className="block break-words text-sm font-medium leading-snug">{primary}</span>
                                     {rest && <span className="mt-0.5 block break-words text-xs leading-snug text-muted-foreground">{rest}</span>}
                                   </button>
                                 );
                               })()
                             ) : (
                             <>
                             <PlacesAutocomplete
                               value={waypoint.name}
                                 onChange={(newName) => handleWaypointInputChange(waypoint.id, newName)}
                               onPlaceSelect={(place) => {
                                 // Validate coordinates before updating waypoint
                                 if (!isValidCoordinate(place.lat, place.lng)) {
                                   console.warn('Place selected with invalid coordinates:', place);
                                   toast({
                                     title: 'Location Error',
                                     description: 'Could not get valid coordinates for this place. Try selecting it again or use the map picker.',
                                     variant: 'destructive',
                                   });
                                   return;
                                 }
                                 // PlacesAutocomplete already resolved geometry (with fallback)
                                 // so we can trust place.lat/lng directly
                                 setWaypoints(prev => prev.map(wp => 
                                   wp.id === waypoint.id 
                                     ? { ...wp, name: place.address, lat: place.lat, lng: place.lng, address: place.address, placeId: place.placeId }
                                     : wp
                                 ));
                               }}
                                onManualResolve={() => handleManualResolve(waypoint)}
                                placeholder={
                                  waypoint.type === 'start' ? 'Starting location (e.g., Delhi)' :
                                  waypoint.type === 'end' ? 'End location (e.g., Shillong)' :
                                  'Stop location'
                                }
                                className="border-0 bg-transparent focus:bg-background transition-colors pr-7"
                                 isGeocoding={resolvingWaypointId === waypoint.id}
                                 autoFocus={editingWaypointId === waypoint.id}
                                 onBlurDone={() => setEditingWaypointId((id) => (id === waypoint.id ? null : id))}
                              />

                              {waypoint.name.trim() && !hasValidCoordinates(waypoint) && (
                                <div className="mt-2 flex items-center gap-2 px-3">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleManualResolve(waypoint)}
                                    onKeyDown={(event) => handleManualKeyDown(event, waypoint)}
                                    disabled={resolvingWaypointId === waypoint.id}
                                  >
                                    {resolvingWaypointId === waypoint.id ? 'Resolving…' : 'Use typed location'}
                                  </Button>
                                  <span className="text-xs text-muted-foreground">
                                    Press Enter or resolve this text if suggestions don’t appear.
                                  </span>
                                </div>
                              )}
                             
                             {/* Location status indicator */}
                             <div className="absolute right-3 top-5 -translate-y-1/2">
                                 {resolvingWaypointId === waypoint.id ? (
                                  <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
                                 ) : hasValidCoordinates(waypoint) ? (
                                  <div className="w-2 h-2 bg-travel-success rounded-full"></div>
                               ) : waypoint.name.trim() ? (
                                  <div className="w-2 h-2 bg-travel-warning rounded-full animate-pulse"></div>
                               ) : (
                                  <div className="w-2 h-2 bg-muted-foreground/30 rounded-full"></div>
                               )}
                             </div>
                             
                             </>
                             )}
                           </div>
                          
                          {/* Stacked on phones, so the name keeps the width. */}
                          <div className="flex shrink-0 flex-col items-center gap-1 sm:flex-row">
                          {waypoint.type === 'start' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={useMyLocationAsStart}
                              disabled={locatingStart}
                              className="h-10 w-10 p-0 sm:h-8 sm:w-8 text-primary hover:text-primary/80 hover:bg-primary/10"
                              title="Start from my current location"
                              aria-label="Start from my current location"
                            >
                              {locatingStart ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openMapPicker(waypoint.id)}
                            className="h-10 w-10 p-0 desk:h-8 desk:w-auto desk:px-3 text-primary hover:text-primary/80 hover:bg-primary/10"
                            title="Pick location on map"
                            aria-label="Pick location on map"
                          >
                            <MapPin className="h-4 w-4 sm:mr-1" />
                            <span className="text-xs hidden sm:inline">Pick</span>
                          </Button>
                          
                          {waypoint.type === 'waypoint' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeWaypoint(waypoint.id)}
                              className="h-8 w-8 p-0 [@media(hover:hover)]:sm:opacity-0 [@media(hover:hover)]:sm:group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive/80"
                              aria-label="Remove stop"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      {/* Add Waypoint Button */}
      <Button
        onClick={addWaypoint}
        variant="outline"
        className="w-full h-16 border-dashed"
      >
        <Plus className="h-5 w-5 mr-2" />
        Add Stop ({waypoints.filter(wp => wp.type === 'waypoint').length}/10)
      </Button>

      {/* Nearby POIs */}
      {nearbyPOIs.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h3 className="font-medium mb-3">Places Along Route</h3>
            <div className="space-y-2">
              {nearbyPOIs.map((poi) => (
                <div key={poi.id} className="flex items-center justify-between p-2 rounded border hover:border-primary/40 transition-colors">
                  <div className="flex items-center space-x-3">
                    {poi.type === 'fuel' ? (
                      <Fuel className="h-4 w-4 text-travel-info" />
                    ) : (
                      <Utensils className="h-4 w-4 text-travel-warning" />
                    )}
                    <div>
                      <p className="font-medium text-sm">{poi.name}</p>
                      <div className="flex items-center gap-2">
                        <p className="text-xs text-muted-foreground">
                          {poi.distance} km away
                        </p>
                        {poi.rating && (
                          <p className="text-xs">⭐ {poi.rating}</p>
                        )}
                        {poi.isOpen !== undefined && (
                          <Badge variant={poi.isOpen ? "default" : "secondary"} className="text-xs">
                            {poi.isOpen ? "Open" : "Closed"}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => addPOIAsWaypoint(poi)}
                  >
                    Add Stop
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Map Picker Modal */}
      {showMapPicker && (
          <MapPickerModal
            open={showMapPicker}
            onClose={() => setShowMapPicker(false)}
            onSelect={handleMapPickerSelect}
            target={waypoints.find(wp => wp.id === activeWaypoint)?.type}
            initialCenter={(() => {
              const wp = waypoints.find(w => w.id === activeWaypoint);
              return wp && hasValidCoordinates(wp) ? { lat: wp.lat, lng: wp.lng } : undefined;
            })()}
        />
      )}
    </div>
  );
};

export default RoutePlanner;