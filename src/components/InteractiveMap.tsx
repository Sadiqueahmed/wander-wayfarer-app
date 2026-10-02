import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, Navigation, Layers, Bike, ShieldCheck, Zap, ParkingCircle, AlertTriangle, Crosshair, X, Phone, Coffee } from 'lucide-react';
import { useMapbox, MAPBOX_STYLE, createDotMarkerEl } from '@/config/mapbox';
import { useSosRequests, SosRequest } from '@/hooks/useSosRequests';
import { formatDistanceToNow } from 'date-fns';
import SosChatThread from '@/components/SosChatThread';
import { supabase } from '@/integrations/supabase/client';
import type mapboxgl from 'mapbox-gl';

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
  };
}

type BikerPOI = {
  name: string;
  coordinates: { lat: number; lng: number };
  type: 'secure-parking' | 'mechanic' | 'sos';
  description: string;
};

const bikerPOIs: BikerPOI[] = [
  { name: "Guwahati Bike Parking Hub", coordinates: { lat: 26.1445, lng: 91.7362 }, type: "secure-parking", description: "24/7 CCTV guarded parking near Paltan Bazaar" },
  { name: "Shillong RE Service Center", coordinates: { lat: 25.5788, lng: 91.8933 }, type: "mechanic", description: "Royal Enfield authorized, open Mon–Sat" },
  { name: "Tezpur Mechanic Garage", coordinates: { lat: 26.6338, lng: 92.8006 }, type: "mechanic", description: "All-brand bike repairs, spares available" },
  { name: "Dimapur Secure Bike Parking", coordinates: { lat: 25.7092, lng: 93.7269 }, type: "secure-parking", description: "Community-verified secure spot near railway station" },
  { name: "Imphal Two-Wheeler Workshop", coordinates: { lat: 24.8170, lng: 93.9368 }, type: "mechanic", description: "Specialist in adventure bikes & KTM" },
  { name: "Brahmaputra Trailhead Parking", coordinates: { lat: 26.1800, lng: 91.7500 }, type: "secure-parking", description: "River-side trail access, secure overnight parking" },
];

const generalPOIs = [
  { name: "Taj Mahal", coordinates: { lat: 27.1751, lng: 78.0421 }, type: "heritage" },
  { name: "Gateway of India", coordinates: { lat: 18.9220, lng: 72.8347 }, type: "landmark" },
  { name: "Red Fort", coordinates: { lat: 28.6562, lng: 77.2410 }, type: "heritage" },
  { name: "Kaziranga National Park", coordinates: { lat: 26.5775, lng: 93.3712 }, type: "nature" },
  { name: "Shillong", coordinates: { lat: 25.5788, lng: 91.8933 }, type: "hill-station" },
  { name: "Tawang Monastery", coordinates: { lat: 27.5856, lng: 91.8622 }, type: "religious" },
  { name: "Majuli Island", coordinates: { lat: 27.0530, lng: 94.2037 }, type: "nature" },
];

const bikerPinColor: Record<string, string> = {
  'secure-parking': '#22d3ee',
  'mechanic': '#84cc16',
  'sos': '#ef4444',
};

const pitStopPinColor: Record<string, string> = {
  'chai-stall': '#f59e0b',
  'dhaba': '#ef4444',
  'momo-point': '#ec4899',
  'mechanic-shop': '#84cc16',
  'viewpoint': '#8b5cf6',
  'fuel-station': '#3b82f6',
  'camping-spot': '#10b981',
};

const pitStopIcons: Record<string, string> = {
  'chai-stall': '☕',
  'dhaba': '🍛',
  'momo-point': '🥟',
  'mechanic-shop': '🔧',
  'viewpoint': '📸',
  'fuel-station': '⛽',
  'camping-spot': '⛺',
};

const sosTypeLabels: Record<string, string> = {
  breakdown: '🔧 Breakdown',
  accident: '🚨 Accident',
  fuel: '⛽ Out of Fuel',
  flat_tire: '🛞 Flat Tire',
  lost: '📍 Lost / Stranded',
  other: '❓ Other',
};

const InteractiveMap: React.FC<InteractiveMapProps> = ({
  className = "",
  showSearch = true,
  showControls = true,
  initialCenter = { lat: 20.5937, lng: 78.9629 },
  initialZoom = 4,
  waypoints = [],
  routeData
}) => {
  const { isLoaded: mapboxReady, error: mapboxApiError, mapboxgl } = useMapbox();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [bikerMode, setBikerMode] = useState(false);
  const waypointMarkers = useRef<mapboxgl.Marker[]>([]);
  const poiMarkers = useRef<mapboxgl.Marker[]>([]);
  const bikerMarkers = useRef<mapboxgl.Marker[]>([]);
  const sosMarkers = useRef<mapboxgl.Marker[]>([]);
  const pitStopMarkersRef = useRef<mapboxgl.Marker[]>([]);

  // Pit stop state
  const [showPitStops, setShowPitStops] = useState(false);
  const [pitStops, setPitStops] = useState<any[]>([]);
  const [selectedPitStop, setSelectedPitStop] = useState<any | null>(null);

  // SOS state
  const [sosDropMode, setSosDropMode] = useState(false);
  const [sosPendingLatLng, setSosPendingLatLng] = useState<{ lat: number; lng: number } | null>(null);
  const [sosType, setSosType] = useState('breakdown');
  const [sosMessage, setSosMessage] = useState('');
  const [selectedSos, setSelectedSos] = useState<SosRequest | null>(null);

  const { sosQuery, createSos, respondToSos, resolveSos } = useSosRequests();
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

  // Render pit stop markers
  useEffect(() => {
    if (!map.current || !isMapLoaded || !mapboxgl) return;
    pitStopMarkersRef.current.forEach(m => m.remove());
    pitStopMarkersRef.current = [];

    if (!showPitStops || pitStops.length === 0) return;

    pitStops.forEach(stop => {
      const color = pitStopPinColor[stop.category] || '#f59e0b';
      const icon = pitStopIcons[stop.category] || '📍';
      const marker = new mapboxgl.Marker({ element: createDotMarkerEl(color, icon, 28) })
        .setLngLat([Number(stop.lng), Number(stop.lat)])
        .addTo(map.current!);

      const crowdBadge = stop.crowd_status === 'peaceful' ? '🟢 Peaceful' :
                          stop.crowd_status === 'moderate' ? '🟡 Moderate' :
                          stop.crowd_status === 'crowded' ? '🔴 Crowded' : '';

      const popup = new mapboxgl.Popup({ offset: 18 }).setHTML(
        `<div style="padding:8px;max-width:220px;">
          <div style="font-size:16px;margin-bottom:4px;">${icon} <strong>${stop.name}</strong></div>
          <div style="font-size:11px;color:#888;text-transform:capitalize;margin-bottom:4px;">${stop.category.replace('-', ' ')}${stop.route_name ? ` • ${stop.route_name}` : ''}</div>
          ${stop.must_try ? `<div style="font-size:12px;margin-bottom:4px;">⭐ Must try: <em>${stop.must_try}</em></div>` : ''}
          ${crowdBadge ? `<div style="font-size:11px;">${crowdBadge}</div>` : ''}
          ${stop.description ? `<div style="font-size:12px;color:#666;margin-top:4px;">${stop.description}</div>` : ''}
          ${stop.upvotes ? `<div style="font-size:11px;color:#888;margin-top:4px;">👍 ${stop.upvotes} upvotes</div>` : ''}
        </div>`
      );
      marker.setPopup(popup);
      pitStopMarkersRef.current.push(marker);
    });
  }, [showPitStops, pitStops, isMapLoaded, mapboxgl]);

  // Sync API-level errors into local state
  useEffect(() => {
    if (mapboxApiError) setMapError(mapboxApiError);
  }, [mapboxApiError]);

  // Map init — only runs once the SDK is ready
  useEffect(() => {
    if (!mapboxReady || !mapboxgl || !mapContainer.current) return;

    setMapError(null);

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: MAPBOX_STYLE,
        center: [initialCenter.lng, initialCenter.lat],
        zoom: initialZoom,
      });
      if (showControls) {
        map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');
        map.current.addControl(new mapboxgl.FullscreenControl(), 'bottom-right');
      }

      map.current.on('load', () => {
        setIsMapLoaded(true);

        generalPOIs.forEach((poi) => {
          const color = poi.type === 'nature' ? '#22c55e' :
                        poi.type === 'heritage' ? '#f59e0b' :
                        poi.type === 'religious' ? '#8b5cf6' : '#3b82f6';
          const marker = new mapboxgl.Marker({ element: createDotMarkerEl(color) })
            .setLngLat([poi.coordinates.lng, poi.coordinates.lat])
            .addTo(map.current!);
          const popup = new mapboxgl.Popup({ offset: 18 }).setHTML(
            `<div style="padding:8px;"><h3 style="font-weight:600;">${poi.name}</h3><p style="font-size:12px;color:#666;text-transform:capitalize;">${poi.type.replace('-', ' ')}</p></div>`
          );
          marker.setPopup(popup);
          poiMarkers.current.push(marker);
        });

        updateWaypointMarkers();
      });
    } catch (error) {
      setIsMapLoaded(false);
      setMapError('We could not load the map. Please verify the Mapbox configuration.');
      console.error('Error loading Mapbox:', error);
    }

    return () => {
      poiMarkers.current.forEach(marker => marker.remove());
      poiMarkers.current = [];
      waypointMarkers.current.forEach(marker => marker.remove());
      waypointMarkers.current = [];
      bikerMarkers.current.forEach(marker => marker.remove());
      bikerMarkers.current = [];
      sosMarkers.current.forEach(marker => marker.remove());
      sosMarkers.current = [];
      pitStopMarkersRef.current.forEach(marker => marker.remove());
      pitStopMarkersRef.current = [];
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapboxReady, mapboxgl]);

  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    if (waypoints.some((waypoint) => waypoint.lat !== 0 && waypoint.lng !== 0)) return;

    map.current.jumpTo({ center: [initialCenter.lng, initialCenter.lat], zoom: initialZoom });
  }, [initialCenter, initialZoom, isMapLoaded, waypoints]);

  // Biker POI markers
  useEffect(() => {
    if (!map.current || !isMapLoaded || !mapboxgl) return;
    bikerMarkers.current.forEach(m => m.remove());
    bikerMarkers.current = [];

    if (bikerMode) {
      bikerPOIs.forEach(poi => {
        const marker = new mapboxgl.Marker({ element: createDotMarkerEl(bikerPinColor[poi.type], undefined, 28) })
          .setLngLat([poi.coordinates.lng, poi.coordinates.lat])
          .addTo(map.current!);
        const typeLabel = poi.type === 'secure-parking' ? '🅿️ Secure Parking' :
                          poi.type === 'mechanic' ? '🔧 Verified Mechanic' : '⚡ SOS Point';
        const popup = new mapboxgl.Popup({ offset: 18 }).setHTML(
          `<div style="padding:8px;"><h3 style="font-weight:600;">${poi.name}</h3><p style="font-size:11px;font-weight:500;color:${bikerPinColor[poi.type]}">${typeLabel}</p><p style="font-size:12px;color:#666;margin-top:4px;">${poi.description}</p></div>`
        );
        marker.setPopup(popup);
        bikerMarkers.current.push(marker);
      });

      map.current.flyTo({ center: [92.5, 26.0], zoom: 7 });
    }
  }, [bikerMode, isMapLoaded, mapboxgl]);

  // Live SOS markers
  useEffect(() => {
    if (!map.current || !isMapLoaded || !mapboxgl) return;
    sosMarkers.current.forEach(m => m.remove());
    sosMarkers.current = [];

    if (!bikerMode) return;

    activeSos.forEach(sos => {
      const el = createDotMarkerEl('#ef4444', '⚡', 34);
      el.style.border = '3px solid #fbbf24';
      el.classList.add('animate-pulse');
      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([sos.lng, sos.lat])
        .addTo(map.current!);

      marker.getElement().addEventListener('click', (ev) => {
        ev.stopPropagation();
        setSelectedSos(sos);
      });
      sosMarkers.current.push(marker);
    });
  }, [activeSos, bikerMode, isMapLoaded, mapboxgl]);

  // SOS drop mode — click to place pin
  useEffect(() => {
    if (!map.current) return;

    const canvas = map.current.getCanvas();

    if (sosDropMode && bikerMode) {
      canvas.style.cursor = 'crosshair';
      const handler = (e: mapboxgl.MapMouseEvent) => {
        setSosPendingLatLng({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        setSosDropMode(false);
      };
      map.current.once('click', handler);
      return () => {
        map.current?.off('click', handler);
        if (map.current) map.current.getCanvas().style.cursor = '';
      };
    }
    canvas.style.cursor = '';
  }, [sosDropMode, bikerMode]);

  const handleSubmitSos = () => {
    if (!sosPendingLatLng) return;
    createSos.mutate({
      lat: sosPendingLatLng.lat,
      lng: sosPendingLatLng.lng,
      sos_type: sosType,
      message: sosMessage.trim() || undefined,
    }, {
      onSuccess: () => {
        setSosPendingLatLng(null);
        setSosMessage('');
        setSosType('breakdown');
      }
    });
  };

  const handleSosCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setSosPendingLatLng({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          map.current?.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 14 });
        },
        () => {
          setSosDropMode(true);
        }
      );
    } else {
      setSosDropMode(true);
    }
  };

  const updateWaypointMarkers = () => {
    if (!map.current || !mapboxgl) return;
    waypointMarkers.current.forEach(marker => marker.remove());
    waypointMarkers.current = [];

    waypoints.forEach((waypoint) => {
      if (waypoint.lat !== 0 && waypoint.lng !== 0) {
        const color = waypoint.type === 'start' ? '#22c55e' :
                      waypoint.type === 'end' ? '#ef4444' : '#3b82f6';
        const marker = new mapboxgl.Marker({ element: createDotMarkerEl(color, undefined, 30) })
          .setLngLat([waypoint.lng, waypoint.lat])
          .addTo(map.current!);
        const popup = new mapboxgl.Popup({ offset: 20 }).setHTML(
          `<div style="padding:8px;"><h3 style="margin:0 0 4px 0;font-size:14px;font-weight:bold;">${waypoint.name}</h3><p style="margin:0;font-size:12px;color:#666;">${waypoint.type.charAt(0).toUpperCase() + waypoint.type.slice(1)} point</p></div>`
        );
        marker.setPopup(popup);
        waypointMarkers.current.push(marker);
      }
    });

    if (waypoints.length > 0) {
      const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
      if (validWaypoints.length > 0) {
        const bounds = new mapboxgl.LngLatBounds();
        validWaypoints.forEach(waypoint => bounds.extend([waypoint.lng, waypoint.lat]));
        map.current!.fitBounds(bounds, { padding: 60, maxZoom: 15 });
      }
    }
  };

  useEffect(() => { updateWaypointMarkers(); }, [waypoints, isMapLoaded]);

  const handleSearch = async () => {
    if (!searchQuery.trim() || !map.current) return;
    try {
      const { data, error } = await supabase.functions.invoke('geocoding', {
        body: { address: searchQuery },
      });
      if (error) throw error;
      const loc = data?.results?.[0]?.geometry?.location;
      if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
        map.current.flyTo({ center: [loc.lng, loc.lat], zoom: 12 });
      }
    } catch (err) {
      console.error('Map search failed:', err);
    }
  };

  return (
    <div className={`relative min-h-[500px] w-full ${className}`}>
      {showSearch && isMapLoaded && (
        <Card className="absolute top-4 left-4 z-10 p-2 bg-background/95 backdrop-blur">
          <div className="flex gap-2">
            <Input
              type="text"
              placeholder="Search destinations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              className="w-64"
            />
            <Button onClick={handleSearch} size="sm">
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {isMapLoaded && (
        <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
          {/* Biker Mode toggle */}
          <Card className="p-2.5 bg-background/95 backdrop-blur flex items-center gap-2">
            <Bike className="h-4 w-4 text-neon-orange" />
            <Label className="text-xs font-medium cursor-pointer" htmlFor="biker-mode">Biker Mode</Label>
            <Switch id="biker-mode" checked={bikerMode} onCheckedChange={setBikerMode} />
          </Card>

          {bikerMode && (
            <>
              <Card className="p-2 bg-background/95 backdrop-blur space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5"><ParkingCircle className="h-3.5 w-3.5 text-neon-cyan" /> Secure Parking</div>
                <div className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-neon-lime" /> Verified Mechanic</div>
                <div className="flex items-center gap-1.5"><Zap className="h-3.5 w-3.5 text-destructive" /> SOS Point</div>
                {activeSos.length > 0 && (
                  <div className="flex items-center gap-1.5 text-destructive font-bold">
                    <AlertTriangle className="h-3.5 w-3.5 animate-pulse" /> {activeSos.length} Active SOS
                  </div>
                )}
              </Card>

              {/* SOS Drop Button */}
              {sosDropMode ? (
                <Card className="p-2 bg-destructive/10 border-destructive/30 backdrop-blur">
                  <div className="flex items-center gap-2 text-xs text-destructive font-medium">
                    <Crosshair className="h-4 w-4 animate-pulse" />
                    <span>Click map to drop SOS pin</span>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setSosDropMode(false)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              ) : (
                <Button
                  onClick={handleSosCurrentLocation}
                  className="bg-destructive hover:bg-destructive/90 text-destructive-foreground gap-1.5 font-bold text-xs"
                  size="sm"
                >
                  <Zap className="h-4 w-4" /> Drop SOS
                </Button>
              )}
            </>
          )}

          {/* Pit Stops toggle */}
          <Card className="p-2.5 bg-background/95 backdrop-blur flex items-center gap-2">
            <Coffee className="h-4 w-4 text-amber-500" />
            <Label className="text-xs font-medium cursor-pointer" htmlFor="pit-stops">Pit Stops</Label>
            <Switch id="pit-stops" checked={showPitStops} onCheckedChange={setShowPitStops} />
          </Card>

          {showPitStops && pitStops.length > 0 && (
            <Card className="p-2 bg-background/95 backdrop-blur space-y-1 text-xs max-w-[180px]">
              <p className="font-semibold text-[11px] text-muted-foreground uppercase tracking-wide mb-1">Pit Stop Legend</p>
              <div className="flex items-center gap-1.5"><span>☕</span> <span className="text-amber-500">Chai Stall</span></div>
              <div className="flex items-center gap-1.5"><span>🍛</span> <span className="text-red-500">Dhaba</span></div>
              <div className="flex items-center gap-1.5"><span>🥟</span> <span className="text-pink-500">Momo Point</span></div>
              <div className="flex items-center gap-1.5"><span>🔧</span> <span className="text-lime-500">Mechanic</span></div>
              <div className="flex items-center gap-1.5"><span>📸</span> <span className="text-violet-500">Viewpoint</span></div>
              <div className="flex items-center gap-1.5"><span>⛽</span> <span className="text-blue-500">Fuel Station</span></div>
              <div className="flex items-center gap-1.5"><span>⛺</span> <span className="text-emerald-500">Camping</span></div>
              <p className="text-[10px] text-muted-foreground mt-1">{pitStops.length} stops loaded</p>
            </Card>
          )}

          <Button variant="outline" size="sm" className="bg-background/95 backdrop-blur">
            <Layers className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" className="bg-background/95 backdrop-blur">
            <Navigation className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* SOS Creation Dialog */}
      <Dialog open={!!sosPendingLatLng} onOpenChange={(open) => { if (!open) setSosPendingLatLng(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Zap className="h-5 w-5" /> Send SOS Request
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm">
              <p className="font-medium text-destructive">📍 Pin location set</p>
              <p className="text-xs text-muted-foreground mt-1">
                {sosPendingLatLng?.lat.toFixed(4)}, {sosPendingLatLng?.lng.toFixed(4)}
              </p>
            </div>

            <div>
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">What happened?</Label>
              <Select value={sosType} onValueChange={setSosType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(sosTypeLabels).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">Details (optional)</Label>
              <Textarea
                value={sosMessage}
                onChange={e => setSosMessage(e.target.value)}
                placeholder="e.g., Chain broke near Nongpoh, need a tow..."
                rows={3}
              />
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setSosPendingLatLng(null)}>Cancel</Button>
              <Button
                className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground font-bold gap-1.5"
                onClick={handleSubmitSos}
                disabled={createSos.isPending}
              >
                <Zap className="h-4 w-4" />
                {createSos.isPending ? "Sending..." : "Send SOS"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* SOS Detail Dialog (when clicking an active SOS marker) */}
      <Dialog open={!!selectedSos} onOpenChange={(open) => { if (!open) setSelectedSos(null); }}>
        <DialogContent className="sm:max-w-md">
          {selectedSos && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="h-5 w-5 animate-pulse" />
                  Active SOS — {sosTypeLabels[selectedSos.sos_type] || selectedSos.sos_type}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="h-10 w-10 rounded-full bg-destructive/20 flex items-center justify-center text-destructive font-bold">
                      {(selectedSos.profile?.full_name || "?")[0]?.toUpperCase()}
                    </div>
                    <div>
                      <p className="font-semibold">{selectedSos.profile?.full_name || "Fellow Rider"}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(selectedSos.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                  {selectedSos.message && (
                    <p className="text-sm mt-2">{selectedSos.message}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-2">
                    📍 {selectedSos.lat.toFixed(4)}, {selectedSos.lng.toFixed(4)}
                  </p>
                </div>

                {selectedSos.responder_id ? (
                  <Badge className="bg-neon-lime text-asphalt w-full justify-center py-2">
                    ✅ A rider is responding!
                  </Badge>
                ) : (
                  <Button
                    className="w-full bg-neon-orange hover:opacity-90 text-asphalt font-bold gap-2"
                    onClick={() => {
                      respondToSos.mutate(selectedSos.id);
                      setSelectedSos(null);
                    }}
                    disabled={respondToSos.isPending}
                  >
                    <Phone className="h-4 w-4" />
                    I'm on my way — Respond
                  </Button>
                )}

                <Button
                  variant="outline"
                  className="w-full text-xs"
                  onClick={() => {
                    resolveSos.mutate(selectedSos.id);
                    setSelectedSos(null);
                  }}
                >
                  Mark as Resolved
                </Button>

                <SosChatThread sosId={selectedSos.id} requesterId={selectedSos.user_id} />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Active SOS sidebar list (bottom-left) */}
      {bikerMode && activeSos.length > 0 && isMapLoaded && (
        <Card className="absolute bottom-4 left-4 z-10 p-3 bg-background/95 backdrop-blur max-w-xs max-h-48 overflow-y-auto space-y-2">
          <p className="text-xs font-bold text-destructive flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5" /> Live SOS ({activeSos.length})
          </p>
          {activeSos.map(sos => (
            <button
              key={sos.id}
              onClick={() => {
                setSelectedSos(sos);
                map.current?.flyTo({ center: [sos.lng, sos.lat], zoom: 13 });
              }}
              className="w-full text-left p-2 rounded-md bg-destructive/5 hover:bg-destructive/10 border border-destructive/10 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">{sosTypeLabels[sos.sos_type] || sos.sos_type}</span>
                <span className="text-[10px] text-muted-foreground">
                  {formatDistanceToNow(new Date(sos.created_at), { addSuffix: true })}
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                {sos.profile?.full_name || "Rider"} • {sos.message || "No details"}
              </p>
            </button>
          ))}
        </Card>
      )}

      <div ref={mapContainer} className="h-full w-full min-h-[400px] md:min-h-[500px] rounded-xl overflow-hidden" />

      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg border bg-background/95 p-6 text-center">
          <div className="max-w-md space-y-2">
            <p className="text-base font-semibold text-foreground">Map unavailable</p>
            <p className="text-sm text-muted-foreground">{mapError}</p>
          </div>
        </div>
      )}

      {!isMapLoaded && !mapError && (
        <div className="absolute inset-0 bg-muted/50 backdrop-blur-sm rounded-lg flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-sm text-muted-foreground">Loading map...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default InteractiveMap;
