import React, { useEffect, useRef, useState, useMemo } from 'react';
import { EARTH } from "@/lib/palette";
import { iconSvg } from '@/lib/map/markerIcon';
import { useNavigate } from 'react-router-dom';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { MapPin, Layers, PartyPopper, Calendar, X, Route, AlertCircle } from 'lucide-react';
import { MAPBOX_TOKEN, isMapboxConfigured, MAP_STYLES, NORTHEAST_CENTER, MAPBOX_NOT_CONFIGURED_MESSAGE, MAP_DEVICE_UNSUPPORTED_MESSAGE } from '@/config/mapbox';
import { createMapSafely } from '@/lib/mapbox/gl';

/* ─── Tribal regions: approximate polygon boundaries ─── */
const TRIBAL_REGIONS = [
  {
    name: 'Khasi Hills',
    state: 'Meghalaya',
    tribe: 'Khasi',
    color: EARTH.plum,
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
    color: EARTH.river,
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
    color: 'hsl(var(--danger))',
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
    color: EARTH.clay,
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
    color: 'hsl(var(--safe))',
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
    color: EARTH.ochre,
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
    color: EARTH.plum,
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
    color: EARTH.forest,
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
    color: 'hsl(var(--danger))',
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
    color: EARTH.ochre,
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
    color: EARTH.clay,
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
    color: EARTH.river,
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
    color: 'hsl(var(--safe))',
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
    color: EARTH.plum,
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
    color: EARTH.plum,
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
    color: EARTH.slate,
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
  return 'upcoming';
}

function daysUntilFestival(festival: typeof FESTIVALS[0]): number {
  const now = new Date();
  const year = now.getFullYear();
  let start = new Date(year, festival.startMonth - 1, festival.startDay);
  if (start < now) start = new Date(year + 1, festival.startMonth - 1, festival.startDay);
  return Math.ceil((start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function pinSvg(color: string, scale = 1): string {
  const w = Math.round(24 * scale);
  const h = Math.round(32 * scale);
  return (
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 24 32"><path d="M12 0C5.4 0 0 5.4 0 12c0 8.4 12 20 12 20s12-11.6 12-20C24 5.4 18.6 0 12 0z" fill="${color}" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>`
    )
  );
}

interface NortheastCulturalMapProps {
  className?: string;
}

const TRIBAL_SOURCE_ID = 'tribal-regions-source';
const TRIBAL_FILL_LAYER = 'tribal-fill-layer';
const TRIBAL_LINE_LAYER = 'tribal-line-layer';

const NortheastCulturalMap: React.FC<NortheastCulturalMapProps> = ({ className = '' }) => {
  const navigate = useNavigate();
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const [showTribes, setShowTribes] = useState(true);
  const [showFestivals, setShowFestivals] = useState(true);

  const festivalMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const [selectedRegion, setSelectedRegion] = useState<typeof TRIBAL_REGIONS[0] | null>(null);
  const [selectedFestival, setSelectedFestival] = useState<typeof FESTIVALS[0] | null>(null);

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
      style: MAP_STYLES.outdoors,
      center: NORTHEAST_CENTER,
      zoom: 6.8,
    });
    if (!mapInstance) {
      setMapError(MAP_DEVICE_UNSUPPORTED_MESSAGE);
      return;
    }

    mapInstance.addControl(new mapboxgl.NavigationControl(), 'top-right');

    mapInstance.on('load', () => {
      setIsMapLoaded(true);
      mapRef.current = mapInstance;
    });

    mapInstance.on('error', (e) => {
      console.error('[Mapbox CulturalMap] Error:', e);
    });

    return () => {
      setIsMapLoaded(false);
      mapInstance.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync Tribal Regions GeoJSON layer
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded) return;
    const m = mapRef.current;

    const features: GeoJSON.Feature<GeoJSON.Polygon>[] = TRIBAL_REGIONS.map((region) => {
      // Mapbox polygons require closed ring: [lng, lat]
      const coords = region.paths.map((p) => [p.lng, p.lat]);
      if (
        coords[0][0] !== coords[coords.length - 1][0] ||
        coords[0][1] !== coords[coords.length - 1][1]
      ) {
        coords.push(coords[0]);
      }

      return {
        type: 'Feature',
        properties: {
          name: region.name,
          state: region.state,
          tribe: region.tribe,
          color: region.color,
          description: region.description,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [coords],
        },
      };
    });

    const geojsonData: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
      type: 'FeatureCollection',
      features,
    };

    if (!m.getSource(TRIBAL_SOURCE_ID)) {
      m.addSource(TRIBAL_SOURCE_ID, {
        type: 'geojson',
        data: geojsonData,
      });

      m.addLayer({
        id: TRIBAL_FILL_LAYER,
        type: 'fill',
        source: TRIBAL_SOURCE_ID,
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': showTribes ? 0.22 : 0,
        },
      });

      m.addLayer({
        id: TRIBAL_LINE_LAYER,
        type: 'line',
        source: TRIBAL_SOURCE_ID,
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2,
          'line-opacity': showTribes ? 0.85 : 0,
        },
      });

      m.on('click', TRIBAL_FILL_LAYER, (e) => {
        if (!e.features?.[0]) return;
        const props = e.features[0].properties;
        const found = TRIBAL_REGIONS.find((r) => r.name === props?.name);
        if (found) {
          setSelectedRegion(found);
          setSelectedFestival(null);
        }
      });

      m.on('mouseenter', TRIBAL_FILL_LAYER, () => {
        m.getCanvas().style.cursor = 'pointer';
      });

      m.on('mouseleave', TRIBAL_FILL_LAYER, () => {
        m.getCanvas().style.cursor = '';
      });
    } else {
      m.setPaintProperty(TRIBAL_FILL_LAYER, 'fill-opacity', showTribes ? 0.22 : 0);
      m.setPaintProperty(TRIBAL_LINE_LAYER, 'line-opacity', showTribes ? 0.85 : 0);
    }
  }, [showTribes, isMapLoaded]);

  // Sync Festival Markers
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded) return;
    const m = mapRef.current;

    festivalMarkersRef.current.forEach((marker) => marker.remove());
    festivalMarkersRef.current = [];

    if (!showFestivals) return;

    FESTIVALS.forEach((fest) => {
      const isLive = getFestivalStatus(fest) === 'active';

      const el = document.createElement('div');
      el.className = 'group cursor-pointer flex flex-col items-center';

      const pin = document.createElement('div');
      pin.className = `w-7 h-7 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-xs text-white font-bold transition-transform group-hover:scale-125 ${
        isLive ? 'animate-bounce' : ''
      }`;
      pin.style.backgroundColor = fest.color;
      pin.innerHTML = iconSvg(PartyPopper, 13, '#fff');

      const label = document.createElement('div');
      label.className =
        'hidden group-hover:block absolute bottom-8 px-2 py-0.5 bg-espresso/80 text-white text-[10px] rounded shadow-md whitespace-nowrap pointer-events-none z-50';
      label.textContent = fest.name;

      el.appendChild(label);
      el.appendChild(pin);

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([fest.lng, fest.lat])
        .addTo(m);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelectedFestival(fest);
        setSelectedRegion(null);
        m.flyTo({ center: [fest.lng, fest.lat], zoom: 8.5 });
      });

      festivalMarkersRef.current.push(marker);
    });
  }, [showFestivals, isMapLoaded, mapboxgl]);

  const sortedFestivals = useMemo(() => {
    return [...FESTIVALS].sort((a, b) => {
      const sa = getFestivalStatus(a) === 'active' ? 0 : 1;
      const sb = getFestivalStatus(b) === 'active' ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return daysUntilFestival(a) - daysUntilFestival(b);
    });
  }, []);

  return (
    <div className={`relative w-full rounded-2xl overflow-hidden border shadow-sm ${className}`}>
      {/* ── Toggle controls ── */}
      <Card className="absolute top-4 left-4 z-10 bg-background/95 backdrop-blur shadow-lg border">
        <CardContent className="p-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            <span className="text-xs font-semibold text-foreground">Map Layers</span>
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

      {/* ── Festival list sidebar ── */}
      {showFestivals && (
        <Card className="absolute top-4 right-4 z-10 w-64 max-h-[340px] overflow-y-auto bg-background/95 backdrop-blur shadow-lg border">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-2.5">
              <PartyPopper className="h-4 w-4 text-primary" />
              <span className="text-xs font-semibold text-foreground">Festivals</span>
            </div>

            <div className="space-y-1.5">
              {sortedFestivals.map((fest) => {
                const status = getFestivalStatus(fest);
                const days = daysUntilFestival(fest);
                const isActive = status === 'active';

                return (
                  <div
                    key={fest.name}
                    className={`w-full text-left p-2 rounded-lg border transition-colors hover:bg-accent/50 ${
                      selectedFestival?.name === fest.name
                        ? 'border-primary bg-accent/30'
                        : 'border-transparent'
                    }`}
                  >
                    <button
                      onClick={() => {
                        if (mapRef.current) {
                          mapRef.current.flyTo({ center: [fest.lng, fest.lat], zoom: 8.5 });
                        }
                        setSelectedFestival(fest);
                        setSelectedRegion(null);
                      }}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-xs font-medium text-foreground leading-tight">
                          {fest.name}
                        </span>
                        {isActive ? (
                          <Badge className="text-[10px] px-1.5 py-0 bg-safe text-safe-foreground shrink-0">
                            Live
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 shrink-0">
                            {days}d
                          </Badge>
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

      {/* ── Selected Item Card ── */}
      {selectedRegion && (
        <Card className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-80 z-20 shadow-xl border bg-background/95 backdrop-blur">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-semibold text-sm">{selectedRegion.name}</h4>
                <p className="text-xs text-primary font-medium">{selectedRegion.tribe} • {selectedRegion.state}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedRegion(null)} className="h-6 w-6 p-0">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{selectedRegion.description}</p>
            <Button
              size="sm"
              className="w-full mt-3 h-7 text-xs"
              onClick={() => {
                const centerLat = selectedRegion.paths.reduce((s, p) => s + p.lat, 0) / selectedRegion.paths.length;
                const centerLng = selectedRegion.paths.reduce((s, p) => s + p.lng, 0) / selectedRegion.paths.length;
                navigate(`/plan?destination=${encodeURIComponent(selectedRegion.name)}&lat=${centerLat}&lng=${centerLng}`);
              }}
            >
              <Route className="h-3.5 w-3.5 mr-1" />
              Plan Route to {selectedRegion.name}
            </Button>
          </CardContent>
        </Card>
      )}

      {selectedFestival && (
        <Card className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-80 z-20 shadow-xl border bg-background/95 backdrop-blur">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-semibold text-sm flex items-center gap-1.5">
                  <PartyPopper className="h-4 w-4 text-primary" aria-hidden="true" /> {selectedFestival.name}
                </h4>
                <p className="text-xs text-primary font-medium">{selectedFestival.tribe} • {selectedFestival.state}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedFestival(null)} className="h-6 w-6 p-0">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{selectedFestival.description}</p>
            <div className="flex items-center gap-2 mt-2.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              <span>Month {selectedFestival.startMonth}/{selectedFestival.startDay} - {selectedFestival.endMonth}/{selectedFestival.endDay}</span>
            </div>
            <Button
              size="sm"
              className="w-full mt-3 h-7 text-xs"
              onClick={() => {
                navigate(
                  `/plan?destination=${encodeURIComponent(selectedFestival.name)}&lat=${selectedFestival.lat}&lng=${selectedFestival.lng}`
                );
              }}
            >
              <Route className="h-3.5 w-3.5 mr-1" />
              Plan Trip for {selectedFestival.name}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Map Container ── */}
      <div ref={mapContainer} className="h-full w-full min-h-[420px] md:min-h-[500px]" />

      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/95 p-6 text-center z-30">
          <div className="max-w-md space-y-2">
            <AlertCircle className="h-10 w-10 text-primary mx-auto" />
            <p className="text-base font-semibold text-foreground">Map unavailable</p>
            <p className="text-xs text-muted-foreground">{mapError}</p>
          </div>
        </div>
      )}

      {!isMapLoaded && !mapError && (
        <div className="absolute inset-0 bg-muted/60 backdrop-blur-sm flex items-center justify-center z-20">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">Loading cultural map…</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default NortheastCulturalMap;
