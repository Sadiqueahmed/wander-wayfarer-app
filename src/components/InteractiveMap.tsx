import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Search, Navigation, Layers, Settings, Bike, ShieldCheck, Zap, ParkingCircle } from 'lucide-react';
import { getGoogleMapsLoader } from '@/config/googleMaps';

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
  { name: "Nongpoh Emergency SOS Point", coordinates: { lat: 25.8973, lng: 91.8760 }, type: "sos", description: "Active help relay — call for tow or first aid" },
  { name: "Kaziranga Highway SOS", coordinates: { lat: 26.5775, lng: 93.3712 }, type: "sos", description: "Biker SOS relay near Kaziranga gate" },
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
  'secure-parking': '#22d3ee',   // cyan
  'mechanic': '#84cc16',          // lime
  'sos': '#ef4444',               // red
};
const bikerPinIcon: Record<string, string> = {
  'secure-parking': 'P',
  'mechanic': '🔧',
  'sos': '⚡',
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
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [bikerMode, setBikerMode] = useState(false);
  const waypointMarkers = useRef<google.maps.Marker[]>([]);
  const poiMarkers = useRef<google.maps.Marker[]>([]);
  const bikerMarkers = useRef<google.maps.Marker[]>([]);

  useEffect(() => {
    if (!mapContainer.current) return;

    getGoogleMapsLoader().then(() => {
      if (!mapContainer.current) return;

      map.current = new google.maps.Map(mapContainer.current, {
        center: initialCenter,
        zoom: initialZoom,
        mapTypeControl: showControls,
        fullscreenControl: showControls,
        streetViewControl: showControls,
        zoomControl: showControls,
      });

      // General POIs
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
    }).catch((error) => {
      console.error('Error loading Google Maps:', error);
    });

    return () => {
      poiMarkers.current.forEach(marker => marker.setMap(null));
      poiMarkers.current = [];
      waypointMarkers.current.forEach(marker => marker.setMap(null));
      waypointMarkers.current = [];
      bikerMarkers.current.forEach(marker => marker.setMap(null));
      bikerMarkers.current = [];
    };
  }, [initialCenter, initialZoom, showControls]);

  // Toggle biker markers on bikerMode change
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    // Clear existing biker markers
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

      // Zoom to NE India when biker mode turns on
      map.current.setCenter({ lat: 26.0, lng: 92.5 });
      map.current.setZoom(7);
    }
  }, [bikerMode, isMapLoaded]);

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
        map.current.fitBounds(bounds);
        google.maps.event.addListenerOnce(map.current, 'bounds_changed', () => {
          if (map.current && map.current.getZoom()! > 15) map.current.setZoom(15);
        });
      }
    }
  };

  useEffect(() => { updateWaypointMarkers(); }, [waypoints, isMapLoaded]);

  const handleSearch = () => {
    if (!searchQuery.trim() || !map.current) return;
    const service = new google.maps.places.PlacesService(map.current);
    service.textSearch({ query: searchQuery, fields: ['name', 'geometry'] }, (results, status) => {
      if (status === google.maps.places.PlacesServiceStatus.OK && results?.[0]?.geometry?.location) {
        map.current?.setCenter(results[0].geometry.location);
        map.current?.setZoom(12);
      }
    });
  };

  return (
    <div className={`relative ${className}`}>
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
            <Card className="p-2 bg-background/95 backdrop-blur space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5"><ParkingCircle className="h-3.5 w-3.5 text-neon-cyan" /> Secure Parking</div>
              <div className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-neon-lime" /> Verified Mechanic</div>
              <div className="flex items-center gap-1.5"><Zap className="h-3.5 w-3.5 text-destructive" /> SOS Point</div>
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

      <div ref={mapContainer} className="w-full h-full rounded-lg" />
      
      {!isMapLoaded && (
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
