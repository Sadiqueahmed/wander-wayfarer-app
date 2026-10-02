import React, { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, MapPin, Loader2 } from 'lucide-react';
import { useMapbox, MAPBOX_STYLE } from '@/config/mapbox';
import { searchPlaces, reverseGeocode } from '@/lib/mapsService';
import { toast } from 'sonner';
import type mapboxgl from 'mapbox-gl';

interface MapPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (lat: number, lng: number, address: string) => void;
  initialCenter?: { lat: number; lng: number };
}

interface GeocodeCandidate {
  lat: number;
  lng: number;
  address: string;
}

const MapPickerModal: React.FC<MapPickerModalProps> = ({
  open,
  onClose,
  onSelect,
  initialCenter = { lat: 20.5937, lng: 78.9629 }
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const marker = useRef<mapboxgl.Marker | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<{
    lat: number;
    lng: number;
    address: string;
  } | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [candidates, setCandidates] = useState<GeocodeCandidate[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');

  const { isLoaded: mapboxReady, error: mapboxError, mapboxgl } = useMapbox();

  useEffect(() => {
    if (!open) return;

    // Reset state on open
    setMapReady(false);
    setCandidates([]);
    setSelectedLocation(null);
    setSearchQuery('');
    setManualLat('');
    setManualLng('');

    if (!mapboxReady || !mapboxgl || !mapContainer.current) return;

    let cancelled = false;

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: MAPBOX_STYLE,
        center: [initialCenter.lng, initialCenter.lat],
        zoom: 6,
      });
      map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');

      map.current.on('load', () => {
        if (!cancelled) setMapReady(true);
      });

      map.current.on('click', async (e) => {
        const { lat, lng } = e.lngLat;

        if (marker.current) marker.current.remove();

        marker.current = new mapboxgl.Marker({ color: '#FF6B00' })
          .setLngLat([lng, lat])
          .addTo(map.current!);

        // Reverse geocode via edge function
        const address = await reverseGeocode(lat, lng);
        setSelectedLocation({ lat, lng, address });
      });
    } catch (err) {
      console.error('Error initializing Mapbox map:', err);
    }

    return () => {
      cancelled = true;
      if (marker.current) {
        marker.current.remove();
        marker.current = null;
      }
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mapboxReady, mapboxgl]);

  const focusCandidate = (c: GeocodeCandidate) => {
    setSelectedLocation(c);
    if (map.current && mapboxgl) {
      map.current.flyTo({ center: [c.lng, c.lat], zoom: 13 });
      marker.current?.remove();
      marker.current = new mapboxgl.Marker({ color: '#FF6B00' })
        .setLngLat([c.lng, c.lat])
        .addTo(map.current);
    }
  };

  const searchLocation = async () => {
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setCandidates([]);
    try {
      const results = await searchPlaces(searchQuery.trim());
      if (results.length === 0) {
        toast.error('No results found');
        return;
      }
      setCandidates(results.map((r) => ({ lat: r.lat, lng: r.lng, address: r.address })));
      const { lat, lng, address } = results[0];
      focusCandidate({ lat, lng, address: address || `${lat.toFixed(4)}, ${lng.toFixed(4)}` });
    } catch (error) {
      console.error('Place search error:', error);
      toast.error('Could not search for location');
    } finally {
      setIsSearching(false);
    }
  };

  const handleManualCoords = () => {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      toast.error('Enter valid coordinates (lat: -90 to 90, lng: -180 to 180)');
      return;
    }
    setSelectedLocation({ lat, lng, address: `${lat.toFixed(6)}, ${lng.toFixed(6)}` });
  };

  const handleConfirm = () => {
    if (selectedLocation) {
      onSelect(selectedLocation.lat, selectedLocation.lng, selectedLocation.address);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      searchLocation();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Pick Location on Map</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col h-full space-y-4">
          {/* Search Bar */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search for a location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={handleKeyPress}
                className="pl-10"
              />
            </div>
            <Button onClick={searchLocation} variant="outline" disabled={isSearching}>
              {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
            </Button>
          </div>

          {/* Search results — pick any match */}
          {candidates.length > 1 && (
            <div className="max-h-40 overflow-y-auto rounded-lg border divide-y">
              {candidates.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => focusCandidate(c)}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-muted/50 flex items-start gap-2 ${
                    selectedLocation?.lat === c.lat && selectedLocation?.lng === c.lng ? 'bg-primary/10' : ''
                  }`}
                >
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{c.address}</span>
                </button>
              ))}
            </div>
          )}

          {/* Map Container */}
          <div className="flex-1 relative rounded-lg overflow-hidden border">
            <div ref={mapContainer} className="w-full h-full min-h-[400px]" />

            {!mapReady && !mapboxError && (
              <div className="absolute inset-0 bg-muted/50 backdrop-blur-sm rounded-lg flex items-center justify-center">
                <div className="text-center">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                  <p className="text-sm text-muted-foreground">Loading map...</p>
                </div>
              </div>
            )}

            {mapboxError && (
              <div className="absolute inset-0 bg-muted/50 rounded-lg flex items-center justify-center p-6 text-center">
                <p className="text-sm text-muted-foreground">{mapboxError}</p>
              </div>
            )}

            {mapReady && (
              <div className="absolute top-4 left-4 bg-background/90 backdrop-blur rounded-lg p-3 shadow-lg">
                <div className="flex items-center text-sm">
                  <MapPin className="h-4 w-4 mr-2 text-primary" />
                  Click anywhere on the map to select a location
                </div>
              </div>
            )}
          </div>

          {/* Manual coordinates entry */}
          <div className="border rounded-lg p-3 space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Or enter coordinates manually</p>
            <div className="flex gap-2">
              <Input
                placeholder="Latitude"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                inputMode="decimal"
              />
              <Input
                placeholder="Longitude"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                inputMode="decimal"
              />
              <Button variant="outline" onClick={handleManualCoords}>
                Use
              </Button>
            </div>
          </div>

          {/* Selected Location Info */}
          {selectedLocation && (
            <div className="p-4 bg-muted rounded-lg">
              <h4 className="font-medium mb-2">Selected Location</h4>
              <p className="text-sm text-muted-foreground">{selectedLocation.address}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {selectedLocation.lat.toFixed(6)}, {selectedLocation.lng.toFixed(6)}
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={!selectedLocation}
              className="gradient-hero text-white border-0"
            >
              Confirm Location
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default MapPickerModal;
