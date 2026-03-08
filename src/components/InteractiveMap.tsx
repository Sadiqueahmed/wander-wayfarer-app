import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Search, Navigation, Layers, Settings } from 'lucide-react';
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

const InteractiveMap: React.FC<InteractiveMapProps> = ({
  className = "",
  showSearch = true,
  showControls = true,
  initialCenter = { lat: 20.5937, lng: 78.9629 }, // Center of India
  initialZoom = 4,
  waypoints = [],
  routeData
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const waypointMarkers = useRef<google.maps.Marker[]>([]);
  const poiMarkers = useRef<google.maps.Marker[]>([]);

  // Sample POI data for India
  const samplePOIs = [
    { name: "Taj Mahal", coordinates: { lat: 27.1751, lng: 78.0421 }, type: "heritage" },
    { name: "Gateway of India", coordinates: { lat: 18.9220, lng: 72.8347 }, type: "landmark" },
    { name: "Red Fort", coordinates: { lat: 28.6562, lng: 77.2410 }, type: "heritage" },
    { name: "Kaziranga National Park", coordinates: { lat: 26.5775, lng: 93.3712 }, type: "nature" },
    { name: "Shillong", coordinates: { lat: 25.5788, lng: 91.8933 }, type: "hill-station" },
    { name: "Tawang Monastery", coordinates: { lat: 27.5856, lng: 91.8622 }, type: "religious" },
    { name: "Majuli Island", coordinates: { lat: 27.0530, lng: 94.2037 }, type: "nature" },
    // Biker-Friendly POIs
    { name: "Guwahati Bike Parking Hub", coordinates: { lat: 26.1445, lng: 91.7362 }, type: "biker-friendly" },
    { name: "Shillong Royal Enfield Service", coordinates: { lat: 25.5788, lng: 91.8933 }, type: "biker-friendly" },
    { name: "Tezpur Mechanic Garage", coordinates: { lat: 26.6338, lng: 92.8006 }, type: "biker-friendly" },
    { name: "Dimapur Secure Bike Parking", coordinates: { lat: 25.7092, lng: 93.7269 }, type: "biker-friendly" },
    { name: "Imphal Two-Wheeler Workshop", coordinates: { lat: 24.8170, lng: 93.9368 }, type: "biker-friendly" },
  ];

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

      // Add POI markers
      samplePOIs.forEach((poi) => {
        const marker = new google.maps.Marker({
          position: poi.coordinates,
          map: map.current!,
          title: poi.name,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: poi.type === 'nature' ? '#22c55e' : 
                      poi.type === 'heritage' ? '#f59e0b' :
                      poi.type === 'religious' ? '#8b5cf6' :
                      poi.type === 'biker-friendly' ? '#ea580c' : '#3b82f6',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2
          }
        });

        const infoWindow = new google.maps.InfoWindow({
          content: `
            <div class="p-2">
              <h3 class="font-semibold">${poi.name}</h3>
              <p class="text-sm text-gray-600 capitalize">${poi.type.replace('-', ' ')}</p>
            </div>
          `
        });

        marker.addListener('click', () => {
          infoWindow.open(map.current!, marker);
        });

        poiMarkers.current.push(marker);
      });

      setIsMapLoaded(true);
      
      // Initialize waypoints if provided
      updateWaypointMarkers();
    }).catch((error) => {
      console.error('Error loading Google Maps:', error);
    });

    return () => {
      poiMarkers.current.forEach(marker => marker.setMap(null));
      poiMarkers.current = [];
      waypointMarkers.current.forEach(marker => marker.setMap(null));
      waypointMarkers.current = [];
    };
  }, [initialCenter, initialZoom, showControls]);

  const updateWaypointMarkers = () => {
    if (!map.current || !isMapLoaded) return;

    // Clear existing waypoint markers
    waypointMarkers.current.forEach(marker => marker.setMap(null));
    waypointMarkers.current = [];

    // Add waypoint markers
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
          content: `<div style="padding: 8px;">
            <h3 style="margin: 0 0 4px 0; font-size: 14px; font-weight: bold;">${waypoint.name}</h3>
            <p style="margin: 0; font-size: 12px; color: #666;">${waypoint.type.charAt(0).toUpperCase() + waypoint.type.slice(1)} point</p>
          </div>`
        });

        marker.addListener('click', () => {
          infoWindow.open(map.current, marker);
        });

        waypointMarkers.current.push(marker);
      }
    });

    // Fit map to show all waypoints if they exist
    if (waypoints.length > 0) {
      const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
      if (validWaypoints.length > 0) {
        const bounds = new google.maps.LatLngBounds();
        validWaypoints.forEach(waypoint => {
          bounds.extend({ lat: waypoint.lat, lng: waypoint.lng });
        });
        
        map.current.fitBounds(bounds);
        // Set a max zoom level to avoid zooming in too much for close waypoints
        google.maps.event.addListenerOnce(map.current, 'bounds_changed', () => {
          if (map.current && map.current.getZoom()! > 15) {
            map.current.setZoom(15);
          }
        });
      }
    }
  };

  // Update waypoint markers when waypoints change
  useEffect(() => {
    updateWaypointMarkers();
  }, [waypoints, isMapLoaded]);

  const handleSearch = () => {
    if (!searchQuery.trim() || !map.current) return;

    const service = new google.maps.places.PlacesService(map.current);
    const request = {
      query: searchQuery,
      fields: ['name', 'geometry']
    };

    service.textSearch(request, (results, status) => {
      if (status === google.maps.places.PlacesServiceStatus.OK && results && results[0]) {
        const place = results[0];
        if (place.geometry?.location) {
          map.current?.setCenter(place.geometry.location);
          map.current?.setZoom(12);
        }
      }
    });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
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
              onKeyPress={handleKeyPress}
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
          <Button variant="outline" size="sm" className="bg-background/95 backdrop-blur">
            <Layers className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" className="bg-background/95 backdrop-blur">
            <Navigation className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" className="bg-background/95 backdrop-blur">
            <Settings className="h-4 w-4" />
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
