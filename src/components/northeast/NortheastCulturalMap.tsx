import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Layers, PartyPopper, Route } from 'lucide-react';
import { useMapbox, MAPBOX_STYLE, createPinMarkerEl } from '@/config/mapbox';
import type mapboxgl from 'mapbox-gl';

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

const NortheastCulturalMap: React.FC<NortheastCulturalMapProps> = ({ className = '' }) => {
  const navigate = useNavigate();
  const { isLoaded: mapboxReady, error: mapboxApiError, mapboxgl } = useMapbox();
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const [showTribes, setShowTribes] = useState(false);
  const [showFestivals, setShowFestivals] = useState(true);

  const festivalMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const tribeLabelMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const popupRef = useRef<mapboxgl.Popup | null>(null);

  const [selectedRegion, setSelectedRegion] = useState<typeof TRIBAL_REGIONS[0] | null>(null);
  const [selectedFestival, setSelectedFestival] = useState<typeof FESTIVALS[0] | null>(null);

  // Sync API-level errors
  useEffect(() => {
    if (mapboxApiError) setMapError(mapboxApiError);
  }, [mapboxApiError]);

  // Initialise map
  useEffect(() => {
    if (!mapboxReady || !mapboxgl || !mapContainer.current) return;

    setMapError(null);

    try {
      mapRef.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: MAPBOX_STYLE,
        center: [92.5, 26.2],
        zoom: 7,
      });
      mapRef.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');
      mapRef.current.addControl(new mapboxgl.FullscreenControl(), 'bottom-right');
      mapRef.current.on('load', () => setIsMapLoaded(true));
    } catch (error) {
      setIsMapLoaded(false);
      setMapError('We could not load the Northeast cultural map. Please verify the Mapbox configuration.');
      console.error(error);
    }

    return () => {
      festivalMarkersRef.current.forEach((m) => m.remove());
      festivalMarkersRef.current = [];
      tribeLabelMarkersRef.current.forEach((m) => m.remove());
      tribeLabelMarkersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapboxReady, mapboxgl]);

  // ── Tribal polygons (GeoJSON fill + line layers) ──
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || !mapboxgl) return;

    // Clear previous layers/sources
    TRIBAL_REGIONS.forEach((_, i) => {
      if (map.getLayer(`tribe-fill-${i}`)) map.removeLayer(`tribe-fill-${i}`);
      if (map.getLayer(`tribe-line-${i}`)) map.removeLayer(`tribe-line-${i}`);
      if (map.getSource(`tribe-${i}`)) map.removeSource(`tribe-${i}`);
    });
    tribeLabelMarkersRef.current.forEach((m) => m.remove());
    tribeLabelMarkersRef.current = [];

    if (!showTribes) return;

    TRIBAL_REGIONS.forEach((region, i) => {
      const ring = [...region.paths, region.paths[0]].map((p) => [p.lng, p.lat]);
      map.addSource(`tribe-${i}`, {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'Polygon', coordinates: [ring] },
        },
      });
      map.addLayer({
        id: `tribe-fill-${i}`,
        type: 'fill',
        source: `tribe-${i}`,
        paint: { 'fill-color': region.color, 'fill-opacity': 0.2 },
      });
      map.addLayer({
        id: `tribe-line-${i}`,
        type: 'line',
        source: `tribe-${i}`,
        paint: { 'line-color': region.color, 'line-width': 2, 'line-opacity': 0.85 },
      });

      // Label marker at centroid
      const centroid = region.paths.reduce(
        (acc, p) => ({ lat: acc.lat + p.lat / region.paths.length, lng: acc.lng + p.lng / region.paths.length }),
        { lat: 0, lng: 0 }
      );
      const labelEl = document.createElement('div');
      labelEl.textContent = region.tribe;
      labelEl.style.cssText = `color:${region.color};font-weight:700;font-size:11px;text-shadow:0 0 4px #fff,0 0 4px #fff;pointer-events:none;`;
      const labelMarker = new mapboxgl.Marker({ element: labelEl })
        .setLngLat([centroid.lng, centroid.lat])
        .addTo(map);
      tribeLabelMarkersRef.current.push(labelMarker);

      map.on('click', `tribe-fill-${i}`, () => {
        setSelectedRegion(region);
        setSelectedFestival(null);
        popupRef.current?.remove();
        popupRef.current = new mapboxgl.Popup({ offset: 14 })
          .setLngLat([centroid.lng, centroid.lat])
          .setHTML(`
            <div style="padding:8px;max-width:220px;">
              <h3 style="margin:0 0 4px;font-weight:700;color:${region.color};">${region.tribe}</h3>
              <p style="margin:0 0 2px;font-size:12px;color:#666;">${region.name}, ${region.state}</p>
              <p style="margin:0;font-size:12px;">${region.description}</p>
            </div>
          `)
          .addTo(map);
      });
      map.on('mouseenter', `tribe-fill-${i}`, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', `tribe-fill-${i}`, () => { map.getCanvas().style.cursor = ''; });
    });

    return () => {
      TRIBAL_REGIONS.forEach((_, i) => {
        if (map.getLayer(`tribe-fill-${i}`)) map.removeLayer(`tribe-fill-${i}`);
        if (map.getLayer(`tribe-line-${i}`)) map.removeLayer(`tribe-line-${i}`);
        if (map.getSource(`tribe-${i}`)) map.removeSource(`tribe-${i}`);
      });
    };
  }, [showTribes, isMapLoaded, mapboxgl]);

  // ── Festival markers ──
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || !mapboxgl) return;

    festivalMarkersRef.current.forEach((m) => m.remove());
    festivalMarkersRef.current = [];

    if (!showFestivals) return;

    FESTIVALS.forEach((fest) => {
      const status = getFestivalStatus(fest);
      const isActive = status === 'active';
      const days = daysUntilFestival(fest);

      const el = createPinMarkerEl(pinSvg(fest.color, isActive ? 1.4 : 1.1));
      if (isActive) el.classList.add('animate-bounce');

      const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([fest.lng, fest.lat])
        .addTo(map);

      marker.getElement().addEventListener('click', (ev) => {
        ev.stopPropagation();
        setSelectedFestival(fest);
        setSelectedRegion(null);
        const badge = isActive
          ? '<span style="background:#16a34a;color:#fff;padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:600;">🎉 Happening Now!</span>'
          : `<span style="background:#f59e0b;color:#fff;padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:600;">📅 In ${days} days</span>`;

        popupRef.current?.remove();
        popupRef.current = new mapboxgl.Popup({ offset: 20 })
          .setLngLat([fest.lng, fest.lat])
          .setHTML(`
            <div style="padding:8px;max-width:240px;">
              <h3 style="margin:0 0 4px;font-weight:700;color:${fest.color};">${fest.name}</h3>
              <p style="margin:0 0 6px;font-size:12px;color:#666;">${fest.state} · ${fest.tribe}</p>
              <div style="margin-bottom:6px;">${badge}</div>
              <p style="margin:0;font-size:12px;">${fest.description}</p>
            </div>
          `)
          .addTo(map);
      });

      festivalMarkersRef.current.push(marker);
    });
  }, [showFestivals, isMapLoaded, mapboxgl]);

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
                          mapRef.current.flyTo({ center: [fest.lng, fest.lat], zoom: 9 });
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
