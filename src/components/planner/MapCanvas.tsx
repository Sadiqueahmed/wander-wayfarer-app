import React, { useEffect, useRef, useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin, Star, Clock, Plus, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import { useGoogleMaps, isGoogleMapsConfigured, resetGoogleMapsLoader } from '@/config/googleMaps';
import { decode } from '@googlemaps/polyline-codec';
import { reverseGeocode } from '@/lib/mapsService';
import { supabase } from '@/integrations/supabase/client';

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

const MapCanvas: React.FC<MapCanvasProps> = ({
  waypoints,
  routeData,
  onWaypointDrag,
  onLocationSelect,
  showPOIs = false,
  poiFilters = { fuel: false, food: false },
  isPickerMode = false
}) => {
  const { isLoaded: mapsApiReady, error: mapsApiError } = useGoogleMaps();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const routePolyline = useRef<google.maps.Polyline | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const poiMarkersRef = useRef<google.maps.Marker[]>([]);
  
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [selectedPOI, setSelectedPOI] = useState<POI | null>(null);
  const [nearbyPOIs, setNearbyPOIs] = useState<POI[]>([]);
  const [pickerMarker, setPickerMarker] = useState<google.maps.Marker | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const handleMapClick = useCallback((e: google.maps.MapMouseEvent) => {
    if (!isPickerMode || !e.latLng || !onLocationSelect || !map.current) return;
    
    const lat = e.latLng.lat();
    const lng = e.latLng.lng();
    
    if (pickerMarker) pickerMarker.setMap(null);
    
    const marker = new google.maps.Marker({
      position: { lat, lng },
      map: map.current,
      animation: google.maps.Animation.DROP,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 10,
        fillColor: '#FF6B00',
        fillOpacity: 1,
        strokeColor: '#FFFFFF',
        strokeWeight: 3
      },
      label: { text: '📍', fontSize: '20px' }
    });
    
    setPickerMarker(marker);
    
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ location: { lat, lng } }, (results, status) => {
      if (status === 'OK' && results?.[0]) {
        onLocationSelect(lat, lng, results[0].formatted_address);
      } else {
        // Browser key may be restricted — resolve server-side instead
        reverseGeocode(lat, lng).then((address) => onLocationSelect(lat, lng, address));
      }
    });
  }, [isPickerMode, onLocationSelect, pickerMarker]);

  // Initialize map with the hook-provided SDK
  const initMap = useCallback(() => {
    if (!mapContainer.current || !mapsApiReady) return;

    if (!isGoogleMapsConfigured) {
      setMapError('Google Maps API key is not configured. Please add VITE_GOOGLE_MAPS_API_KEY in project settings.');
      return;
    }

    setMapError(null);
    setIsMapLoaded(false);

    try {
      map.current = new google.maps.Map(mapContainer.current, {
        center: { lat: 20.5937, lng: 78.9629 },
        zoom: 5,
        mapTypeControl: true,
        fullscreenControl: false,
        streetViewControl: false,
        zoomControl: true,
        styles: [
          { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'on' }] }
        ]
      });

      map.current.addListener('click', handleMapClick);
      setIsMapLoaded(true);
    } catch (error) {
      console.error('Error loading Google Maps:', error);
      setMapError('Failed to load Google Maps. Please check that Maps JavaScript API, Places API, and Geocoding API are enabled in Google Cloud Console.');
    }
  }, [mapsApiReady, handleMapClick]);

  const handleReloadMap = useCallback(() => {
    resetGoogleMapsLoader();
    // Force re-mount by toggling error
    setMapError(null);
    setIsMapLoaded(false);
    // The hook will re-trigger on next render
    window.location.reload();
  }, []);

  // Sync API-level errors
  useEffect(() => {
    if (mapsApiError) setMapError(mapsApiError);
  }, [mapsApiError]);

  useEffect(() => {
    initMap();

    return () => {
      markersRef.current.forEach(marker => marker.setMap(null));
      poiMarkersRef.current.forEach(marker => marker.setMap(null));
      if (pickerMarker) pickerMarker.setMap(null);
      if (routePolyline.current) routePolyline.current.setMap(null);
    };
  }, [initMap]);

  // Update markers & auto-fit bounds when waypoints change
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
    
    validWaypoints.forEach((waypoint, index) => {
      const marker = new google.maps.Marker({
        position: { lat: waypoint.lat, lng: waypoint.lng },
        map: map.current!,
        title: waypoint.name,
        draggable: !!onWaypointDrag,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: waypoint.type === 'start' ? '#10B981' : 
                    waypoint.type === 'end' ? '#EF4444' : '#3B82F6',
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2
        },
        label: {
          text: waypoint.type === 'start' ? 'S' : 
                waypoint.type === 'end' ? 'E' : 
                String.fromCharCode(65 + validWaypoints.filter((wp, i) => i < index && wp.type === 'waypoint').length),
          color: '#FFFFFF',
          fontWeight: 'bold',
          fontSize: '12px'
        }
      });

      if (onWaypointDrag) {
        marker.addListener('dragend', (e: google.maps.MapMouseEvent) => {
          if (!e.latLng) return;
          onWaypointDrag(waypoint.id, e.latLng.lat(), e.latLng.lng());
        });
      }

      markersRef.current.push(marker);
    });

    // Auto re-center & fit bounds
    if (validWaypoints.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      validWaypoints.forEach(wp => bounds.extend({ lat: wp.lat, lng: wp.lng }));
      map.current.fitBounds(bounds, { top: 50, right: 50, bottom: 50, left: 50 });
      
      google.maps.event.addListenerOnce(map.current, 'bounds_changed', () => {
        if (map.current && map.current.getZoom()! > 15) {
          map.current.setZoom(15);
        }
      });
    }
  }, [waypoints, isMapLoaded, onWaypointDrag]);

  // Fetch route and draw polyline
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
    const start = validWaypoints.find(wp => wp.type === 'start');
    const end = validWaypoints.find(wp => wp.type === 'end');

    if (!start || !end) {
      if (routePolyline.current) {
        routePolyline.current.setMap(null);
        routePolyline.current = null;
      }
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
        if (!data?.encodedPolyline) return;

        const decoded = decode(data.encodedPolyline);
        const path = decoded.map(([lat, lng]: [number, number]) => ({ lat, lng }));

        if (routePolyline.current) routePolyline.current.setMap(null);

        routePolyline.current = new google.maps.Polyline({
          path,
          geodesic: true,
          strokeColor: '#FF8C00',
          strokeOpacity: 0.85,
          strokeWeight: 5,
          map: map.current,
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
    if (!map.current || !showPOIs || (!poiFilters.fuel && !poiFilters.food)) {
      poiMarkersRef.current.forEach(marker => marker.setMap(null));
      poiMarkersRef.current = [];
      setNearbyPOIs([]);
      return;
    }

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

          if (!map.current) return;
          pois.forEach(poi => {
                const poiMarker = new google.maps.Marker({
                  position: { lat: poi.lat, lng: poi.lng },
                  map: map.current!,
                  title: poi.name,
                  icon: {
                    url: poi.type === 'fuel'
                      ? 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTMgMThIMS41QzEuMjIzODYgMTggMSAxNy43NzYxIDEgMTcuNUMxIDE3LjIyMzkgMS4yMjM4NiAxNyAxLjUgMTdIM1YxOFpNMjIuNSAxN0gyMVYxOEgyMi41QzIyLjc3NjEgMTggMjMgMTcuNzc2MSAyMyAxNy41QzIzIDE3LjIyMzkgMjIuNzc2MSAxNyAyMi41IDE3WiIgZmlsbD0iIzMzNzNkYyIvPgo8L3N2Zz4K'
                      : 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTEyIDJDNi40OCAyIDIgNi40OCAyIDEyUzYuNDggMjIgMTIgMjJTMjIgMTcuNTIgMjIgMTJTMTcuNTIgMiAxMiAyWk0xMyAxN0g5VjE1SDEzVjE3Wk0xNSAxM0g5VjExSDE1VjEzWiIgZmlsbD0iI2Y1OTcwMyIvPgo8L3N2Zz4K',
                    scaledSize: new google.maps.Size(24, 24)
                  }
                });
                poiMarker.addListener('click', () => setSelectedPOI(poi));
                poiMarkersRef.current.push(poiMarker);
              });
        } catch (err) {
          console.error('Nearby POI fetch failed:', err);
        }
      });
    });
  }, [showPOIs, poiFilters, waypoints, isMapLoaded]);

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
