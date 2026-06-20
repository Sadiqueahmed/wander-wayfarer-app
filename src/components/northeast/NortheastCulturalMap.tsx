import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { MapPin, Layers, PartyPopper, Calendar, X, Route } from 'lucide-react';
import { useGoogleMaps } from '@/config/googleMaps';

/* ─── Tribal regions: approximate polygon boundaries ─── */
const TRIBAL_REGIONS = [
  {
    name: 'Khasi Hills',
    state: 'Meghalaya',
    tribe: 'Khasi',
    color: '#8b5cf6',
    description: 'Matrilineal society known for living root bridges and sacred groves.',
    paths: [
      { lat: 25.75, lng: 91.45 },
      { lat: 25.75, lng: 92.15 },
      { lat: 25.35, lng: 92.15 },
      { lat: 25.25, lng: 91.75 },
      { lat: 25.35, lng: 91.45 },
    ],
  },
  {
    name: 'Garo Hills',
    state: 'Meghalaya',
    tribe: 'Garo',
    color: '#06b6d4',
    description: 'Matrilineal Tibeto-Burman community; hosts the vibrant Wangala harvest festival.',
    paths: [
      { lat: 25.85, lng: 89.85 },
      { lat: 25.85, lng: 90.65 },
      { lat: 25.35, lng: 90.65 },
      { lat: 25.20, lng: 90.25 },
      { lat: 25.35, lng: 89.85 },
    ],
  },
  {
    name: 'Angami Region',
    state: 'Nagaland',
    tribe: 'Angami Naga',
    color: '#ef4444',
    description: 'Warrior tribe famed for Hornbill Festival celebrations and terraced agriculture.',
    paths: [
      { lat: 25.90, lng: 93.90 },
      { lat: 25.90, lng: 94.35 },
      { lat: 25.50, lng: 94.35 },
      { lat: 25.50, lng: 93.90 },
    ],
  },
  {
    name: 'Ao Region',
    state: 'Nagaland',
    tribe: 'Ao Naga',
    color: '#f97316',
    description: 'One of the first Naga tribes to embrace Christianity; known for Moatsu festival.',
    paths: [
      { lat: 26.50, lng: 94.20 },
      { lat: 26.50, lng: 94.70 },
      { lat: 26.15, lng: 94.70 },
      { lat: 26.15, lng: 94.20 },
    ],
  },
  {
    name: 'Mizo Hills',
    state: 'Mizoram',
    tribe: 'Mizo',
    color: '#10b981',
    description: 'Hospitable highland people celebrated for Chapchar Kut spring festival.',
    paths: [
      { lat: 23.95, lng: 92.40 },
      { lat: 23.95, lng: 93.10 },
      { lat: 23.20, lng: 93.10 },
      { lat: 22.80, lng: 92.80 },
      { lat: 23.20, lng: 92.40 },
    ],
  },
  {
    name: 'Apatani Plateau',
    state: 'Arunachal Pradesh',
    tribe: 'Apatani',
    color: '#eab308',
    description: 'UNESCO-recognized sustainable agriculture; famous Ziro Music Festival venue.',
    paths: [
      { lat: 27.70, lng: 93.70 },
      { lat: 27.70, lng: 94.05 },
      { lat: 27.45, lng: 94.05 },
      { lat: 27.45, lng: 93.70 },
    ],
  },
  {
    name: 'Monpa Region',
    state: 'Arunachal Pradesh',
    tribe: 'Monpa',
    color: '#ec4899',
    description: 'Buddhist community; home to Tawang Monastery, the largest in India.',
    paths: [
      { lat: 27.85, lng: 91.55 },
      { lat: 27.85, lng: 92.15 },
      { lat: 27.35, lng: 92.15 },
      { lat: 27.35, lng: 91.55 },
    ],
  },
  {
    name: 'Lepcha & Bhutia',
    state: 'Sikkim',
    tribe: 'Lepcha / Bhutia',
    color: '#14b8a6',
    description: 'Indigenous Sikkimese peoples with deep Buddhist and animistic traditions.',
    paths: [
      { lat: 27.90, lng: 88.30 },
      { lat: 27.90, lng: 88.80 },
      { lat: 27.10, lng: 88.80 },
      { lat: 27.10, lng: 88.30 },
    ],
  },
];

/* ─── Festival data with date ranges ─── */
const FESTIVALS = [
  {
    name: 'Hornbill Festival',
    state: 'Nagaland',
    tribe: 'All Naga tribes',
    lat: 25.67,
    lng: 94.11,
    startMonth: 12,
    startDay: 1,
    endMonth: 12,
    endDay: 10,
    description: '"Festival of Festivals" — 10 days of Naga culture, dance, music & food at Kisama Heritage Village.',
    color: '#ef4444',
  },
  {
    name: 'Ziro Festival of Music',
    state: 'Arunachal Pradesh',
    tribe: 'Apatani',
    lat: 27.59,
    lng: 93.83,
    startMonth: 9,
    startDay: 25,
    endMonth: 9,
    endDay: 29,
    description: 'Outdoor indie-music festival set in the stunning Ziro Valley rice paddies.',
    color: '#eab308',
  },
  {
    name: 'Bihu (Bohag)',
    state: 'Assam',
    tribe: 'Assamese',
    lat: 26.14,
    lng: 91.74,
    startMonth: 4,
    startDay: 14,
    endMonth: 4,
    endDay: 20,
    description: 'Assamese New Year harvest celebration with Bihu folk dance and feasting.',
    color: '#f97316',
  },
  {
    name: 'Wangala Festival',
    state: 'Meghalaya',
    tribe: 'Garo',
    lat: 25.52,
    lng: 90.22,
    startMonth: 11,
    startDay: 8,
    endMonth: 11,
    endDay: 12,
    description: '100-drum post-harvest thanksgiving celebration of the Garo people.',
    color: '#06b6d4',
  },
  {
    name: 'Chapchar Kut',
    state: 'Mizoram',
    tribe: 'Mizo',
    lat: 23.73,
    lng: 92.72,
    startMonth: 3,
    startDay: 1,
    endMonth: 3,
    endDay: 3,
    description: 'Spring festival with bamboo dances, traditional costumes and community feasts.',
    color: '#10b981',
  },
  {
    name: 'Losar',
    state: 'Arunachal Pradesh / Sikkim',
    tribe: 'Monpa / Bhutia',
    lat: 27.59,
    lng: 91.86,
    startMonth: 2,
    startDay: 10,
    endMonth: 2,
    endDay: 17,
    description: 'Tibetan New Year celebrated with cham dances, prayer flags and monastery rituals.',
    color: '#ec4899',
  },
  {
    name: 'Sangai Festival',
    state: 'Manipur',
    tribe: 'Meitei & hill tribes',
    lat: 24.81,
    lng: 93.94,
    startMonth: 11,
    startDay: 21,
    endMonth: 11,
    endDay: 30,
    description: 'Tourism mega-event named after the endangered Sangai deer; showcases all Manipuri cultures.',
    color: '#8b5cf6',
  },
  {
    name: 'Me-Dam-Me-Phi',
    state: 'Assam',
    tribe: 'Tai-Ahom',
    lat: 27.0,
    lng: 94.9,
    startMonth: 1,
    startDay: 31,
    endMonth: 1,
    endDay: 31,
    description: 'Ancestral remembrance day of the Ahom kingdom with rituals at royal burial mounds.',
    color: '#6366f1',
  },
];

type FestivalStatus = 'active' | 'upcoming' | 'past';

function getFestivalStatus(festival: typeof FESTIVALS[0]): FestivalStatus {
  const now = new Date();
  const year = now.getFullYear();
  const start = new Date(year, festival.startMonth - 1, festival.startDay);
  const end = new Date(year, festival.endMonth - 1, festival.endDay, 23, 59, 59);

  if (now >= start && now <= end) return 'active';
  if (now < start) return 'upcoming';
  // If past in current year, show as upcoming for next year
  return 'upcoming';
}

function daysUntilFestival(festival: typeof FESTIVALS[0]): number {
  const now = new Date();
  const year = now.getFullYear();
  let start = new Date(year, festival.startMonth - 1, festival.startDay);
  if (start < now) start = new Date(year + 1, festival.startMonth - 1, festival.startDay);
  return Math.ceil((start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

interface NortheastCulturalMapProps {
  className?: string;
}

const NortheastCulturalMap: React.FC<NortheastCulturalMapProps> = ({ className = '' }) => {
  const navigate = useNavigate();
  const { isLoaded: mapsApiReady, error: mapsApiError } = useGoogleMaps();
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const [showTribes, setShowTribes] = useState(false);
  const [showFestivals, setShowFestivals] = useState(true);

  const polygonsRef = useRef<google.maps.Polygon[]>([]);
  const festivalMarkersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const [selectedRegion, setSelectedRegion] = useState<typeof TRIBAL_REGIONS[0] | null>(null);
  const [selectedFestival, setSelectedFestival] = useState<typeof FESTIVALS[0] | null>(null);

  // Sync API-level errors
  useEffect(() => {
    if (mapsApiError) setMapError(mapsApiError);
  }, [mapsApiError]);

  // Initialise map — only after SDK is ready
  useEffect(() => {
    if (!mapsApiReady || !mapContainer.current) return;

    setMapError(null);

    try {
      mapRef.current = new google.maps.Map(mapContainer.current, {
        center: { lat: 26.2, lng: 92.5 },
        zoom: 7,
        mapTypeControl: false,
        fullscreenControl: true,
        streetViewControl: false,
        zoomControl: true,
      });

      infoWindowRef.current = new google.maps.InfoWindow();
      setIsMapLoaded(true);
    } catch (error) {
      setIsMapLoaded(false);
      setMapError('We could not load the Northeast cultural map. Please verify the Google Maps API configuration.');
      console.error(error);
    }

    return () => {
      polygonsRef.current.forEach((p) => p.setMap(null));
      festivalMarkersRef.current.forEach((m) => m.setMap(null));
    };
  }, [mapsApiReady]);

  // ── Tribal polygons ──
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded) return;

    // Clear previous
    polygonsRef.current.forEach((p) => p.setMap(null));
    polygonsRef.current = [];

    if (!showTribes) return;

    TRIBAL_REGIONS.forEach((region) => {
      const polygon = new google.maps.Polygon({
        paths: region.paths,
        strokeColor: region.color,
        strokeOpacity: 0.85,
        strokeWeight: 2,
        fillColor: region.color,
        fillOpacity: 0.2,
        map: mapRef.current!,
      });

      // Label marker at centroid
      const centroid = region.paths.reduce(
        (acc, p) => ({ lat: acc.lat + p.lat / region.paths.length, lng: acc.lng + p.lng / region.paths.length }),
        { lat: 0, lng: 0 }
      );

      const label = new google.maps.Marker({
        position: centroid,
        map: mapRef.current!,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 0,
        },
        label: {
          text: region.tribe,
          color: region.color,
          fontWeight: 'bold',
          fontSize: '11px',
          className: 'tribal-label',
        },
      });

      polygon.addListener('click', () => {
        setSelectedRegion(region);
        setSelectedFestival(null);
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(`
            <div style="padding:8px;max-width:220px;">
              <h3 style="margin:0 0 4px;font-weight:700;color:${region.color};">${region.tribe}</h3>
              <p style="margin:0 0 2px;font-size:12px;color:#666;">${region.name}, ${region.state}</p>
              <p style="margin:0;font-size:12px;">${region.description}</p>
            </div>
          `);
          infoWindowRef.current.setPosition(centroid);
          infoWindowRef.current.open(mapRef.current!);
        }
      });

      polygonsRef.current.push(polygon as any);
      // Store label marker for cleanup too
      festivalMarkersRef.current.push(label); // reusing ref for convenience
    });
  }, [showTribes, isMapLoaded]);

  // ── Festival markers ──
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded) return;

    // Clear previous festival markers only (not tribe labels when tribes off)
    // We rebuild all festival markers here
    const oldFestival = festivalMarkersRef.current;
    // Keep tribal label markers if tribes are on — simpler: clear all & rebuild tribes too
    festivalMarkersRef.current = [];

    if (!showFestivals) {
      oldFestival.forEach((m) => m.setMap(null));
      return;
    }

    // Remove only markers that aren't polygon labels (polygon labels get recreated in tribes effect)
    oldFestival.forEach((m) => m.setMap(null));

    FESTIVALS.forEach((fest) => {
      const status = getFestivalStatus(fest);
      const isActive = status === 'active';
      const days = daysUntilFestival(fest);

      const marker = new google.maps.Marker({
        position: { lat: fest.lat, lng: fest.lng },
        map: mapRef.current!,
        title: fest.name,
        animation: isActive ? google.maps.Animation.BOUNCE : undefined,
        icon: {
          path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z',
          fillColor: fest.color,
          fillOpacity: 1,
          strokeColor: '#fff',
          strokeWeight: 2,
          scale: isActive ? 1.8 : 1.3,
          anchor: new google.maps.Point(12, 24),
        },
      });

      marker.addListener('click', () => {
        setSelectedFestival(fest);
        setSelectedRegion(null);
        if (infoWindowRef.current) {
          const badge =
            isActive
              ? '<span style="background:#16a34a;color:#fff;padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:600;">🎉 Happening Now!</span>'
              : `<span style="background:#f59e0b;color:#fff;padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:600;">📅 In ${days} days</span>`;

          infoWindowRef.current.setContent(`
            <div style="padding:8px;max-width:240px;">
              <h3 style="margin:0 0 4px;font-weight:700;color:${fest.color};">${fest.name}</h3>
              <p style="margin:0 0 6px;font-size:12px;color:#666;">${fest.state} · ${fest.tribe}</p>
              <div style="margin-bottom:6px;">${badge}</div>
              <p style="margin:0;font-size:12px;">${fest.description}</p>
            </div>
          `);
          infoWindowRef.current.setPosition({ lat: fest.lat, lng: fest.lng });
          infoWindowRef.current.open(mapRef.current!);
        }
      });

      festivalMarkersRef.current.push(marker);
    });
  }, [showFestivals, isMapLoaded]);

  // Sort festivals: active first, then by days-until
  const sortedFestivals = [...FESTIVALS].sort((a, b) => {
    const sa = getFestivalStatus(a);
    const sb = getFestivalStatus(b);
    if (sa === 'active' && sb !== 'active') return -1;
    if (sb === 'active' && sa !== 'active') return 1;
    return daysUntilFestival(a) - daysUntilFestival(b);
  });

  return (
    <div className={`relative min-h-[500px] w-full ${className}`}>
      {/* ── Toggle controls ── */}
      <Card className="absolute top-4 left-4 z-10 bg-background/95 backdrop-blur shadow-lg">
        <CardContent className="p-3 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">Map Layers</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="tribes-toggle" className="text-xs text-muted-foreground cursor-pointer">
              Tribal Regions
            </Label>
            <Switch id="tribes-toggle" checked={showTribes} onCheckedChange={setShowTribes} />
          </div>

          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="festivals-toggle" className="text-xs text-muted-foreground cursor-pointer">
              Festival Pins
            </Label>
            <Switch id="festivals-toggle" checked={showFestivals} onCheckedChange={setShowFestivals} />
          </div>
        </CardContent>
      </Card>

      {/* ── Festival sidebar ── */}
      {showFestivals && (
        <Card className="absolute top-4 right-4 z-10 w-64 max-h-[340px] overflow-y-auto bg-background/95 backdrop-blur shadow-lg">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-3">
              <PartyPopper className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">Festivals</span>
            </div>

            <div className="space-y-2">
              {sortedFestivals.map((fest) => {
                const status = getFestivalStatus(fest);
                const days = daysUntilFestival(fest);
                const isActive = status === 'active';

                return (
                  <div
                    key={fest.name}
                    className={`w-full text-left p-2 rounded-md border transition-colors hover:bg-accent/50 ${
                      selectedFestival?.name === fest.name ? 'border-primary bg-accent/30' : 'border-transparent'
                    }`}
                  >
                    <button
                      onClick={() => {
                        if (mapRef.current) {
                          mapRef.current.panTo({ lat: fest.lat, lng: fest.lng });
                          mapRef.current.setZoom(9);
                        }
                        setSelectedFestival(fest);
                      }}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-xs font-medium text-foreground leading-tight">{fest.name}</span>
                        {isActive ? (
                          <Badge className="text-[10px] px-1.5 py-0 bg-green-600 text-white shrink-0">Live</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 shrink-0">{days}d</Badge>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{fest.state}</p>
                    </button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="w-full mt-1 h-6 text-[10px] text-primary hover:text-primary-foreground hover:bg-primary gap-1"
                      onClick={() => {
                        const params = new URLSearchParams({
                          festival: fest.name,
                          lat: String(fest.lat),
                          lng: String(fest.lng),
                          state: fest.state,
                          startMonth: String(fest.startMonth),
                          startDay: String(fest.startDay),
                          endMonth: String(fest.endMonth),
                          endDay: String(fest.endDay),
                        });
                        navigate(`/plan?${params.toString()}`);
                      }}
                    >
                      <Route className="h-3 w-3" />
                      Plan trip
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Map container ── */}
      <div ref={mapContainer} className="h-full w-full min-h-[400px] md:min-h-[500px] rounded-xl overflow-hidden" />

      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg border bg-background/95 p-6 text-center">
          <div className="max-w-md space-y-2">
            <p className="text-base font-semibold text-foreground">Map unavailable</p>
            <p className="text-sm text-muted-foreground">{mapError}</p>
          </div>
        </div>
      )}

      {/* ── Loading state ── */}
      {!isMapLoaded && !mapError && (
        <div className="absolute inset-0 bg-muted/50 backdrop-blur-sm rounded-lg flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Loading cultural map…</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default NortheastCulturalMap;
