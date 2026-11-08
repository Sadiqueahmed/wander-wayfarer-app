/**
 * PinPickerMap (P3.3): tap the map to drop a pin, drag it to fine-tune.
 * Lazy-loaded so Mapbox stays out of the first load.
 */
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { EARTH } from "@/lib/palette";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, type MapStyleKey, NORTHEAST_CENTER, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import { NE_BOUNDS } from "@/lib/places";

interface Props {
  /** [lng, lat] of the pin, or null before one is dropped. */
  value: [number, number] | null;
  onChange: (lngLat: [number, number]) => void;
  /** Bump to fly to `value` (after a search pick); taps don't move the camera. */
  flyKey?: number;
  /** Streets (default) or satellite. Switching keeps the pin and the view. */
  styleKey?: MapStyleKey;
}

const round = (n: number) => Math.round(n * 1e5) / 1e5;

const PinPickerMap = ({ value, onChange, flyKey = 0, styleKey = DEFAULT_MAP_STYLE }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [failed, setFailed] = useState(false);
  const appliedStyle = useRef(styleKey);

  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES[styleKey],
        center: value ?? NORTHEAST_CENTER,
        zoom: value ? 15 : 5.6,
        maxBounds: [
          [NE_BOUNDS.west - 3, NE_BOUNDS.south - 2],
          [NE_BOUNDS.east + 3, NE_BOUNDS.north + 2],
        ],
        cooperativeGestures: window.matchMedia("(max-width: 1023px)").matches,
      });
    } catch (err) {
      console.warn("[PinPickerMap] Map could not start:", err);
      setFailed(true);
      return;
    }
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
    map.getCanvas().style.cursor = "crosshair";
    map.on("click", (e) => onChangeRef.current([round(e.lngLat.lng), round(e.lngLat.lat)]));
    mapRef.current = map;
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // The map is created once; `value` only sets the first view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the marker on `value`.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      const marker = new mapboxgl.Marker({ color: EARTH.amber, draggable: true }).setLngLat(value).addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLngLat();
        onChangeRef.current([round(p.lng), round(p.lat)]);
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat(value);
    }
  }, [value]);

  // The marker is a DOM element, so it survives setStyle.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedStyle.current === styleKey) return;
    appliedStyle.current = styleKey;
    map.setStyle(MAP_STYLES[styleKey]);
  }, [styleKey]);

  // A search pick flies the camera to the new pin.
  useEffect(() => {
    if (flyKey === 0 || !value) return;
    // Street level, so lanes and buildings show while placing the pin.
    mapRef.current?.flyTo({ center: value, zoom: 16, duration: 900 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyKey]);

  if (failed || !isMapboxConfigured) return <MapUnavailable />;

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      role="application"
      aria-label="Map: tap where the place is to drop a pin, then drag the pin to adjust"
    />
  );
};

export default PinPickerMap;
