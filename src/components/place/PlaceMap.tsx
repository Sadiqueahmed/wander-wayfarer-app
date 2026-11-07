/**
 * PlaceMap (P3.2): one pin for the place page. Lazy-loaded so Mapbox stays
 * out of the first load; same pin style as the Explore map.
 */
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { EARTH } from "@/lib/palette";
import { MAPBOX_TOKEN, MAP_STYLES, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";

interface Props {
  name: string;
  /** [lng, lat] */
  lngLat: [number, number];
}

const PlaceMap = ({ name, lngLat }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [lng, lat] = lngLat;

  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES.outdoors,
        center: [lng, lat],
        zoom: 10,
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
    return () => {
      marker.remove();
      map.remove();
    };
  }, [lng, lat]);

  if (failed || !isMapboxConfigured) return <MapUnavailable />;

  return <div ref={containerRef} className="h-full w-full" role="region" aria-label={`Map showing ${name}`} />;
};

export default PlaceMap;
