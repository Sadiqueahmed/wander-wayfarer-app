import { useState, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import { searchPlaces } from '@/lib/mapbox/geocoding';
import { useItineraryStore } from '@/store/itineraryStore';
import type { TripState } from '@/hooks/useTripState';
import type { Waypoint } from '@/types';

/* ------------------------------------------------------------------ */
/*  Map interaction: picker mode, POIs, biker mode, waypoint drag      */
/* ------------------------------------------------------------------ */

export function useMapInteraction(state: TripState) {
  const { toast } = useToast();
  const { updateWaypoints } = useItineraryStore();

  /* ---- local state ----------------------------------------------- */
  const [showPOIs, setShowPOIs] = useState(false);
  const [poiFilters, setPoiFilters] = useState({ fuel: false, food: false });
  const [bikerMapMode, setBikerMapMode] = useState(false);
  const [isPickerMode, setIsPickerMode] = useState(false);
  const [pickingFor, setPickingFor] = useState<'start' | 'end' | 'waypoint' | null>(null);

  /* ---- handlers -------------------------------------------------- */
  const handleRouteChange = useCallback(
    (
      newWaypoints: Waypoint[],
      newRouteData: import('@/types').RouteData,
      choice?: import('@/components/planner/RoutePlanner').RouteChoice,
    ) => {
      state.setWaypoints(newWaypoints);
      state.setRouteData(newRouteData);
      if (choice) {
        state.setRouteOptions(choice.options);
        state.setSelectedRouteIndex(choice.selectedIndex);
      }
      updateWaypoints(
        newWaypoints.map((wp, index) => ({
          id: wp.id,
          name: wp.name,
          lat: wp.lat,
          lng: wp.lng,
          type: wp.type,
          order: index,
        })),
      );
    },
    [state.setWaypoints, state.setRouteData, state.setRouteOptions, state.setSelectedRouteIndex, updateWaypoints],
  );

  const handleMapLocationSelect = useCallback(
    (lat: number, lng: number, address: string) => {
      if (!pickingFor) return;

      const locationLabel =
        pickingFor === 'start'
          ? 'Starting'
          : pickingFor === 'end'
            ? 'Ending'
            : 'Stop';

      state.setWaypoints(prev => {
        const updated = [...prev];

        if (pickingFor === 'start' || pickingFor === 'end') {
          const existingIndex = updated.findIndex(wp => wp.type === pickingFor);

          if (existingIndex !== -1) {
            updated[existingIndex] = {
              ...updated[existingIndex],
              name: address,
              lat,
              lng,
              address,
            };
          } else {
            const newWaypoint: Waypoint = {
              id: pickingFor,
              name: address,
              lat,
              lng,
              type: pickingFor,
              address,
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
            address,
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
        title: '✓ Location Selected',
        description: `${locationLabel} location: ${address.length > 50 ? address.substring(0, 50) + '...' : address}`,
      });
    },
    [pickingFor, toast, state.setWaypoints],
  );

  const enablePickerMode = useCallback(
    (type: 'start' | 'end' | 'waypoint') => {
      setIsPickerMode(true);
      setPickingFor(type);
      toast({
        title: 'Pick on Map',
        description: `Click anywhere on the map to select ${type === 'start' ? 'start' : type === 'end' ? 'end' : 'a stop'} location`,
      });
    },
    [toast],
  );

  const cancelPicker = useCallback(() => {
    setIsPickerMode(false);
    setPickingFor(null);
  }, []);

  const handleWaypointDrag = useCallback(
    (waypointId: string, lat: number, lng: number) => {
      state.setWaypoints(prev =>
        prev.map(wp => (wp.id === waypointId ? { ...wp, lat, lng } : wp)),
      );
    },
    [state.setWaypoints],
  );

  const addRecommendationAsWaypoint = useCallback(
    async (rec: { name: string; location: string; state: string }) => {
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

        state.setWaypoints(prev => {
          const endIdx = prev.findIndex(wp => wp.type === 'end');
          const updated = [...prev];
          if (endIdx !== -1) {
            updated.splice(endIdx, 0, newWp);
          } else {
            updated.push(newWp);
          }
          return updated;
        });

        toast({
          title: '✅ Added to route',
          description: `${rec.name} added as a waypoint`,
        });
      } catch {
        toast({
          title: 'Could not geocode',
          description: 'Add the location manually.',
          variant: 'destructive',
        });
      }
    },
    [toast, state.setWaypoints],
  );

  return {
    // POI / biker mode
    showPOIs,
    setShowPOIs,
    poiFilters,
    setPoiFilters,
    bikerMapMode,
    setBikerMapMode,

    // Picker mode
    isPickerMode,
    pickingFor,
    enablePickerMode,
    cancelPicker,

    // Route & location handlers
    handleRouteChange,
    handleMapLocationSelect,
    handleWaypointDrag,
    addRecommendationAsWaypoint,
  };
}

export type MapInteraction = ReturnType<typeof useMapInteraction>;
