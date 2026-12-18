import React, { useEffect, useRef, useState } from 'react';
import { iconSvg } from '@/lib/map/markerIcon';
import MapUnavailable from '@/components/maps/MapUnavailable';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, MapPin, Loader2, Check, LocateFixed } from 'lucide-react';
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, isMapboxConfigured, MAP_STYLES, NORTHEAST_CENTER, isValidCoordinate } from '@/config/mapbox';
import { createMapSafely } from '@/lib/mapbox/gl';
import { searchPlaces, reverseGeocode, type GeocodeResult } from '@/lib/mapbox/geocoding';
import { locateErrorMessage, locateOrWhy } from '@/lib/planner/locate';
import { toast } from 'sonner';

interface MapPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (lat: number, lng: number, address: string) => void;
  initialCenter?: { lat: number; lng: number };
  /** Which stop is being picked; sets the title. */
  target?: 'start' | 'end' | 'waypoint';
}

const TITLES = { start: 'Pick your start', end: 'Pick your destination', waypoint: 'Pick a stop' } as const;

interface Picked {
  lat: number;
  lng: number;
  address: string;
}

const MapPickerModal: React.FC<MapPickerModalProps> = ({ open, onClose, onSelect, initialCenter, target = 'waypoint' }) => {
  // The dialog renders its content a moment after `open`, so the map waits for
  // its container through a callback ref instead of reading a ref too early.
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const marker = useRef<mapboxgl.Marker | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [mapUnavailable, setMapUnavailable] = useState(!isMapboxConfigured);
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selected, setSelected] = useState<Picked | null>(null);
  const [naming, setNaming] = useState(false);
  const [locating, setLocating] = useState(false);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');

  const hasStart = !!initialCenter && isValidCoordinate(initialCenter.lat, initialCenter.lng);
  const initCenter: [number, number] = hasStart ? [initialCenter!.lng, initialCenter!.lat] : NORTHEAST_CENTER;

  /** Drops (or moves) the pin and, if asked, flies there. */
  const placePin = (lng: number, lat: number, fly = false) => {
    const m = map.current;
    if (!m) return;
    if (marker.current) {
      marker.current.setLngLat([lng, lat]);
    } else {
      const el = document.createElement('div');
      el.className =
        'w-7 h-7 rounded-full bg-brand border-2 border-white shadow-xl flex items-center justify-center text-brand-foreground text-xs font-bold';
      el.innerHTML = iconSvg(MapPin, 14, '#fff');
      marker.current = new mapboxgl.Marker({ element: el }).setLngLat([lng, lat]).addTo(m);
    }
    if (fly) m.flyTo({ center: [lng, lat], zoom: Math.max(m.getZoom(), 12), duration: 1200 });
  };

  /** Selects a point: pin, coordinates in the boxes, then the place's name. */
  const choose = async (lat: number, lng: number, address?: string, fly = false) => {
    placePin(lng, lat, fly);
    setManualLat(lat.toFixed(5));
    setManualLng(lng.toFixed(5));
    if (address) {
      setSelected({ lat, lng, address });
      return;
    }
    const fallback = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    setSelected({ lat, lng, address: fallback });
    setNaming(true);
    const geo = await reverseGeocode(lat, lng).catch(() => null);
    setNaming(false);
    // Only name it if the rider hasn't picked somewhere else meanwhile.
    setSelected((cur) => (cur && cur.lat === lat && cur.lng === lng ? { lat, lng, address: geo?.address || fallback } : cur));
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;

  useEffect(() => {
    if (!open || !container || !isMapboxConfigured) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;
    const mapInstance = createMapSafely({
      container,
      style: MAP_STYLES[DEFAULT_MAP_STYLE],
      center: initCenter,
      zoom: hasStart ? 11 : 6,
    });
    if (!mapInstance) {
      setMapUnavailable(true);
      return;
    }
    map.current = mapInstance;
    mapInstance.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
    mapInstance.on('click', (e) => void chooseRef.current(e.lngLat.lat, e.lngLat.lng));

    // The dialog animates open; keep the map sized to its box.
    const ro = new ResizeObserver(() => mapInstance.resize());
    ro.observe(container);

    return () => {
      ro.disconnect();
      marker.current?.remove();
      marker.current = null;
      mapInstance.remove();
      map.current = null;
    };
    // initCenter/hasStart are read once, when the map is created.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, container]);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const results = await searchPlaces(searchQuery, { limit: 5 });
      setSearchResults(results);
      if (results.length === 0) toast('No places found', { description: 'Try a nearby town, or tap the map.' });
    } catch {
      toast.error('Search failed');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (res: GeocodeResult) => {
    setSearchResults([]);
    setSearchQuery(res.address || res.name);
    void choose(res.lat, res.lng, res.address || res.name, true);
  };

  const handleManualCoordsSubmit = () => {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    if (!isValidCoordinate(lat, lng)) {
      toast.error('Enter a latitude (−90 to 90) and a longitude (−180 to 180)');
      return;
    }
    void choose(lat, lng, undefined, true);
  };

  const useMyLocation = async () => {
    setLocating(true);
    const r = await locateOrWhy();
    setLocating(false);
    if ('reason' in r) {
      toast.error(locateErrorMessage(r.reason));
      return;
    }
    void choose(r.here.lat, r.here.lng, r.here.address, true);
  };

  const handleConfirm = () => {
    if (!selected) {
      toast.error('Tap the map or search for a place first');
      return;
    }
    onSelect(selected.lat, selected.lng, selected.address);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent
        appSheet={false}
        className="max-w-3xl h-[85vh] flex flex-col p-0 gap-0 overflow-hidden"
        // On touch screens, opening with the search box focused pops the keyboard over the map.
        onOpenAutoFocus={(e) => {
          if (window.matchMedia?.('(pointer: coarse)').matches) e.preventDefault();
        }}
      >
        <DialogHeader className="p-4 pb-3 border-b">
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <MapPin className="h-5 w-5 text-primary" />
            {TITLES[target]}
          </DialogTitle>
        </DialogHeader>

        {/* Search */}
        <div className="p-3 bg-muted/40 border-b relative">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search a town, viewpoint or landmark"
                className="pl-9 bg-background"
                enterKeyHint="search"
              />
            </div>
            <Button type="submit" size="sm" disabled={isSearching} className="h-10">
              {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
            </Button>
          </form>

          {searchResults.length > 0 && (
            <div className="absolute left-3 right-3 top-full mt-1 bg-background border rounded-lg shadow-xl z-50 max-h-56 overflow-y-auto">
              {searchResults.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => handleSelectSearchResult(res)}
                  className="w-full min-h-10 text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center gap-2 border-b last:border-0"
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

        {/* Map */}
        <div className="flex-1 relative min-h-[260px]">
          {/* Inline position: mapbox-gl.css sets .mapboxgl-map { position: relative }, which
              would beat a class and collapse the box to zero height (the blank map). */}
          <div ref={setContainer} style={{ position: 'absolute', inset: 0 }} data-testid="picker-map" />
          {mapUnavailable && <MapUnavailable />}
          {!mapUnavailable && (
            <>
              <div className="absolute top-3 left-3 bg-background/90 px-3 py-1.5 rounded-full border shadow-sm text-xs font-medium pointer-events-none">
                Tap the map to drop a pin
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={useMyLocation}
                disabled={locating}
                className="absolute bottom-10 left-3 h-10 gap-2 bg-background shadow-md"
              >
                {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4 text-primary" />}
                {locating ? 'Finding you…' : 'My location'}
              </Button>
            </>
          )}
        </div>

        {/* Selected place, coordinates and confirm */}
        <div className="p-4 bg-background border-t space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex-1 min-w-0">
              <p className="text-muted-foreground">Selected</p>
              <p className="font-medium text-sm truncate">
                {selected ? selected.address : 'Nothing yet'}
                {naming && <span className="ml-2 text-muted-foreground font-normal">Finding the place…</span>}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <Input
                placeholder="Lat"
                aria-label="Latitude"
                inputMode="decimal"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                className="w-28 h-10 text-base sm:h-8 sm:w-24 sm:text-xs font-mono"
              />
              <Input
                placeholder="Lng"
                aria-label="Longitude"
                inputMode="decimal"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                className="w-28 h-10 text-base sm:h-8 sm:w-24 sm:text-xs font-mono"
              />
              <Button type="button" variant="outline" size="sm" onClick={handleManualCoordsSubmit} className="h-10 sm:h-8 text-xs">
                Go
              </Button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleConfirm} disabled={!selected}>
              <Check className="h-4 w-4 mr-1.5" />
              Use this place
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default MapPickerModal;
