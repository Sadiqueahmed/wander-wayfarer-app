import React, { useEffect, useRef, useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin, Star, Plus, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import { useMapbox, isMapboxConfigured, MAPBOX_STYLE, createDotMarkerEl } from '@/config/mapbox';
import { decode } from '@googlemaps/polyline-codec';
import { reverseGeocode } from '@/lib/mapsService';
import { supabase } from '@/integrations/supabase/client';
import type mapboxgl from 'mapbox-gl';

interface POI {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: 'fuel' | 'food';
  rating?: number;
  address?: string;
  isOpen?: boolean;
}

interface Waypoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: 'start' | 'end' | 'waypoint';
  address?: string;
}

interface RouteData {
  polyline?: string;
  distance?: number;
  duration?: number;
  coordinates?: { lat: number; lng: number }[];
}

interface MapCanvasProps {
  waypoints: Waypoint[];
  routeData: RouteData;
  onWaypointDrag?: (waypointId: string, lat: number, lng: number) => void;
  onLocationSelect?: (lat: number, lng: number, address: string) => void;
  showPOIs?: boolean;
  poiFilters?: { fuel: boolean; food: boolean };
  isPickerMode?: boolean;
  className?: string;
}

const ROUTE_SOURCE = 'trip-route';
const ROUTE_LAYER = 'trip-route-line';

const MapCanvas: React.FC<MapCanvasProps> = ({
  waypoints,
  routeData,
  onWaypointDrag,
  onLocationSelect,
  showPOIs = false,
  poiFilters = { fuel: false, food: false },
  isPickerMode = false
}) => {
  const { isLoaded: mapboxReady, error: mapboxApiError, mapboxgl } = useMapbox();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const poiMarkersRef = useRef<mapboxgl.Marker[]>([]);

  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [selectedPOI, setSelectedPOI] = useState<POI | null>(null);
  const [nearbyPOIs, setNearbyPOIs] = useState<POI[]>([]);
  const [pickerMarker, setPickerMarker] = useState<mapboxgl.Marker | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const handleMapClick = useCallback((e: mapboxgl.MapMouseEvent) => {
    if (!isPickerMode || !onLocationSelect || !map.current || !mapboxgl) return;

    const { lat, lng } = e.lngLat;

    if (pickerMarker) pickerMarker.remove();

    const marker = new mapboxgl.Marker({ element: createDotMarkerEl('#FF6B00', '📍', 30) })
      .setLngLat([lng, lat])
      .addTo(map.current);

    setPickerMarker(marker);

    reverseGeocode(lat, lng).then((address) => onLocationSelect(lat, lng, address));
  }, [isPickerMode, onLocationSelect, pickerMarker, mapboxgl]);

  // Initialize map
  const initMap = useCallback(() => {
    if (!mapContainer.current || !mapboxReady || !mapboxgl) return;

    if (!isMapboxConfigured) {
      setMapError('Mapbox token is not configured.');
      return;
    }

    setMapError(null);
    setIsMapLoaded(false);

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: MAPBOX_STYLE,
        center: [78.9629, 20.5937],
        zoom: 5,
      });
      map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');
      map.current.on('click', handleMapClick);
      map.current.on('load', () => setIsMapLoaded(true));
    } catch (error) {
      console.error('Error loading Mapbox:', error);
      setMapError('Failed to load the map. Please check the Mapbox token configuration.');
    }
  }, [mapboxReady, mapboxgl, handleMapClick]);

  const handleReloadMap = useCallback(() => {
    window.location.reload();
  }, []);

  // Sync API-level errors
  useEffect(() => {
    if (mapboxApiError) setMapError(mapboxApiError);
  }, [mapboxApiError]);

  useEffect(() => {
    initMap();

    return () => {
      markersRef.current.forEach(marker => marker.remove());
      poiMarkersRef.current.forEach(marker => marker.remove());
      if (pickerMarker) pickerMarker.remove();
      map.current?.remove();
      map.current = null;
    };
  }, [initMap]);

  // Update markers & auto-fit bounds when waypoints change
  useEffect(() => {
    if (!map.current || !isMapLoaded || !mapboxgl) return;

    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];

    const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);

    validWaypoints.forEach((waypoint, index) => {
      const color = waypoint.type === 'start' ? '#10B981' :
                    waypoint.type === 'end' ? '#EF4444' : '#3B82F6';
      const label = waypoint.type === 'start' ? 'S' :
                    waypoint.type === 'end' ? 'E' :
                    String.fromCharCode(65 + validWaypoints.filter((wp, i) => i < index && wp.type === 'waypoint').length);

      const marker = new mapboxgl.Marker({
        element: createDotMarkerEl(color, label),
        draggable: !!onWaypointDrag,
      })
        .setLngLat([waypoint.lng, waypoint.lat])
        .addTo(map.current!);

      if (onWaypointDrag) {
        marker.on('dragend', () => {
          const pos = marker.getLngLat();
          onWaypointDrag(waypoint.id, pos.lat, pos.lng);
        });
      }

      markersRef.current.push(marker);
    });

    // Auto re-center & fit bounds
    if (validWaypoints.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      validWaypoints.forEach(wp => bounds.extend([wp.lng, wp.lat]));
      map.current.fitBounds(bounds, { padding: 50, maxZoom: 15 });
    }
  }, [waypoints, isMapLoaded, onWaypointDrag, mapboxgl]);

  // Fetch route and draw polyline
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
    const start = validWaypoints.find(wp => wp.type === 'start');
    const end = validWaypoints.find(wp => wp.type === 'end');

    const clearRoute = () => {
      if (map.current?.getLayer(ROUTE_LAYER)) map.current.removeLayer(ROUTE_LAYER);
      if (map.current?.getSource(ROUTE_SOURCE)) map.current.removeSource(ROUTE_SOURCE);
    };

    if (!start || !end) {
      clearRoute();
      return;
    }

    const intermediates = validWaypoints.filter(wp => wp.type === 'waypoint');

    const fetchRoute = async () => {
      setRouteLoading(true);
      try {
        const { data, error } = await supabase.functions.invoke('compute-routes', {
          body: {
            origin: { lat: start.lat, lng: start.lng },
            destination: { lat: end.lat, lng: end.lng },
            intermediates: intermediates.map(wp => ({ lat: wp.lat, lng: wp.lng })),
          }
        });

        if (error) throw error;
        if (!data?.encodedPolyline || !map.current) return;

        const decoded = decode(data.encodedPolyline) as [number, number][];
        // decoded pairs are [lat, lng] — Mapbox GeoJSON wants [lng, lat]
        const coordinates = decoded.map(([lat, lng]) => [lng, lat]);

        clearRoute();
        map.current.addSource(ROUTE_SOURCE, {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates },
          },
        });
        map.current.addLayer({
          id: ROUTE_LAYER,
          type: 'line',
          source: ROUTE_SOURCE,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#FF8C00', 'line-width': 5, 'line-opacity': 0.85 },
        });
      } catch (err) {
        console.error('Route fetch error:', err);
      } finally {
        setRouteLoading(false);
      }
    };

    fetchRoute();
  }, [waypoints, isMapLoaded]);

  // POI display
  useEffect(() => {
    if (!map.current || !isMapLoaded || !mapboxgl) return;

    poiMarkersRef.current.forEach(marker => marker.remove());
    poiMarkersRef.current = [];
    setNearbyPOIs([]);

    if (!showPOIs || (!poiFilters.fuel && !poiFilters.food)) return;

    const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
    if (validWaypoints.length === 0) return;

    validWaypoints.forEach((waypoint) => {
      const types = [];
      if (poiFilters.fuel) types.push('gas_station');
      if (poiFilters.food) types.push('restaurant');

      types.forEach(async (type) => {
        try {
          const { data, error } = await supabase.functions.invoke('places-nearby', {
            body: { location: `${waypoint.lat},${waypoint.lng}`, radius: 10000, type },
          });
          if (error) throw error;
          const results = (data?.results ?? []) as any[];
          const pois: POI[] = results
            .filter(place => Number.isFinite(place?.geometry?.location?.lat))
            .slice(0, 3)
            .map(place => ({
              id: place.place_id,
              name: place.name,
              lat: place.geometry.location.lat,
              lng: place.geometry.location.lng,
              type: type === 'gas_station' ? ('fuel' as const) : ('food' as const),
              rating: place.rating,
              address: place.vicinity,
              isOpen: place.opening_hours?.open_now,
            }));

          setNearbyPOIs(prev => {
            const combined = [...prev, ...pois];
            return combined.filter((poi, idx, self) => self.findIndex(p => p.id === poi.id) === idx).slice(0, 10);
          });

          if (!map.current || !mapboxgl) return;
          pois.forEach(poi => {
            const poiMarker = new mapboxgl.Marker({
              element: createDotMarkerEl(poi.type === 'fuel' ? '#3373dc' : '#f59703', poi.type === 'fuel' ? '⛽' : '🍽', 24),
            })
              .setLngLat([poi.lng, poi.lat])
              .addTo(map.current!);
            poiMarker.getElement().addEventListener('click', (ev) => {
              ev.stopPropagation();
              setSelectedPOI(poi);
            });
            poiMarkersRef.current.push(poiMarker);
          });
        } catch (err) {
          console.error('Nearby POI fetch failed:', err);
        }
      });
    });
  }, [showPOIs, poiFilters, waypoints, isMapLoaded, mapboxgl]);

  const addStopFromPOI = (poi: POI) => {
    if (onLocationSelect) {
      onLocationSelect(poi.lat, poi.lng, poi.name);
      setSelectedPOI(null);
    }
  };

  // Error state with Reload button
  if (mapError) {
    return (
      <div className="relative h-full min-h-[400px]">
        <div className="w-full h-full rounded-lg overflow-hidden border bg-muted/30 flex items-center justify-center">
          <div className="text-center p-6 max-w-sm">
            <AlertCircle className="h-12 w-12 mx-auto mb-3 text-destructive" />
            <h3 className="font-semibold mb-2">Map Unavailable</h3>
            <p className="text-sm text-muted-foreground mb-4">{mapError}</p>
            <Button onClick={handleReloadMap} variant="outline" size="sm">
              <RefreshCw className="h-4 w-4 mr-2" />
              Reload Map
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[400px]">
      <div className="w-full h-full rounded-xl overflow-hidden border">
        <div ref={mapContainer} className="w-full h-full min-h-[400px] md:min-h-[500px]" />

        {!isMapLoaded && (
          <div className="absolute inset-0 bg-muted/50 backdrop-blur-sm rounded-lg flex items-center justify-center">
            <div className="text-center">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-sm text-muted-foreground">Loading map...</p>
            </div>
          </div>
        )}

        {routeLoading && (
          <div className="absolute top-4 left-4 bg-background/90 backdrop-blur rounded-lg px-3 py-2 shadow-md border z-10">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              Computing route...
            </div>
          </div>
        )}
      </div>

      {selectedPOI && !isPickerMode && (
        <Card className="absolute top-4 right-4 left-4 sm:left-auto sm:w-80 z-10 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-start justify-between mb-2">
              <h4 className="font-semibold">{selectedPOI.name}</h4>
              <Button variant="ghost" size="sm" onClick={() => setSelectedPOI(null)} className="h-6 w-6 p-0">×</Button>
            </div>
            {selectedPOI.address && <p className="text-sm text-muted-foreground mb-2">{selectedPOI.address}</p>}
            <div className="flex items-center gap-2 mb-3">
              {selectedPOI.rating && (
                <div className="flex items-center"><Star className="h-4 w-4 text-yellow-400 fill-current mr-1" /><span className="text-sm">{selectedPOI.rating}</span></div>
              )}
              {selectedPOI.isOpen !== undefined && (
                <Badge variant={selectedPOI.isOpen ? "default" : "secondary"}>{selectedPOI.isOpen ? "Open" : "Closed"}</Badge>
              )}
              <Badge variant="outline">{selectedPOI.type === 'fuel' ? 'Fuel Station' : 'Restaurant'}</Badge>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => addStopFromPOI(selectedPOI)} className="flex-1">
                <Plus className="h-4 w-4 mr-1" />Add as Stop
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.open(`https://www.google.com/maps/place/${selectedPOI.name}/@${selectedPOI.lat},${selectedPOI.lng}`, '_blank')}>
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isPickerMode && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-primary/90 backdrop-blur rounded-lg p-3 shadow-lg border border-primary-foreground/20">
          <div className="flex items-center text-sm text-primary-foreground font-medium">
            <MapPin className="h-5 w-5 mr-2 animate-pulse" />
            Click anywhere on the map to select your location 📍
          </div>
        </div>
      )}
    </div>
  );
};

export default MapCanvas;
