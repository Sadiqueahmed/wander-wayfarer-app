import React, { useEffect, useRef, useCallback, useState } from 'react';
import { EARTH } from "@/lib/palette";
import { iconSvg } from '@/lib/map/markerIcon';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin, Star, Plus, ExternalLink, RefreshCw, AlertCircle, Compass, Layers, Camera, BedDouble, Route as RouteIcon, Loader2 } from 'lucide-react';
import {
  MAPBOX_TOKEN,
  isMapboxConfigured,
  MAP_STYLES,
  DEFAULT_MAP_STYLE,
  NORTHEAST_CENTER,
  DEFAULT_ZOOM,
  MAP_COLORS,
  isValidCoordinate,
  MAPBOX_NOT_CONFIGURED_MESSAGE,
  MAP_STYLE_LABELS,
  type MapStyleKey,
} from '@/config/mapbox';
import { reverseGeocode } from '@/lib/mapbox/geocoding';
import { escapeHtml } from '@/lib/escapeHtml';
import { useScenicSpots } from '@/hooks/useRouteIntel';
import { SCENIC_LABELS } from '@/lib/route-intel/scenic';
import { toast } from 'sonner';
import { useStays } from '@/hooks/useStays';
import { isSamePlace } from '@/lib/geo/nightHalt';
import {
  addStayLayers,
  bindStayHandlers,
  setStayData,
  setStayVisibility,
  staysToGeoJSON,
} from '@/components/planner/stayLayer';
import {
  ALONG_COLOR,
  ALONG_ICON,
  ALONG_SOURCE_ID,
  addAlongLayers,
  alongToGeoJSON,
  bindAlongHandlers,
  setAlongData,
  setAlongVisibility,
} from '@/components/planner/alongLayer';
import { useAlongRoute } from '@/hooks/useAlongRoute';
import { ALONG_KINDS, alongSummary, kmIntoRoute, reportText, type AlongKind } from '@/lib/route-intel/along';
import type { Waypoint, RouteData } from '@/types';
import type { Stay } from '@/types/stay';

/** The planner's style button: street map, satellite, terrain (hills and passes), night. */
const STYLE_CYCLE: MapStyleKey[] = ['streets', 'satellite', 'outdoors', 'dark'];

interface MapCanvasProps {
  waypoints: Waypoint[];
  routeData: RouteData;
  onWaypointDrag?: (waypointId: string, lat: number, lng: number) => void;
  onLocationSelect?: (lat: number, lng: number, address: string) => void;
  isPickerMode?: boolean;
  className?: string;
  /** All route options (recommended + alternatives); non-selected ones are drawn muted. */
  routeOptions?: RouteData[];
  selectedRouteIndex?: number;
  onSelectRoute?: (index: number) => void;
  /** When set, stay pins are drawn and their popup offers "Add as night halt". */
  onAddStay?: (stay: Stay) => void;
  /** When set, Along your route pins offer "Add as stop" (added in route order). */
  onAddStop?: (place: { id: string; name: string; address: string; lat: number; lng: number }) => void;
  /** Where the style chips sit (the app's Plan floats its own buttons above them). */
  chipsTop?: string;
  /** The style it opens on (the app's Plan opens dark, like the rest of the app). */
  initialStyle?: MapStyleKey;
}

// Map ids keep the old name (TripWeave); they're internal and never shown.
const ROUTE_SOURCE_ID = 'tripweave-route-source';
const ROUTE_CASING_LAYER_ID = 'tripweave-route-casing';
const ROUTE_LINE_LAYER_ID = 'tripweave-route-line';
const ALT_SOURCE_ID = 'tripweave-alt-routes-source';
const ALT_LAYER_ID = 'tripweave-alt-routes';
const ALT_ROUTE_COLOR = EARTH.slate;
const SCENIC_PIN_COLOR = EARTH.amber;
const NO_KINDS: ReadonlySet<AlongKind> = new Set();
/** Lucide "camera" glyph, inlined because Mapbox markers are plain DOM elements. */
const CAMERA_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>';

export const MapCanvas: React.FC<MapCanvasProps> = ({
  waypoints,
  routeData,
  onWaypointDrag,
  onLocationSelect,
  isPickerMode = false,
  className = '',
  routeOptions = [],
  selectedRouteIndex = 0,
  onSelectRoute,
  onAddStay,
  onAddStop,
  chipsTop = 'top-4',
  initialStyle,
}) => {
  const onSelectRouteRef = useRef(onSelectRoute);
  onSelectRouteRef.current = onSelectRoute;
  const staysEnabled = Boolean(onAddStay);
  const { stays } = useStays();
  const [showStays, setShowStays] = useState(true);
  // Popup handlers read through refs so the once-bound map listeners see fresh data.
  const stayCtxRef = useRef({ stays, waypoints, onAddStay });
  stayCtxRef.current = { stays, waypoints, onAddStay };
  const stayHandlersBoundRef = useRef(false);
  // Bumped on every style load: setStyle() wipes custom sources/layers, so
  // route effects must re-run to re-add them.
  const [styleVersion, setStyleVersion] = useState(0);
  // Layer listeners survive setStyle(); register them only once per map.
  const altHandlersBoundRef = useRef(false);
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<{ [id: string]: mapboxgl.Marker }>({});
  const markerLabelsRef = useRef<{ [id: string]: string }>({});
  const pickerMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const scenicMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const [showScenic, setShowScenic] = useState(true);
  const scenic = useScenicSpots(routeData);
  const scenicSpots = scenic.spots;
  // R1.35 Along your route: off until the rider asks, so nothing is fetched before.
  const [showAlong, setShowAlong] = useState(false);
  const [alongKinds, setAlongKinds] = useState<ReadonlySet<AlongKind>>(() => new Set<AlongKind>(['fuel']));
  const along = useAlongRoute(routeData, showAlong ? alongKinds : NO_KINDS);
  const alongCtxRef = useRef({ places: along.places, line: routeData.coordinates ?? [], lastFuel: along.lastFuel, latest: along.latest, waypoints, onAddStop });
  alongCtxRef.current = { places: along.places, line: routeData.coordinates ?? [], lastFuel: along.lastFuel, latest: along.latest, waypoints, onAddStop };
  const alongHandlersBoundRef = useRef(false);
  const toggleAlongKind = (kind: AlongKind) =>
    setAlongKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });

  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [deviceMapError, setDeviceMapError] = useState(false);
  const [currentStyle, setCurrentStyle] = useState<keyof typeof MAP_STYLES>(initialStyle ?? DEFAULT_MAP_STYLE);

  // Initialize Mapbox map
  useEffect(() => {
    if (!mapContainer.current) return;

    if (!isMapboxConfigured) {
      setMapError(MAPBOX_NOT_CONFIGURED_MESSAGE);
      return;
    }

    setMapError(null);
    mapboxgl.accessToken = MAPBOX_TOKEN;

    let mapInstance: mapboxgl.Map;
    try {
      mapInstance = new mapboxgl.Map({
        container: mapContainer.current,
        style: MAP_STYLES[currentStyle],
        center: NORTHEAST_CENTER,
        zoom: DEFAULT_ZOOM,
        attributionControl: true,
      });
    } catch (err) {
      // Typically "Failed to initialize WebGL" (old/low-end devices, GPU
      // blocklists, locked-down browsers). The planner must keep working.
      console.warn('[Mapbox GL] Map could not start:', err);
      setDeviceMapError(true);
      return;
    }

    mapInstance.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'top-right');
    mapInstance.addControl(new mapboxgl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    mapInstance.on('load', () => {
      setIsMapLoaded(true);
      map.current = mapInstance;
    });
    mapInstance.on('style.load', () => setStyleVersion((v) => v + 1));

    mapInstance.on('error', (e) => {
      console.error('[Mapbox GL] Map error:', e);
      if (e.error?.message?.includes('401') || e.error?.message?.includes('Forbidden')) {
        setMapError('Invalid Mapbox access token. Please verify your token in .env');
      }
    });

    return () => {
      setIsMapLoaded(false);
      mapInstance.remove();
      map.current = null;
      altHandlersBoundRef.current = false;
      stayHandlersBoundRef.current = false;
      alongHandlersBoundRef.current = false;
    };
  }, []);

  // Handle click for picker mode
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;

    const handleMapClick = async (e: mapboxgl.MapMouseEvent) => {
      if (!isPickerMode || !onLocationSelect) return;

      const { lng, lat } = e.lngLat;

      // Update or create picker marker
      if (!pickerMarkerRef.current) {
        const el = document.createElement('div');
        el.className = 'w-8 h-8 rounded-full bg-brand border-2 border-white shadow-xl flex items-center justify-center text-brand-foreground text-sm font-bold animate-bounce';
        el.innerHTML = iconSvg(MapPin, 16, '#fff');

        pickerMarkerRef.current = new mapboxgl.Marker({ element: el })
          .setLngLat([lng, lat])
          .addTo(m);
      } else {
        pickerMarkerRef.current.setLngLat([lng, lat]);
      }

      // Reverse geocode to get real location name
      const geo = await reverseGeocode(lat, lng);
      const address = geo?.address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      onLocationSelect(lat, lng, address);
    };

    m.on('click', handleMapClick);
    return () => {
      m.off('click', handleMapClick);
    };
  }, [isPickerMode, onLocationSelect, isMapLoaded]);

  // Clean up picker marker when exiting picker mode
  useEffect(() => {
    if (!isPickerMode && pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }
  }, [isPickerMode]);

  // Helper to create branded marker element
  const createMarkerElement = (waypoint: Waypoint, labelText: string) => {
    const el = document.createElement('div');
    el.className = 'group relative cursor-pointer flex flex-col items-center';

    // Same shapes as the route list: ring = start, pin = destination, numbered dot = stop.
    const pin = document.createElement('div');
    if (waypoint.type === 'start') {
      pin.className = 'w-6 h-6 rounded-full bg-white shadow-lg transition-transform group-hover:scale-110';
      pin.style.border = `5px solid ${MAP_COLORS.start}`;
    } else if (waypoint.type === 'end') {
      pin.className = 'w-8 h-8 drop-shadow-lg transition-transform group-hover:scale-110';
      pin.innerHTML = `<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6.6 11.2 7.3 11.8a1 1 0 0 0 1.4 0C13.4 21.2 20 15.4 20 10a8 8 0 0 0-8-8z" fill="${MAP_COLORS.end}" stroke="white" stroke-width="1.5"/><circle cx="12" cy="10" r="3" fill="white"/></svg>`;
    } else {
      pin.style.backgroundColor = MAP_COLORS.waypoint;
      pin.className =
        'w-7 h-7 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-white text-xs font-bold transition-transform group-hover:scale-110';
      pin.textContent = labelText;
    }

    const tooltip = document.createElement('div');
    tooltip.className =
      'hidden group-hover:block absolute bottom-9 px-2 py-1 bg-espresso/80 text-white text-xs rounded shadow-md whitespace-nowrap pointer-events-none z-50';
    tooltip.textContent = waypoint.name || waypoint.address || 'Stop';

    el.appendChild(tooltip);
    el.appendChild(pin);
    return el;
  };

  // Sync waypoint markers
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;

    const validWaypoints = waypoints.filter(
      (wp) => isValidCoordinate(wp.lat, wp.lng)
    );

    // Remove old markers that no longer exist
    const currentIds = new Set(validWaypoints.map((w) => w.id));
    Object.keys(markersRef.current).forEach((id) => {
      if (!currentIds.has(id)) {
        markersRef.current[id].remove();
        delete markersRef.current[id];
      }
    });

    let stopNumber = 0;

    // Add or update markers
    validWaypoints.forEach((wp) => {
      // Stops are numbered 1, 2, 3 in route order; start and end have no number.
      const label = wp.type === 'waypoint' ? String(++stopNumber) : wp.type;

      // A reordered stop gets a new number: rebuild its marker so the label isn't stale.
      if (markersRef.current[wp.id] && markerLabelsRef.current[wp.id] !== label) {
        markersRef.current[wp.id].remove();
        delete markersRef.current[wp.id];
      }
      markerLabelsRef.current[wp.id] = label;

      if (markersRef.current[wp.id]) {
        // Update position
        markersRef.current[wp.id].setLngLat([wp.lng, wp.lat]);
      } else {
        const markerEl = createMarkerElement(wp, label);
        const marker = new mapboxgl.Marker({
          element: markerEl,
          draggable: Boolean(onWaypointDrag),
        })
          .setLngLat([wp.lng, wp.lat])
          .addTo(m);

        if (onWaypointDrag) {
          marker.on('dragend', () => {
            const pos = marker.getLngLat();
            onWaypointDrag(wp.id, pos.lat, pos.lng);
          });
        }

        markersRef.current[wp.id] = marker;
      }
    });

    // Auto-fit bounds
    if (validWaypoints.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      validWaypoints.forEach((wp) => bounds.extend([wp.lng, wp.lat]));
      m.fitBounds(bounds, { padding: 80, maxZoom: 15, duration: 1000 });
    }
  }, [waypoints, isMapLoaded, onWaypointDrag, mapboxgl]);

  // Sync route polyline
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;

    const coordinates = routeData?.coordinates;
    const hasCoordinates = coordinates && coordinates.length >= 2;

    const geojsonData: GeoJSON.Feature<GeoJSON.LineString> = {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: hasCoordinates
          ? coordinates.map((c) => [c.lng, c.lat])
          : [],
      },
    };

    const source = m.getSource(ROUTE_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;

    if (!source) {
      if (hasCoordinates) {
        m.addSource(ROUTE_SOURCE_ID, {
          type: 'geojson',
          data: geojsonData,
        });

        // Background casing for route line contrast
        m.addLayer({
          id: ROUTE_CASING_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          layout: {
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': MAP_COLORS.routeCasing,
            'line-width': 7,
            'line-opacity': 0.7,
          },
        });

        // Main luminous route line
        m.addLayer({
          id: ROUTE_LINE_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          layout: {
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': MAP_COLORS.route,
            'line-width': 4.5,
            'line-opacity': 0.95,
          },
        });
      }
    } else {
      source.setData(geojsonData);
    }
  }, [routeData?.coordinates, isMapLoaded, styleVersion]);

  // Alternative routes (muted, clickable to select), drawn beneath the active route.
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;
    const data: GeoJSON.FeatureCollection<GeoJSON.LineString, { index: number }> = {
      type: 'FeatureCollection',
      features: routeOptions
        .map((r, index) => ({ r, index }))
        .filter(({ r, index }) => index !== selectedRouteIndex && (r.coordinates?.length ?? 0) >= 2)
        .map(({ r, index }) => ({
          type: 'Feature',
          properties: { index },
          geometry: { type: 'LineString', coordinates: r.coordinates!.map((c) => [c.lng, c.lat]) },
        })),
    };

    const source = m.getSource(ALT_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    if (source) {
      source.setData(data);
      return;
    }
    if (data.features.length === 0) return;

    m.addSource(ALT_SOURCE_ID, { type: 'geojson', data });
    m.addLayer(
      {
        id: ALT_LAYER_ID,
        type: 'line',
        source: ALT_SOURCE_ID,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': ALT_ROUTE_COLOR, 'line-width': 5, 'line-opacity': 0.75 },
      },
      m.getLayer(ROUTE_CASING_LAYER_ID) ? ROUTE_CASING_LAYER_ID : undefined,
    );
    if (!altHandlersBoundRef.current) {
      altHandlersBoundRef.current = true;
      m.on('click', ALT_LAYER_ID, (e) => {
        const index = e.features?.[0]?.properties?.index;
        if (typeof index === 'number') onSelectRouteRef.current?.(index);
      });
      m.on('mouseenter', ALT_LAYER_ID, () => (m.getCanvas().style.cursor = 'pointer'));
      m.on('mouseleave', ALT_LAYER_ID, () => (m.getCanvas().style.cursor = ''));
    }
  }, [routeOptions, selectedRouteIndex, isMapLoaded, styleVersion]);

  // Scenic pull-over & photo-spot pins (DOM markers survive style changes).
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;
    scenicMarkersRef.current.forEach((mk) => mk.remove());
    scenicMarkersRef.current = [];
    if (!showScenic || !scenicSpots) return;

    for (const s of scenicSpots) {
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', `${SCENIC_LABELS[s.kind]}: ${s.name}`);
      // A 22 px dot inside a 40 px tap area (docs/sizing.md).
      el.className = 'group flex items-center justify-center rounded-full';
      el.style.cssText = 'width:40px;height:40px;background:transparent;cursor:pointer;';
      el.innerHTML = `<span class="flex items-center justify-center rounded-full border-2 border-white shadow-md text-white transition-transform group-hover:scale-110" style="width:22px;height:22px;background:${SCENIC_PIN_COLOR}">${CAMERA_SVG}</span>`;

      const source =
        s.source === 'community'
          ? `<div style="margin-top:2px;font-size:11px;color:hsl(var(--muted-foreground))">${s.verified ? 'Community, verified' : 'Community-added, unverified'}</div>`
          : '';
      const popup = new mapboxgl.Popup({ offset: 14, closeButton: false }).setHTML(
        `<div style="font-family:inherit;max-width:200px">` +
          `<div style="font-size:12px;font-weight:600;color:hsl(var(--foreground))">${escapeHtml(s.name)}</div>` +
          `<div style="font-size:11px;color:hsl(var(--muted-foreground))">${escapeHtml(SCENIC_LABELS[s.kind])}${s.place ? ` · ${escapeHtml(s.place)}` : ''} · km ${Math.round(s.alongKm)}</div>` +
          source +
          `</div>`,
      );
      scenicMarkersRef.current.push(new mapboxgl.Marker({ element: el }).setLngLat([s.lng, s.lat]).setPopup(popup).addTo(m));
    }
    return () => {
      scenicMarkersRef.current.forEach((mk) => mk.remove());
      scenicMarkersRef.current = [];
    };
  }, [scenicSpots, showScenic, isMapLoaded]);

  // Stay pins: GeoJSON layers, so re-add after every style load.
  useEffect(() => {
    if (!staysEnabled || !map.current || !isMapLoaded) return;
    const m = map.current;
    const data = staysToGeoJSON(stays);
    if (m.getSource('tripweave-stays')) {
      setStayData(m, data);
      setStayVisibility(m, showStays);
      return;
    }
    let cancelled = false;
    addStayLayers(m, data).then(() => {
      if (cancelled || map.current !== m) return;
      setStayVisibility(m, showStays);
      if (!stayHandlersBoundRef.current) {
        stayHandlersBoundRef.current = true;
        bindStayHandlers(m, {
          getStay: (id) => stayCtxRef.current.stays.find((s) => s.id === id),
          isAdded: (s) =>
            s.latitude != null &&
            s.longitude != null &&
            stayCtxRef.current.waypoints.some((w) => isSamePlace(w, { lat: s.latitude!, lng: s.longitude! })),
          onAdd: (s) => {
            stayCtxRef.current.onAddStay?.(s);
            toast.success(`${s.name} added as a night halt`, {
              description: 'Placed in route order. The route will recalculate.',
            });
          },
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [staysEnabled, stays, showStays, isMapLoaded, styleVersion]);

  // Along-your-route pins: GeoJSON layers, so re-add after every style load.
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const m = map.current;
    const visible = showAlong && along.hasRoute;
    const data = alongToGeoJSON(visible ? along.places : [], along.lastFuel);
    if (m.getSource(ALONG_SOURCE_ID)) {
      setAlongData(m, data);
      setAlongVisibility(m, visible);
      return;
    }
    if (!visible) return;
    let cancelled = false;
    addAlongLayers(m, data).then(() => {
      if (cancelled || map.current !== m) return;
      setAlongVisibility(m, visible);
      if (!alongHandlersBoundRef.current) {
        alongHandlersBoundRef.current = true;
        bindAlongHandlers(m, {
          getPlace: (key) => alongCtxRef.current.places.find((p) => p.key === key),
          kmText: (p) => kmIntoRoute(p, alongCtxRef.current.line),
          lastKm: (key) => alongCtxRef.current.lastFuel.get(key),
          report: (p) => reportText(p.kind, alongCtxRef.current.latest.get(p.key)),
          isAdded: (p) => alongCtxRef.current.waypoints.some((w) => isSamePlace(w, p)),
          onAdd: onAddStop
            ? (p) => {
                const label = ALONG_KINDS.find((k) => k.kind === p.kind)?.label ?? 'Stop';
                alongCtxRef.current.onAddStop?.({ id: p.key, name: p.name, address: p.detail && p.detail !== p.name ? p.detail : label, lat: p.lat, lng: p.lng });
                toast.success(`${p.name} added as a stop`, { description: 'Placed in route order. The route will recalculate.' });
              }
            : undefined,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [showAlong, along.hasRoute, along.places, along.lastFuel, isMapLoaded, styleVersion]);

  // Counts sit in the chips; the note under them only says what's wrong or still loading.
  const alongNote = !showAlong || alongKinds.size === 0
    ? null
    : along.isLoading
      ? along.progress && along.progress.done > 0
        ? `Checking your route… ${along.progress.done} of ${along.progress.total} stretches`
        : 'Checking your route…'
      : along.failed
        ? "OpenStreetMap isn't answering. Try again in a minute."
        : along.partial
          ? "Some stretches couldn't be checked."
          : null;

  // Style switcher
  const handleToggleStyle = () => {
    if (!map.current) return;
    const i = STYLE_CYCLE.indexOf(currentStyle);
    const nextStyle = STYLE_CYCLE[(i + 1) % STYLE_CYCLE.length];
    setCurrentStyle(nextStyle);
    map.current.setStyle(MAP_STYLES[nextStyle]);
  };

  if (deviceMapError) {
    return (
      <div className={`relative h-full min-h-[240px] ${className}`}>
        <div className="w-full h-full rounded-2xl border bg-muted/30 flex items-center justify-center p-6">
          <div className="text-center max-w-sm">
            <AlertCircle className="h-10 w-10 mx-auto mb-3 text-primary" />
            <h3 className="font-semibold mb-1.5">Map unavailable on this device</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your browser couldn't start the interactive map (WebGL is turned off or unsupported). You can still plan
              your route, stops and itinerary, and the map will appear in a supported browser.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (mapError) {
    return (
      <div className={`relative h-full min-h-[420px] ${className}`}>
        <div className="w-full h-full rounded-2xl overflow-hidden border bg-muted/30 flex items-center justify-center p-6">
          <div className="text-center max-w-md">
            <AlertCircle className="h-12 w-12 mx-auto mb-3 text-primary" />
            <h3 className="font-semibold text-lg mb-2">Mapbox Setup Required</h3>
            <p className="text-sm text-muted-foreground mb-4 leading-relaxed">{mapError}</p>
            <div className="flex justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open('https://account.mapbox.com/access-tokens/', '_blank')}
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Get Free Token
              </Button>
              <Button size="sm" onClick={() => window.location.reload()}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Reload
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative h-full min-h-[420px] ${className}`}>
      <div className="w-full h-full rounded-2xl overflow-hidden border shadow-sm relative">
        <div ref={mapContainer} className="w-full h-full min-h-[420px] md:min-h-[520px]" />

        {!isMapLoaded && (
          <div className="absolute inset-0 bg-muted/60 backdrop-blur-sm rounded-2xl flex items-center justify-center z-20">
            <div className="text-center">
              <div className="w-9 h-9 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-sm font-medium text-muted-foreground">Loading Mapbox terrain...</p>
            </div>
          </div>
        )}

        {/* Map style toggle overlay. Phones: stops short of the zoom buttons and scrolls sideways. */}
        <div className={`absolute left-4 right-16 ${chipsTop} z-10 flex flex-col items-start gap-2 sm:right-auto`}>
        <div className="-my-1 flex max-w-full gap-2 overflow-x-auto py-1 no-scrollbar sm:overflow-visible [&>*]:shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleToggleStyle}
            className="bg-background/90 text-foreground backdrop-blur shadow-md hover:bg-background border text-xs"
          >
            <Layers className="h-3.5 w-3.5 mr-1.5 text-primary" />
            <span>{MAP_STYLE_LABELS[currentStyle]}</span>
          </Button>
          {staysEnabled && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowStays((v) => !v)}
              aria-pressed={showStays}
              className="bg-background/90 text-foreground backdrop-blur shadow-md hover:bg-background border text-xs aria-pressed:border-primary/60"
            >
              <BedDouble className="h-3.5 w-3.5 mr-1.5" style={{ color: showStays ? 'hsl(var(--primary))' : undefined }} />
              <span className="sm:hidden">Stays</span>
              <span className="hidden sm:inline">{showStays ? 'Hide stays' : 'Stays'}</span>
            </Button>
          )}
          {scenicSpots && scenicSpots.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowScenic((v) => !v)}
              aria-pressed={showScenic}
              className="bg-background/90 text-foreground backdrop-blur shadow-md hover:bg-background border text-xs aria-pressed:border-primary/60"
            >
              <Camera className="h-3.5 w-3.5 mr-1.5" style={{ color: showScenic ? SCENIC_PIN_COLOR : undefined }} />
              <span className="sm:hidden">Scenic</span>
              <span className="hidden sm:inline">{showScenic ? 'Hide scenic' : 'Scenic stops'}</span>
            </Button>
          )}
          {along.hasRoute && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowAlong((v) => !v)}
              aria-pressed={showAlong}
              aria-controls="along-route-chips"
              data-testid="along-route-toggle"
              className="bg-background/90 text-foreground backdrop-blur shadow-md hover:bg-background border text-xs aria-pressed:border-primary/60"
            >
              <RouteIcon className="h-3.5 w-3.5 mr-1.5" style={{ color: showAlong ? 'hsl(var(--primary))' : undefined }} />
              <span>Along route</span>
            </Button>
          )}
        </div>
        {showAlong && along.hasRoute && (
          <div id="along-route-chips" className="flex max-w-full flex-col items-start gap-1.5">
            <div role="group" aria-label="Show along your route" className="-my-1 flex max-w-full gap-1.5 overflow-x-auto py-1 no-scrollbar [&>*]:shrink-0">
              {ALONG_KINDS.map(({ kind, label }) => {
                const Icon = ALONG_ICON[kind];
                const on = alongKinds.has(kind);
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => toggleAlongKind(kind)}
                    aria-pressed={on}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium shadow-md backdrop-blur transition-colors ${
                      on ? 'border-transparent text-white' : 'bg-background/90 text-foreground hover:bg-background'
                    }`}
                    style={on ? { background: ALONG_COLOR[kind] } : undefined}
                  >
                    <Icon className="h-3.5 w-3.5" style={on ? undefined : { color: ALONG_COLOR[kind] }} aria-hidden />
                    {label}
                    {on && (!along.isLoading || along.counts[kind] > 0) && <span className="tabular-nums opacity-85">{along.counts[kind]}</span>}
                  </button>
                );
              })}
            </div>
            <p className="sr-only" role="status" data-testid="along-route-summary">
              {along.isLoading ? '' : alongSummary(along.places, alongKinds)}
            </p>
            {along.lastFuel.size > 0 && (
              <ul className="sr-only" data-testid="along-route-last-fuel">
                {along.places
                  .filter((p) => along.lastFuel.has(p.key))
                  .map((p) => (
                    <li key={p.key}>{`Last fuel for ${Math.round(along.lastFuel.get(p.key)!)} km at ${p.name}, ${kmIntoRoute(p, routeData.coordinates ?? [])}`}</li>
                  ))}
              </ul>
            )}
            {alongNote && (
              <p
                data-testid="along-route-note"
                className="inline-flex max-w-full items-center gap-1.5 rounded-lg border bg-background/90 px-2.5 py-1.5 text-xs text-muted-foreground shadow-md backdrop-blur"
              >
                {along.isLoading && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden />}
                <span>{alongNote}</span>
              </p>
            )}
          </div>
        )}
        </div>

        {/* Picker Mode Banner */}
        {isPickerMode && (
          <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-primary/95 text-primary-foreground backdrop-blur px-4 py-2.5 rounded-full shadow-xl border border-primary-foreground/20 z-20 animate-in fade-in slide-in-from-top-3">
            <div className="flex items-center text-xs sm:text-sm font-medium">
              <MapPin className="h-4 w-4 mr-2 animate-pulse text-primary" />
              Click anywhere on the map to set this location
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MapCanvas;
