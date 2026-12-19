/**
 * The map in Ride Mode's Fuel / Dhaba panel (R1.46): the route (when there is
 * one), the rider, and the listed places as numbered pins matching the list.
 * It sits above the list, so the rider sees where before reading how far, and
 * works on a solo ride with no route. Framed on the rider and the nearest
 * places when the list changes, not on every GPS move, so the rider can pan.
 * Lazy-loaded so the map engine stays out of Ride Mode's first load.
 */
import { useEffect, useRef, useState } from "react";
import type * as maplibregl from "maplibre-gl";
import { MAP_COLORS } from "@/config/mapbox";
import { isMapEngineConfigured, loadMapEngine, type MapLib } from "@/lib/map/engine";
import MapUnavailable from "@/components/maps/MapUnavailable";
import type { RidePlace } from "@/lib/rideStops";
import type { LatLng } from "@/types";
import { meEl, placePinEl } from "./placePin";

interface Props {
  line: LatLng[] | null;
  me: LatLng | null;
  /** In list order: pin n is row n. */
  places: RidePlace[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Pumps before a long stretch without fuel. */
  lastFuelIds?: ReadonlySet<string>;
  /** How many of the first places to frame with the rider. */
  frameCount?: number;
  /** The map couldn't start: the panel drops it and keeps the list. */
  onFailed?: () => void;
}

const lineData = (points: readonly LatLng[]) => ({
  type: "Feature" as const,
  properties: {},
  geometry: { type: "LineString" as const, coordinates: points.length >= 2 ? points.map((p) => [p.lng, p.lat]) : [] },
});

const PlacesMap = ({ line, me, places, selectedId, onSelect, lastFuelIds, frameCount = 3, onFailed }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const libRef = useRef<MapLib | null>(null);
  const [failed, setFailed] = useState(false);
  const failedRef = useRef(onFailed);
  failedRef.current = onFailed;
  const [ready, setReady] = useState(false);
  const meMarker = useRef<maplibregl.Marker | null>(null);
  // Where to start: the rider, else the first place, else the route's start.
  const start = me ?? places[0] ?? line?.[0] ?? null;
  const startRef = useRef(start);
  startRef.current ??= start;
  const canStart = Boolean(start);

  useEffect(() => {
    if (!containerRef.current || !isMapEngineConfigured || !canStart) return;
    const container = containerRef.current;
    const s = startRef.current!;
    let cancelled = false;
    let map: maplibregl.Map | null = null;
    loadMapEngine()
      .then(({ lib, style }) => {
        if (cancelled) return;
        libRef.current = lib;
        const m = new lib.Map({ container, style, center: [s.lng, s.lat], zoom: 12, cooperativeGestures: true });
        map = m;
        m.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
        m.on("load", () => {
          m.addSource("finder-route", { type: "geojson", data: lineData([]) });
          m.addLayer({
            id: "finder-route-casing",
            type: "line",
            source: "finder-route",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": MAP_COLORS.routeCasing, "line-width": 7, "line-opacity": 0.7 },
          });
          m.addLayer({
            id: "finder-route",
            type: "line",
            source: "finder-route",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": MAP_COLORS.route, "line-width": 4.5, "line-opacity": 0.95 },
          });
          setReady(true);
        });
        mapRef.current = m;
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn("[PlacesMap] Map could not start:", err);
        setFailed(true);
        failedRef.current?.();
      });
    return () => {
      cancelled = true;
      meMarker.current = null;
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, [canStart]);

  // The route line.
  const lineKey = JSON.stringify(line ?? []);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("finder-route") as maplibregl.GeoJSONSource | undefined)?.setData(lineData(JSON.parse(lineKey)));
  }, [lineKey, ready]);

  // The rider, moved in place as the fix changes.
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready) return;
    if (!me) {
      meMarker.current?.remove();
      meMarker.current = null;
      return;
    }
    meMarker.current ??= new lib.Marker({ element: meEl() }).setLngLat([me.lng, me.lat]).addTo(map);
    meMarker.current.setLngLat([me.lng, me.lat]);
  }, [me?.lat, me?.lng, ready]); // eslint-disable-line react-hooks/exhaustive-deps -- by value
  useEffect(
    () => () => {
      meMarker.current?.remove();
    },
    [],
  );

  // Numbered pins. The selected one is drawn larger and centred.
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const lastKey = [...(lastFuelIds ?? [])].sort().join("|");
  const placesKey = JSON.stringify(places.map((p) => [p.id, p.kind, p.name, p.detail, p.lat, p.lng]));
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready) return;
    const last = new Set(lastKey ? lastKey.split("|") : []);
    // Later rows first, so pin 1 draws on top where they overlap.
    const markers = places
      .map((p, i) => ({ p, i }))
      .reverse()
      .map(({ p, i }) => {
        const selected = p.id === selectedId;
        const el = placePinEl(p, { number: i + 1, selected, lastFuel: last.has(p.id) });
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          selectRef.current(p.id);
        });
        const marker = new lib.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
        if (selected) map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 13) });
        return marker;
      });
    return () => markers.forEach((m) => m.remove());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content
  }, [placesKey, selectedId, lastKey, ready]);

  // Frame the rider and the nearest places when the list changes.
  const meRef = useRef(me);
  meRef.current = me;
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready) return;
    const pts: LatLng[] = [...places.slice(0, frameCount), ...(meRef.current ? [meRef.current] : [])];
    if (pts.length === 0) return;
    if (pts.length === 1) {
      map.jumpTo({ center: [pts[0].lng, pts[0].lat], zoom: 13 });
      return;
    }
    const bounds = new lib.LngLatBounds();
    pts.forEach((p) => bounds.extend([p.lng, p.lat]));
    // More room on the right: the zoom buttons sit there.
    map.fitBounds(bounds, { padding: { top: 40, bottom: 40, left: 40, right: 100 }, maxZoom: 14, duration: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content
  }, [placesKey, frameCount, ready]);

  if (failed || !isMapEngineConfigured) return <MapUnavailable />;
  return <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of the places listed" />;
};

export default PlacesMap;
