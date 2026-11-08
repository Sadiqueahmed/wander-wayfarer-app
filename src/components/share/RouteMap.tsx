/**
 * RouteMap (P4.5): a shared trip's road line and numbered stops. Lazy-loaded
 * so Mapbox stays out of the first load. Falls back to straight lines between
 * the stops when the trip was saved without road geometry.
 */
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { EARTH } from "@/lib/palette";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import { isLoop } from "@/lib/share/tripShare";

interface Props {
  title: string;
  stops: { name: string; lat: number; lng: number }[];
  route: { lat: number; lng: number }[];
}

function stopMarker(label: string, color: string) {
  const el = document.createElement("div");
  el.textContent = label;
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, {
    width: "26px",
    height: "26px",
    borderRadius: "9999px",
    background: color,
    color: EARTH.paper,
    font: "600 12px Inter, system-ui, sans-serif",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: `2px solid ${EARTH.paper}`,
    boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
  });
  return el;
}

const RouteMap = ({ title, stops, route }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured || stops.length === 0) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    const line = (route.length > 1 ? route : stops).map((p) => [p.lng, p.lat] as [number, number]);
    const bounds = new mapboxgl.LngLatBounds();
    [...line, ...stops.map((s) => [s.lng, s.lat] as [number, number])].forEach((c) => bounds.extend(c));

    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES[DEFAULT_MAP_STYLE],
        bounds,
        fitBoundsOptions: { padding: 48, maxZoom: 11 },
        cooperativeGestures: true,
      });
    } catch (err) {
      console.warn("[RouteMap] Map could not start:", err);
      setFailed(true);
      return;
    }
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");

    map.on("load", () => {
      map.addSource("route", {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line } },
      });
      map.addLayer({
        id: "route-casing",
        type: "line",
        source: "route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": EARTH.paper, "line-width": 7 },
      });
      map.addLayer({
        id: "route-line",
        type: "line",
        source: "route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": EARTH.clay,
          "line-width": 4,
          ...(route.length > 1 ? {} : { "line-dasharray": [2, 1.5] }),
        },
      });
    });

    // A loop's last stop is its first: one marker for both.
    const shown = isLoop(stops) ? stops.slice(0, -1) : stops;
    const markers = shown.map((s, i) => {
      const color = i === 0 ? EARTH.forest : i === shown.length - 1 && !isLoop(stops) ? EARTH.clay : EARTH.amber;
      return new mapboxgl.Marker({ element: stopMarker(String(i + 1), color) })
        .setLngLat([s.lng, s.lat])
        .setPopup(new mapboxgl.Popup({ offset: 16, closeButton: false }).setText(s.name))
        .addTo(map);
    });

    return () => {
      markers.forEach((m) => m.remove());
      map.remove();
    };
  }, [stops, route]);

  if (failed || !isMapboxConfigured) return <MapUnavailable />;

  return <div ref={containerRef} className="h-full w-full" role="region" aria-label={`Route map of ${title}`} />;
};

export default RouteMap;
