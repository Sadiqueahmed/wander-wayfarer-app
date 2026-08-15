import React, { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, MapPin, AlertTriangle, Loader2 } from 'lucide-react';
import { useGoogleMaps } from '@/config/googleMaps';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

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

type LoaderState = 'loading' | 'ready' | 'error';

const MapPickerModal: React.FC<MapPickerModalProps> = ({
  open,
  onClose,
  onSelect,
  initialCenter = { lat: 20.5937, lng: 78.9629 }
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const marker = useRef<google.maps.Marker | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<{
    lat: number;
    lng: number;
    address: string;
  } | null>(null);
  const [loaderState, setLoaderState] = useState<LoaderState>('loading');
  const [candidates, setCandidates] = useState<GeocodeCandidate[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');

  const { isLoaded: mapsApiReady, error: mapsApiError } = useGoogleMaps();

  useEffect(() => {
    if (!open) return;

    // Reset state on open
    setLoaderState('loading');
    setCandidates([]);
    setSelectedLocation(null);
    setSearchQuery('');
    setManualLat('');
    setManualLng('');

    // Hook gm_authFailure (fires for ApiTargetBlockedMapError, RefererNotAllowedMapError, etc.)
    const prevAuthFailure = (window as any).gm_authFailure;
    (window as any).gm_authFailure = () => {
      console.warn('Google Maps auth failure — switching to fallback picker');
      setLoaderState('error');
    };

    // If hook reported an error, go straight to fallback
    if (mapsApiError) {
      setLoaderState('error');
      return () => {
        (window as any).gm_authFailure = prevAuthFailure;
      };
    }

    // If hook hasn't loaded yet, wait
    if (!mapsApiReady) {
      return () => {
        (window as any).gm_authFailure = prevAuthFailure;
      };
    }

    let cancelled = false;

    // SDK is ready — init map directly
    if (!mapContainer.current) return;

    try {
      map.current = new google.maps.Map(mapContainer.current, {
        center: initialCenter,
        zoom: 6,
        mapTypeControl: true,
        fullscreenControl: false,
        streetViewControl: false,
        zoomControl: true,
      });

      // Detect tilesloaded vs error — if no tiles within 6s, assume blocked
      const tilesTimeout = setTimeout(() => {
        if (!cancelled && loaderState !== 'ready') {
          setLoaderState((prev) => (prev === 'loading' ? 'error' : prev));
        }
      }, 6000);

      google.maps.event.addListenerOnce(map.current, 'tilesloaded', () => {
        clearTimeout(tilesTimeout);
        if (!cancelled) setLoaderState('ready');
      });

      // Add click handler
      map.current.addListener('click', async (e: google.maps.MapMouseEvent) => {
      if (!e.latLng) return;
      
      const lat = e.latLng.lat();
      const lng = e.latLng.lng();
      
      // Remove existing marker
      if (marker.current) {
        marker.current.setMap(null);
      }

      // Add new marker
      marker.current = new google.maps.Marker({
        position: { lat, lng },
        map: map.current!,
        title: 'Selected Location'
      });

      // Reverse geocode via edge function (works even with restricted browser key)
      try {
        const { data } = await supabase.functions.invoke('geocoding', {
          body: { address: `${lat},${lng}` },
        });
        const address = data?.results?.[0]?.formatted_address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        setSelectedLocation({ lat, lng, address });
      } catch (error) {
        console.error('Reverse geocoding error:', error);
        setSelectedLocation({ lat, lng, address: `${lat.toFixed(4)}, ${lng.toFixed(4)}` });
      }
      });
    } catch (err) {
      console.error('Error initializing Google Map:', err);
      if (!cancelled) setLoaderState('error');
    }

    return () => {
      cancelled = true;
      if (marker.current) {
        marker.current.setMap(null);
      }
      (window as any).gm_authFailure = prevAuthFailure;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mapsApiReady, mapsApiError]);

  const searchLocation = async () => {
    if (!searchQuery.trim()) return;

    // Fallback mode: use server-side geocoding edge function
    if (loaderState !== 'ready' || !map.current) {
      setIsSearching(true);
      setCandidates([]);
      try {
        const { data, error } = await supabase.functions.invoke('geocoding', {
          body: { address: searchQuery.trim() },
        });
        if (error) throw error;
        if (data?.status && data.status !== 'OK') {
          toast.error(`Search failed: ${data.status}`);
          return;
        }
        const results: GeocodeCandidate[] = (data?.results ?? [])
          .slice(0, 8)
          .map((r: any) => ({
            lat: r.geometry?.location?.lat,
            lng: r.geometry?.location?.lng,
            address: r.formatted_address,
          }))
          .filter((c: GeocodeCandidate) => Number.isFinite(c.lat) && Number.isFinite(c.lng));
        setCandidates(results);
        if (results.length === 0) toast.error('No results found');
      } catch (err) {
        console.error('Geocoding edge function error:', err);
        toast.error('Could not search for location');
      } finally {
        setIsSearching(false);
      }
      return;
    }

    setIsSearching(true);
    try {
      const places = await google.maps.importLibrary('places') as google.maps.PlacesLibrary;
      const token = new places.AutocompleteSessionToken();
      const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: searchQuery.trim(),
        sessionToken: token,
        region: 'IN',
      });
      const prediction = suggestions[0]?.placePrediction;
      if (!prediction) {
        toast.error('No results found');
        return;
      }
      const place = prediction.toPlace();
      await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
      if (!place.location) return;
      const lat = place.location.lat();
      const lng = place.location.lng();
      const address = place.formattedAddress || place.displayName || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      map.current?.setCenter({ lat, lng });
      map.current?.setZoom(12);
      marker.current?.setMap(null);
      marker.current = new google.maps.Marker({ position: { lat, lng }, map: map.current, title: address });
      setSelectedLocation({ lat, lng, address });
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

  const isFallback = loaderState === 'error';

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
                placeholder={isFallback ? "Search by address (e.g. Tawang, Arunachal Pradesh)..." : "Search for a location..."}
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

          {/* Map Container OR Fallback Search Results */}
          {!isFallback ? (
            <div className="flex-1 relative rounded-lg overflow-hidden border">
              <div ref={mapContainer} className="w-full h-full min-h-[400px]" />

              {loaderState === 'loading' && (
                <div className="absolute inset-0 bg-muted/50 backdrop-blur-sm rounded-lg flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p className="text-sm text-muted-foreground">Loading map...</p>
                  </div>
                </div>
              )}

              {loaderState === 'ready' && (
                <div className="absolute top-4 left-4 bg-background/90 backdrop-blur rounded-lg p-3 shadow-lg">
                  <div className="flex items-center text-sm">
                    <MapPin className="h-4 w-4 mr-2 text-primary" />
                    Click anywhere on the map to select a location
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-3 overflow-hidden">
              {/* Fallback banner */}
              <div className="flex items-start gap-2 p-3 rounded-lg border border-destructive/30 bg-destructive/5">
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-destructive">Interactive map unavailable</p>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    Search by address above, or enter coordinates manually below.
                  </p>
                </div>
              </div>

              {/* Candidate results */}
              <div className="flex-1 overflow-y-auto rounded-lg border">
                {candidates.length === 0 && !isSearching && (
                  <div className="p-6 text-center text-sm text-muted-foreground">
                    Enter a place name above and press Search to find it.
                  </div>
                )}
                {isSearching && (
                  <div className="p-6 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Searching...
                  </div>
                )}
                <ul className="divide-y">
                  {candidates.map((c, i) => {
                    const isSelected =
                      selectedLocation?.lat === c.lat && selectedLocation?.lng === c.lng;
                    return (
                      <li key={i}>
                        <button
                          type="button"
                          onClick={() => setSelectedLocation(c)}
                          className={`w-full text-left p-3 hover:bg-muted/50 transition-colors flex items-start gap-2 ${
                            isSelected ? 'bg-primary/10' : ''
                          }`}
                        >
                          <MapPin className={`h-4 w-4 mt-0.5 shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{c.address}</p>
                            <p className="text-xs text-muted-foreground">
                              {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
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
            </div>
          )}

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