import React, { useEffect, useRef, useState, useCallback } from 'react';
import { iconSvg } from '@/lib/map/markerIcon';
import MapUnavailable from '@/components/maps/MapUnavailable';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, MapPin, Loader2, Check } from 'lucide-react';
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, isMapboxConfigured, MAP_STYLES, NORTHEAST_CENTER, isValidCoordinate } from '@/config/mapbox';
import { createMapSafely } from '@/lib/mapbox/gl';
import { searchPlaces, reverseGeocode, type GeocodeResult } from '@/lib/mapbox/geocoding';
import { toast } from 'sonner';

interface MapPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (lat: number, lng: number, address: string) => void;
  initialCenter?: { lat: number; lng: number };
}

const MapPickerModal: React.FC<MapPickerModalProps> = ({
  open,
  onClose,
  onSelect,
  initialCenter,
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const marker = useRef<mapboxgl.Marker | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{
    lat: number;
    lng: number;
    address: string;
  } | null>(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');

  const initCenter: [number, number] =
    initialCenter && isValidCoordinate(initialCenter.lat, initialCenter.lng)
      ? [initialCenter.lng, initialCenter.lat]
      : NORTHEAST_CENTER;

  // Initialize Mapbox map inside modal
  useEffect(() => {
    if (!open || !mapContainer.current) return;

    if (!isMapboxConfigured) {
      toast.error('Mapbox token not configured in .env');
      return;
    }

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const mapInstance = createMapSafely({
      container: mapContainer.current,
      style: MAP_STYLES[DEFAULT_MAP_STYLE],
      center: initCenter,
      zoom: 6,
    });
    if (!mapInstance) {
      setMapUnavailable(true);
      return;
    }

    mapInstance.addControl(new mapboxgl.NavigationControl(), 'top-right');

    const updateMarkerAt = (lng: number, lat: number) => {
      if (marker.current) {
        marker.current.setLngLat([lng, lat]);
      } else {
        const el = document.createElement('div');
        el.className =
          'w-7 h-7 rounded-full bg-brand border-2 border-white shadow-xl flex items-center justify-center text-brand-foreground text-xs font-bold';
        el.innerHTML = iconSvg(MapPin, 14, '#fff');
        marker.current = new mapboxgl.Marker({ element: el })
          .setLngLat([lng, lat])
          .addTo(mapInstance);
      }
    };

    mapInstance.on('click', async (e) => {
      const { lng, lat } = e.lngLat;
      updateMarkerAt(lng, lat);

      const geo = await reverseGeocode(lat, lng);
      const address = geo?.address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      setSelectedLocation({ lat, lng, address });
      setManualLat(lat.toFixed(5));
      setManualLng(lng.toFixed(5));
    });

    map.current = mapInstance;

    // Trigger resize after modal animation finishes
    const timer = setTimeout(() => {
      mapInstance.resize();
    }, 200);

    return () => {
      clearTimeout(timer);
      if (marker.current) {
        marker.current.remove();
        marker.current = null;
      }
      mapInstance.remove();
      map.current = null;
    };
  }, [open]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const results = await searchPlaces(searchQuery, { limit: 5 });
      setSearchResults(results);
    } catch {
      toast.error('Search failed');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (res: GeocodeResult) => {
    setSelectedLocation({ lat: res.lat, lng: res.lng, address: res.address || res.name });
    setManualLat(res.lat.toFixed(5));
    setManualLng(res.lng.toFixed(5));
    setSearchResults([]);
    setSearchQuery(res.address || res.name);

    if (map.current) {
      map.current.flyTo({ center: [res.lng, res.lat], zoom: 12, duration: 1500 });
      if (marker.current) {
        marker.current.setLngLat([res.lng, res.lat]);
      } else {
        const el = document.createElement('div');
        el.className =
          'w-7 h-7 rounded-full bg-brand border-2 border-white shadow-xl flex items-center justify-center text-brand-foreground text-xs font-bold';
        el.innerHTML = iconSvg(MapPin, 14, '#fff');
        marker.current = new mapboxgl.Marker({ element: el })
          .setLngLat([res.lng, res.lat])
          .addTo(map.current);
      }
    }
  };

  const handleManualCoordsSubmit = async () => {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);

    if (!isValidCoordinate(lat, lng)) {
      toast.error('Please enter valid latitude (-90 to 90) and longitude (-180 to 180)');
      return;
    }

    const geo = await reverseGeocode(lat, lng);
    const address = geo?.address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    setSelectedLocation({ lat, lng, address });

    if (map.current) {
      map.current.flyTo({ center: [lng, lat], zoom: 12 });
      if (marker.current) {
        marker.current.setLngLat([lng, lat]);
      }
    }
  };

  const handleConfirm = () => {
    if (!selectedLocation) {
      toast.error('Please click on the map or pick a destination first');
      return;
    }
    onSelect(selectedLocation.lat, selectedLocation.lng, selectedLocation.address);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-3xl h-[85vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-4 pb-3 border-b">
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <MapPin className="h-5 w-5 text-primary" />
            Pick Location on Map
          </DialogTitle>
        </DialogHeader>

        {/* Search bar inside modal */}
        <div className="p-3 bg-muted/40 border-b relative">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search city, town, viewpoint or landmark..."
                className="pl-9 bg-background"
              />
            </div>
            <Button type="submit" size="sm" disabled={isSearching}>
              {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
            </Button>
          </form>

          {/* Search suggestions dropdown */}
          {searchResults.length > 0 && (
            <div className="absolute left-3 right-3 top-full mt-1 bg-background border rounded-lg shadow-xl z-50 max-h-48 overflow-y-auto">
              {searchResults.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => handleSelectSearchResult(res)}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2 border-b last:border-0"
                >
                  <MapPin className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <div className="truncate">
                    <span className="font-semibold">{res.name}</span>
                    <span className="text-muted-foreground ml-1.5">{res.address}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Map view */}
        <div className="flex-1 relative min-h-[300px]">
          <div ref={mapContainer} className="w-full h-full" />
          {mapUnavailable && <MapUnavailable />}
          <div className="absolute top-3 left-3 bg-background/90 backdrop-blur px-3 py-1.5 rounded-full border shadow-sm text-xs font-medium pointer-events-none">
            Click anywhere on the map to set a pin
          </div>
        </div>

        {/* Footer with selected location info & confirm action */}
        <div className="p-4 bg-background border-t space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex-1 min-w-0">
              <p className="text-muted-foreground">Selected Destination:</p>
              <p className="font-medium text-sm truncate">
                {selectedLocation ? selectedLocation.address : 'None selected yet'}
              </p>
            </div>

            {/* Manual Lat/Lng inputs */}
            <div className="flex items-center gap-1.5">
              <Input
                placeholder="Lat"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                className="w-20 h-8 text-xs font-mono"
              />
              <Input
                placeholder="Lng"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                className="w-20 h-8 text-xs font-mono"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleManualCoordsSubmit}
                className="h-8 text-xs"
              >
                Go
              </Button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1 border-t">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleConfirm} disabled={!selectedLocation}>
              <Check className="h-4 w-4 mr-1.5" />
              Use This Location
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default MapPickerModal;
