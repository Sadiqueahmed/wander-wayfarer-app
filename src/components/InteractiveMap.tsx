import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, Navigation, Layers, Bike, ShieldCheck, Zap, ParkingCircle, AlertTriangle, Crosshair, X, Phone, Coffee, Fuel, UtensilsCrossed, Tent, Star } from 'lucide-react';
import { useGoogleMaps } from '@/config/googleMaps';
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
  const { isLoaded: mapsApiReady, error: mapsApiError } = useGoogleMaps();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [bikerMode, setBikerMode] = useState(false);
  const waypointMarkers = useRef<google.maps.Marker[]>([]);
  const poiMarkers = useRef<google.maps.Marker[]>([]);
  const bikerMarkers = useRef<google.maps.Marker[]>([]);
  const sosMarkers = useRef<google.maps.Marker[]>([]);
  const pitStopMarkersRef = useRef<google.maps.Marker[]>([]);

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
  const sosClickListener = useRef<google.maps.MapsEventListener | null>(null);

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
    if (!map.current || !isMapLoaded) return;
    pitStopMarkersRef.current.forEach(m => m.setMap(null));
    pitStopMarkersRef.current = [];

    if (!showPitStops || pitStops.length === 0) return;

    pitStops.forEach(stop => {
      const color = pitStopPinColor[stop.category] || '#f59e0b';
      const icon = pitStopIcons[stop.category] || '📍';
      const marker = new google.maps.Marker({
        position: { lat: Number(stop.lat), lng: Number(stop.lng) },
        map: map.current!,
        title: stop.name,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 10,
          fillColor: color,
          fillOpacity: 0.9,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        },
      });

      const crowdBadge = stop.crowd_status === 'peaceful' ? '🟢 Peaceful' :
                          stop.crowd_status === 'moderate' ? '🟡 Moderate' :
                          stop.crowd_status === 'crowded' ? '🔴 Crowded' : '';

      const infoWindow = new google.maps.InfoWindow({
        content: `<div style="padding:8px;max-width:220px;">
          <div style="font-size:16px;margin-bottom:4px;">${icon} <strong>${stop.name}</strong></div>
          <div style="font-size:11px;color:#888;text-transform:capitalize;margin-bottom:4px;">${stop.category.replace('-', ' ')}${stop.route_name ? ` • ${stop.route_name}` : ''}</div>
          ${stop.must_try ? `<div style="font-size:12px;margin-bottom:4px;">⭐ Must try: <em>${stop.must_try}</em></div>` : ''}
          ${crowdBadge ? `<div style="font-size:11px;">${crowdBadge}</div>` : ''}
          ${stop.description ? `<div style="font-size:12px;color:#666;margin-top:4px;">${stop.description}</div>` : ''}
          ${stop.upvotes ? `<div style="font-size:11px;color:#888;margin-top:4px;">👍 ${stop.upvotes} upvotes</div>` : ''}
        </div>`
      });

      marker.addListener('click', () => infoWindow.open(map.current!, marker));
      pitStopMarkersRef.current.push(marker);
    });
  }, [showPitStops, pitStops, isMapLoaded]);

  // Sync API-level errors into local state
  useEffect(() => {
    if (mapsApiError) setMapError(mapsApiError);
  }, [mapsApiError]);

  // Map init — only runs once the SDK is ready
  useEffect(() => {
    if (!mapsApiReady || !mapContainer.current) return;

    setMapError(null);

    try {
      map.current = new google.maps.Map(mapContainer.current, {
        center: initialCenter,
        zoom: initialZoom,
        mapTypeControl: showControls,
        fullscreenControl: showControls,
        streetViewControl: showControls,
        zoomControl: showControls,
      });

      generalPOIs.forEach((poi) => {
        const marker = new google.maps.Marker({
          position: poi.coordinates,
          map: map.current!,
          title: poi.name,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: poi.type === 'nature' ? '#22c55e' :
                      poi.type === 'heritage' ? '#f59e0b' :
                      poi.type === 'religious' ? '#8b5cf6' : '#3b82f6',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2
          }
        });
        const infoWindow = new google.maps.InfoWindow({
          content: `<div class="p-2"><h3 class="font-semibold">${poi.name}</h3><p class="text-sm text-gray-600 capitalize">${poi.type.replace('-', ' ')}</p></div>`
        });
        marker.addListener('click', () => infoWindow.open(map.current!, marker));
        poiMarkers.current.push(marker);
      });

      setIsMapLoaded(true);
      updateWaypointMarkers();
    } catch (error) {
      setIsMapLoaded(false);
      setMapError('We could not load Google Maps. Please verify the API key and enabled Google Maps libraries.');
      console.error('Error loading Google Maps:', error);
    }

    return () => {
      poiMarkers.current.forEach(marker => marker.setMap(null));
      poiMarkers.current = [];
      waypointMarkers.current.forEach(marker => marker.setMap(null));
      waypointMarkers.current = [];
      bikerMarkers.current.forEach(marker => marker.setMap(null));
      bikerMarkers.current = [];
      sosMarkers.current.forEach(marker => marker.setMap(null));
      sosMarkers.current = [];
      pitStopMarkersRef.current.forEach(marker => marker.setMap(null));
      pitStopMarkersRef.current = [];
    };
  }, [mapsApiReady, initialCenter, initialZoom, showControls]);

  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    if (waypoints.some((waypoint) => waypoint.lat !== 0 && waypoint.lng !== 0)) return;

    map.current.setCenter(initialCenter);
    map.current.setZoom(initialZoom);
  }, [initialCenter, initialZoom, isMapLoaded, waypoints]);

  // Biker POI markers
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    bikerMarkers.current.forEach(m => m.setMap(null));
    bikerMarkers.current = [];

    if (bikerMode) {
      bikerPOIs.forEach(poi => {
        const marker = new google.maps.Marker({
          position: poi.coordinates,
          map: map.current!,
          title: poi.name,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: bikerPinColor[poi.type],
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          },
        });
        const typeLabel = poi.type === 'secure-parking' ? '🅿️ Secure Parking' :
                          poi.type === 'mechanic' ? '🔧 Verified Mechanic' : '⚡ SOS Point';
        const infoWindow = new google.maps.InfoWindow({
          content: `<div class="p-2"><h3 class="font-semibold">${poi.name}</h3><p class="text-xs font-medium" style="color:${bikerPinColor[poi.type]}">${typeLabel}</p><p class="text-sm text-gray-600 mt-1">${poi.description}</p></div>`
        });
        marker.addListener('click', () => infoWindow.open(map.current!, marker));
        bikerMarkers.current.push(marker);
      });

      map.current.setCenter({ lat: 26.0, lng: 92.5 });
      map.current.setZoom(7);
    }
  }, [bikerMode, isMapLoaded]);

  // Live SOS markers
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    sosMarkers.current.forEach(m => m.setMap(null));
    sosMarkers.current = [];

    if (!bikerMode) return;

    activeSos.forEach(sos => {
      const marker = new google.maps.Marker({
        position: { lat: sos.lat, lng: sos.lng },
        map: map.current!,
        title: `SOS: ${sosTypeLabels[sos.sos_type] || sos.sos_type}`,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 14,
          fillColor: '#ef4444',
          fillOpacity: 0.9,
          strokeColor: '#fbbf24',
          strokeWeight: 3,
        },
        animation: google.maps.Animation.BOUNCE,
      });

      marker.addListener('click', () => setSelectedSos(sos));
      sosMarkers.current.push(marker);
    });
  }, [activeSos, bikerMode, isMapLoaded]);

  // SOS drop mode — click to place pin
  useEffect(() => {
    if (!map.current) return;

    // Remove previous listener
    if (sosClickListener.current) {
      google.maps.event.removeListener(sosClickListener.current);
      sosClickListener.current = null;
    }

    if (sosDropMode && bikerMode) {
      map.current.setOptions({ draggableCursor: 'crosshair' });
      sosClickListener.current = map.current.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (e.latLng) {
          setSosPendingLatLng({ lat: e.latLng.lat(), lng: e.latLng.lng() });
          setSosDropMode(false);
        }
      });
    } else {
      map.current.setOptions({ draggableCursor: undefined });
    }

    return () => {
      if (sosClickListener.current) {
        google.maps.event.removeListener(sosClickListener.current);
        sosClickListener.current = null;
      }
    };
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
          map.current?.setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          map.current?.setZoom(14);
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
    if (!map.current || !isMapLoaded) return;
    waypointMarkers.current.forEach(marker => marker.setMap(null));
    waypointMarkers.current = [];

    waypoints.forEach((waypoint) => {
      if (waypoint.lat !== 0 && waypoint.lng !== 0) {
        const marker = new google.maps.Marker({
          position: { lat: waypoint.lat, lng: waypoint.lng },
          map: map.current,
          title: waypoint.name,
          icon: {
            url: waypoint.type === 'start' ? 'https://maps.google.com/mapfiles/ms/icons/green-dot.png' :
                 waypoint.type === 'end' ? 'https://maps.google.com/mapfiles/ms/icons/red-dot.png' :
                 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png',
            scaledSize: new google.maps.Size(32, 32)
          }
        });
        const infoWindow = new google.maps.InfoWindow({
          content: `<div style="padding: 8px;"><h3 style="margin: 0 0 4px 0; font-size: 14px; font-weight: bold;">${waypoint.name}</h3><p style="margin: 0; font-size: 12px; color: #666;">${waypoint.type.charAt(0).toUpperCase() + waypoint.type.slice(1)} point</p></div>`
        });
        marker.addListener('click', () => infoWindow.open(map.current, marker));
        waypointMarkers.current.push(marker);
      }
    });

    if (waypoints.length > 0) {
      const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
      if (validWaypoints.length > 0) {
        const bounds = new google.maps.LatLngBounds();
        validWaypoints.forEach(waypoint => bounds.extend({ lat: waypoint.lat, lng: waypoint.lng }));
        map.current!.fitBounds(bounds);
        google.maps.event.addListenerOnce(map.current!, 'bounds_changed', () => {
          if (map.current && map.current.getZoom()! > 15) map.current.setZoom(15);
        });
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
        map.current.setCenter({ lat: loc.lat, lng: loc.lng });
        map.current.setZoom(12);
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
                map.current?.setCenter({ lat: sos.lat, lng: sos.lng });
                map.current?.setZoom(13);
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
