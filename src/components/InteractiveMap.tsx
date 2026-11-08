import React, { useEffect, useRef, useState, useCallback } from 'react';
import { EARTH } from "@/lib/palette";
import { escapeHtml } from '@/lib/escapeHtml';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertCircle,
  AlertTriangle,
  Bike,
  Camera,
  Check,
  Coffee,
  Crosshair,
  Droplets,
  Fuel,
  Layers,
  Loader2,
  MapPin,
  Navigation,
  ParkingCircle,
  Phone,
  Search,
  ShieldCheck,
  Siren,
  Soup,
  SquareParking,
  Star,
  Tent,
  UtensilsCrossed,
  Wrench,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { iconSvg } from '@/lib/map/markerIcon';
import { MAPBOX_TOKEN, isMapboxConfigured, MAP_STYLES, DEFAULT_MAP_STYLE, NORTHEAST_CENTER, MAP_COLORS, isValidCoordinate, MAPBOX_NOT_CONFIGURED_MESSAGE, MAP_DEVICE_UNSUPPORTED_MESSAGE } from '@/config/mapbox';
import { createMapSafely } from '@/lib/mapbox/gl';
import { searchPlaces } from '@/lib/mapbox/geocoding';
import { useSosRequests, SosRequest } from '@/hooks/useSosRequests';
import { formatDistanceToNow } from 'date-fns';
import SosChatThread from '@/components/SosChatThread';
import { supabase } from '@/integrations/supabase/client';

interface InteractiveMapProps {
  className?: string;
  showSearch?: boolean;
  showControls?: boolean;
  initialCenter?: { lat: number; lng: number };
  initialZoom?: number;
  waypoints?: Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
    type: 'start' | 'end' | 'waypoint';
  }>;
  routeData?: {
    distance?: number;
    duration?: number;
    steps?: any[];
    coordinates?: { lat: number; lng: number }[];
  };
}

type BikerPOI = {
  name: string;
  coordinates: { lat: number; lng: number };
  type: 'secure-parking' | 'mechanic' | 'sos';
  description: string;
};

const bikerPOIs: BikerPOI[] = [
  { name: 'Guwahati Bike Parking Hub', coordinates: { lat: 26.1445, lng: 91.7362 }, type: 'secure-parking', description: '24/7 CCTV guarded parking near Paltan Bazaar' },
  { name: 'Shillong RE Service Center', coordinates: { lat: 25.5788, lng: 91.8933 }, type: 'mechanic', description: 'Royal Enfield authorized, open Mon–Sat' },
  { name: 'Tezpur Mechanic Garage', coordinates: { lat: 26.6338, lng: 92.8006 }, type: 'mechanic', description: 'All-brand bike repairs, spares available' },
  { name: 'Dimapur Secure Bike Parking', coordinates: { lat: 25.7092, lng: 93.7269 }, type: 'secure-parking', description: 'Community-verified secure spot near railway station' },
  { name: 'Imphal Two-Wheeler Workshop', coordinates: { lat: 24.8170, lng: 93.9368 }, type: 'mechanic', description: 'Specialist in adventure bikes & KTM' },
  { name: 'Brahmaputra Trailhead Parking', coordinates: { lat: 26.1800, lng: 91.7500 }, type: 'secure-parking', description: 'River-side trail access, secure overnight parking' },
];

const generalPOIs = [
  { name: 'Taj Mahal', coordinates: { lat: 27.1751, lng: 78.0421 }, type: 'heritage' },
  { name: 'Gateway of India', coordinates: { lat: 18.9220, lng: 72.8347 }, type: 'landmark' },
  { name: 'Red Fort', coordinates: { lat: 28.6562, lng: 77.2410 }, type: 'heritage' },
  { name: 'Kaziranga National Park', coordinates: { lat: 26.5775, lng: 93.3712 }, type: 'nature' },
  { name: 'Shillong', coordinates: { lat: 25.5788, lng: 91.8933 }, type: 'hill-station' },
  { name: 'Tawang Monastery', coordinates: { lat: 27.5856, lng: 91.8622 }, type: 'religious' },
  { name: 'Majuli Island', coordinates: { lat: 27.0530, lng: 94.2037 }, type: 'nature' },
];

const bikerPinColor: Record<string, string> = {
  'secure-parking': EARTH.river,
  'mechanic': EARTH.moss,
  'sos': EARTH.danger,
};

const pitStopPinColor: Record<string, string> = {
  'chai-stall': EARTH.amber,
  'dhaba': EARTH.clay,
  'momo-point': EARTH.plum,
  'mechanic-shop': EARTH.moss,
  'viewpoint': EARTH.slate,
  'fuel-station': EARTH.ochre,
  'camping-spot': EARTH.forest,
  'waterfall': EARTH.river,
};

const pitStopIcons: Record<string, LucideIcon> = {
  'chai-stall': Coffee,
  'dhaba': UtensilsCrossed,
  'momo-point': Soup,
  'mechanic-shop': Wrench,
  'viewpoint': Camera,
  'fuel-station': Fuel,
  'camping-spot': Tent,
  'waterfall': Droplets,
};

const sosTypeLabels: Record<string, string> = {
  breakdown: 'Mechanical Breakdown',
  medical: 'Medical Emergency',
  fuel: 'Out of Fuel',
  accident: 'Road Accident',
  other: 'Other Emergency',
};

const ROUTE_SOURCE_ID = 'interactive-route-source';
const ROUTE_LAYER_ID = 'interactive-route-line';

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  className = '',
  showSearch = true,
  showControls = true,
  initialCenter = { lat: 26.2006, lng: 92.9376 },
  initialZoom = 6.5,
  waypoints = [],
  routeData,
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const [bikerMode, setBikerMode] = useState(false);
  const [showPitStops, setShowPitStops] = useState(false);
  const [pitStops, setPitStops] = useState<any[]>([]);

  // Marker storage
  const waypointMarkers = useRef<mapboxgl.Marker[]>([]);
  const poiMarkers = useRef<mapboxgl.Marker[]>([]);
  const bikerMarkers = useRef<mapboxgl.Marker[]>([]);
  const sosMarkers = useRef<mapboxgl.Marker[]>([]);
  const pitStopMarkersRef = useRef<mapboxgl.Marker[]>([]);

  // SOS state
  const [sosDropMode, setSosDropMode] = useState(false);
  const [sosPendingLatLng, setSosPendingLatLng] = useState<{ lat: number; lng: number } | null>(null);
  const [sosType, setSosType] = useState('breakdown');
  const [sosMessage, setSosMessage] = useState('');
  const [selectedSos, setSelectedSos] = useState<SosRequest | null>(null);

  // Latest values for the map click handler, which is registered once on init.
  const sosDropModeRef = useRef(sosDropMode);
  const bikerModeRef = useRef(bikerMode);
  sosDropModeRef.current = sosDropMode;
  bikerModeRef.current = bikerMode;

  const { sosQuery, createSos } = useSosRequests();
  const activeSos = sosQuery.data || [];

  // Fetch pit stops from Supabase
  useEffect(() => {
    if (!showPitStops) return;
    const fetchPitStops = async () => {
      const { data } = await supabase.from('pit_stops').select('*').limit(100);
      if (data) setPitStops(data);
    };
    fetchPitStops();
  }, [showPitStops]);

  // Initialize Mapbox map
  useEffect(() => {
    if (!mapContainer.current) return;

    if (!isMapboxConfigured) {
      setMapError(MAPBOX_NOT_CONFIGURED_MESSAGE);
      return;
    }

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const mapInstance = createMapSafely({
      container: mapContainer.current,
      style: MAP_STYLES[DEFAULT_MAP_STYLE],
      center: [initialCenter.lng, initialCenter.lat],
      zoom: initialZoom,
    });
    if (!mapInstance) {
      setMapError(MAP_DEVICE_UNSUPPORTED_MESSAGE);
      return;
    }

    if (showControls) {
      mapInstance.addControl(new mapboxgl.NavigationControl(), 'top-right');
      mapInstance.addControl(new mapboxgl.FullscreenControl(), 'top-right');
    }

    mapInstance.on('load', () => {
      setIsMapLoaded(true);
      map.current = mapInstance;
    });

    mapInstance.on('click', (e) => {
      if (sosDropModeRef.current && bikerModeRef.current) {
        setSosPendingLatLng({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        setSosDropMode(false);
      }
    });

    return () => {
      setIsMapLoaded(false);
      mapInstance.remove();
      map.current = null;
    };
  }, []);

  // Update cursor when SOS drop mode is active
  useEffect(() => {
    if (!map.current) return;
    map.current.getCanvas().style.cursor = sosDropMode ? 'crosshair' : '';
  }, [sosDropMode]);

  // General POIs
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;

    poiMarkers.current.forEach((marker) => marker.remove());
    poiMarkers.current = [];

    generalPOIs.forEach((poi) => {
      const el = document.createElement('div');
      el.className = 'w-4 h-4 rounded-full border-2 border-white shadow-md cursor-pointer hover:scale-125 transition-transform';
      el.style.backgroundColor =
        poi.type === 'nature'
          ? EARTH.forest
          : poi.type === 'heritage'
          ? EARTH.amber
          : poi.type === 'religious'
          ? EARTH.plum
          : EARTH.river;

      const popup = new mapboxgl.Popup({ offset: 10 }).setHTML(
        `<div class="p-2"><h4 class="font-bold text-xs">${escapeHtml(poi.name)}</h4><p class="text-[10px] text-muted-foreground capitalize">${escapeHtml(poi.type.replace('-', ' '))}</p></div>`
      );

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([poi.coordinates.lng, poi.coordinates.lat])
        .setPopup(popup)
        .addTo(m);

      poiMarkers.current.push(marker);
    });
  }, [isMapLoaded]);

  // Biker POIs
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;

    bikerMarkers.current.forEach((marker) => marker.remove());
    bikerMarkers.current = [];

    if (bikerMode) {
      bikerPOIs.forEach((poi) => {
        const el = document.createElement('div');
        el.className = 'w-6 h-6 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-xs text-white font-bold cursor-pointer hover:scale-125 transition-transform';
        el.style.backgroundColor = bikerPinColor[poi.type];
        el.innerHTML = iconSvg(poi.type === 'secure-parking' ? SquareParking : poi.type === 'mechanic' ? Wrench : Zap, 12, '#fff');

        const typeLabel =
          poi.type === 'secure-parking'
            ? 'Secure parking'
            : poi.type === 'mechanic'
            ? 'Mechanic'
            : 'SOS point';

        const popup = new mapboxgl.Popup({ offset: 12 }).setHTML(
          `<div class="p-2.5 max-w-[200px]">
            <h4 class="font-bold text-xs">${escapeHtml(poi.name)}</h4>
            <p class="text-[11px] font-semibold mt-0.5" style="color:${escapeHtml(bikerPinColor[poi.type])}">${escapeHtml(typeLabel)}</p>
            <p class="text-[10px] text-muted-foreground mt-1">${escapeHtml(poi.description)}</p>
          </div>`
        );

        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([poi.coordinates.lng, poi.coordinates.lat])
          .setPopup(popup)
          .addTo(m);

        bikerMarkers.current.push(marker);
      });
    }
  }, [bikerMode, isMapLoaded, mapboxgl]);

  // Pit stops
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;

    pitStopMarkersRef.current.forEach((marker) => marker.remove());
    pitStopMarkersRef.current = [];

    if (showPitStops && pitStops.length > 0) {
      pitStops.forEach((stop) => {
        const el = document.createElement('div');
        const color = pitStopPinColor[stop.category] || EARTH.amber;
        const Icon = pitStopIcons[stop.category] || MapPin;

        el.className = 'w-6 h-6 rounded-full border-2 border-white shadow-md flex items-center justify-center text-xs cursor-pointer hover:scale-125 transition-transform';
        el.style.backgroundColor = color;
        el.innerHTML = iconSvg(Icon, 12, '#fff');

        const crowdBadge =
          stop.crowd_status === 'peaceful'
            ? 'Peaceful right now'
            : stop.crowd_status === 'moderate'
            ? 'Moderately busy'
            : stop.crowd_status === 'crowded'
            ? 'Crowded right now'
            : '';

        const popup = new mapboxgl.Popup({ offset: 12 }).setHTML(
          `<div class="p-2 max-w-[220px]">
            <div class="text-xs font-bold">${escapeHtml(stop.name)}</div>
            <div class="text-[10px] text-muted-foreground capitalize mt-0.5">${escapeHtml(String(stop.category).replace('-', ' '))}</div>
            ${stop.must_try ? `<div class="text-[10px] text-primary mt-1 font-medium">Must try: ${escapeHtml(stop.must_try)}</div>` : ''}
            ${crowdBadge ? `<div class="text-[10px] text-muted-foreground mt-0.5">${crowdBadge}</div>` : ''}
          </div>`
        );

        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([Number(stop.lng), Number(stop.lat)])
          .setPopup(popup)
          .addTo(m);

        pitStopMarkersRef.current.push(marker);
      });
    }
  }, [showPitStops, pitStops, isMapLoaded]);

  // Live SOS markers
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;

    sosMarkers.current.forEach((marker) => marker.remove());
    sosMarkers.current = [];

    if (!bikerMode) return;

    activeSos.forEach((sos) => {
      const el = document.createElement('div');
      el.className = 'w-7 h-7 rounded-full bg-danger border-2 border-brand shadow-xl flex items-center justify-center text-xs text-danger-foreground font-bold animate-ping cursor-pointer';
      el.innerHTML = iconSvg(Siren, 14, '#fff');

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([sos.lng, sos.lat])
        .addTo(m);

      el.addEventListener('click', () => setSelectedSos(sos));
      sosMarkers.current.push(marker);
    });
  }, [activeSos, bikerMode, isMapLoaded, mapboxgl]);

  // Waypoints and route line
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;

    waypointMarkers.current.forEach((marker) => marker.remove());
    waypointMarkers.current = [];

    const validWaypoints = waypoints.filter((wp) => isValidCoordinate(wp.lat, wp.lng));

    validWaypoints.forEach((wp, idx) => {
      const el = document.createElement('div');
      const bgColor =
        wp.type === 'start'
          ? MAP_COLORS.start
          : wp.type === 'end'
          ? MAP_COLORS.end
          : MAP_COLORS.waypoint;

      el.className = 'w-7 h-7 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-xs text-white font-bold';
      el.style.backgroundColor = bgColor;
      el.textContent = wp.type === 'start' ? 'S' : wp.type === 'end' ? 'E' : String(idx);

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([wp.lng, wp.lat])
        .addTo(m);

      waypointMarkers.current.push(marker);
    });

    if (validWaypoints.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      validWaypoints.forEach((wp) => bounds.extend([wp.lng, wp.lat]));
      m.fitBounds(bounds, { padding: 60, maxZoom: 14 });
    }

    // Route polyline
    const coords = routeData?.coordinates;
    const hasLine = coords && coords.length >= 2;

    const geojsonLine: GeoJSON.Feature<GeoJSON.LineString> = {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: hasLine ? coords.map((c) => [c.lng, c.lat]) : [],
      },
    };

    const source = m.getSource(ROUTE_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    if (!source) {
      if (hasLine) {
        m.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data: geojsonLine });
        m.addLayer({
          id: ROUTE_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          paint: {
            'line-color': MAP_COLORS.route,
            'line-width': 4,
            'line-opacity': 0.9,
          },
        });
      }
    } else {
      source.setData(geojsonLine);
    }
  }, [waypoints, routeData?.coordinates, isMapLoaded]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim() || !map.current) return;

    setIsSearching(true);
    try {
      const results = await searchPlaces(searchQuery, { limit: 1 });
      if (results.length > 0) {
        map.current.flyTo({ center: [results[0].lng, results[0].lat], zoom: 12, duration: 1500 });
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleSubmitSos = () => {
    if (!sosPendingLatLng) return;
    createSos.mutate(
      {
        lat: sosPendingLatLng.lat,
        lng: sosPendingLatLng.lng,
        sos_type: sosType,
        message: sosMessage.trim() || undefined,
      },
      {
        onSuccess: () => {
          setSosPendingLatLng(null);
          setSosMessage('');
          setSosType('breakdown');
        },
      }
    );
  };

  return (
    <div className={`relative min-h-[500px] w-full rounded-2xl overflow-hidden border ${className}`}>
      {/* Search Bar */}
      {showSearch && isMapLoaded && (
        <Card className="absolute top-4 left-4 z-10 p-2 bg-background/95 backdrop-blur shadow-md">
          <form onSubmit={handleSearch} className="flex gap-2">
            <Input
              placeholder="Search Northeast destinations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-56 sm:w-72 h-8 text-xs bg-background"
            />
            <Button type="submit" size="sm" className="h-8 text-xs" disabled={isSearching}>
              {isSearching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            </Button>
          </form>
        </Card>
      )}

      {/* Layer Toggles */}
      <Card className="absolute bottom-4 left-4 z-10 p-3 bg-background/95 backdrop-blur shadow-lg space-y-2.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Bike className="h-3.5 w-3.5 text-primary" />
            <span>Bikerhood Mode</span>
          </div>
          <Switch checked={bikerMode} onCheckedChange={setBikerMode} />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Coffee className="h-3.5 w-3.5 text-primary" />
            <span>Pit Stops</span>
          </div>
          <Switch checked={showPitStops} onCheckedChange={setShowPitStops} />
        </div>

        {bikerMode && (
          <Button
            size="sm"
            variant={sosDropMode ? 'destructive' : 'outline'}
            className="w-full h-7 text-xs mt-1"
            onClick={() => setSosDropMode(!sosDropMode)}
          >
            <AlertTriangle className="h-3.5 w-3.5 mr-1 text-danger" />
            {sosDropMode ? 'Cancel SOS Pin' : 'Drop SOS Beacon'}
          </Button>
        )}
      </Card>

      {/* Map container */}
      <div ref={mapContainer} className="w-full h-full min-h-[500px]" />

      {/* SOS confirmation dialog */}
      <Dialog open={Boolean(sosPendingLatLng)} onOpenChange={(open) => !open && setSosPendingLatLng(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Broadcast Emergency SOS
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <Label className="text-xs">Emergency Type</Label>
              <Select value={sosType} onValueChange={setSosType}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="breakdown">Mechanical breakdown</SelectItem>
                  <SelectItem value="medical">Medical emergency</SelectItem>
                  <SelectItem value="fuel">Out of fuel</SelectItem>
                  <SelectItem value="accident">Road accident</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Details (optional)</Label>
              <Textarea
                placeholder="Describe your situation and what help is needed..."
                value={sosMessage}
                onChange={(e) => setSosMessage(e.target.value)}
                className="mt-1 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setSosPendingLatLng(null)}>
                Cancel
              </Button>
              <Button variant="destructive" size="sm" onClick={handleSubmitSos}>
                Broadcast Beacon
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* SOS chat thread modal */}
      {selectedSos && (
        <Dialog open={Boolean(selectedSos)} onOpenChange={(open) => !open && setSelectedSos(null)}>
          <DialogContent className="max-w-lg p-4 overflow-hidden">
            <DialogHeader>
              <DialogTitle className="text-sm font-semibold flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4" />
                SOS Emergency: {sosTypeLabels[selectedSos.sos_type] || selectedSos.sos_type}
              </DialogTitle>
            </DialogHeader>
            {selectedSos.message && (
              <p className="text-xs text-muted-foreground mt-1 bg-muted/40 p-2.5 rounded">
                "{selectedSos.message}"
              </p>
            )}
            <SosChatThread
              sosId={selectedSos.id}
              requesterId={selectedSos.user_id}
            />
          </DialogContent>
        </Dialog>
      )}

      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/95 p-6 text-center z-30">
          <div className="max-w-md space-y-2">
            <AlertCircle className="h-10 w-10 text-primary mx-auto" />
            <p className="text-base font-semibold text-foreground">Map unavailable</p>
            <p className="text-xs text-muted-foreground">{mapError}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default InteractiveMap;
