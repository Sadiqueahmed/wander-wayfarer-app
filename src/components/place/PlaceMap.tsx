/**
 * PlaceMap (P3.2): one pin for the place page. Lazy-loaded so Mapbox stays
 * out of the first load; same pin style as the Explore map.
 */
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { EARTH } from "@/lib/palette";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, type MapStyleKey, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import MapStyleToggle, { type PinMapStyle } from "@/components/maps/MapStyleToggle";

interface Props {
  name: string;
  /** [lng, lat] */
  lngLat: [number, number];
  /** Starting zoom: about 12 for a valley or town, 15 for a single house (street level). */
  zoom?: number;
}

const PlaceMap = ({ name, lngLat, zoom = 12 }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [failed, setFailed] = useState(false);
  const [styleKey, setStyleKey] = useState<PinMapStyle>(DEFAULT_MAP_STYLE as PinMapStyle);
  // Read when the map is (re)created, so a new pin keeps the chosen style.
  const styleRef = useRef<MapStyleKey>(styleKey);
  const [lng, lat] = lngLat;

  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES[styleRef.current],
        center: [lng, lat],
        zoom,
        // The map sits in the page flow: one finger scrolls the page.
        cooperativeGestures: true,
      });
    } catch (err) {
      console.warn("[PlaceMap] Map could not start:", err);
      setFailed(true);
      return;
    }
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
    const marker = new mapboxgl.Marker({ color: EARTH.amber }).setLngLat([lng, lat]).addTo(map);
    mapRef.current = map;
    return () => {
      marker.remove();
      map.remove();
      mapRef.current = null;
    };
  }, [lng, lat, zoom]);

  // The marker is a DOM element, so it survives setStyle.
  const switchStyle = (next: PinMapStyle) => {
    setStyleKey(next);
    if (styleRef.current === next) return;
    styleRef.current = next;
    mapRef.current?.setStyle(MAP_STYLES[next]);
  };

  if (failed || !isMapboxConfigured) return <MapUnavailable />;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" role="region" aria-label={`Map showing ${name}`} />
      <MapStyleToggle value={styleKey} onChange={switchStyle} className="absolute left-3 top-3 z-10" />
    </div>
  );
};

export default PlaceMap;
