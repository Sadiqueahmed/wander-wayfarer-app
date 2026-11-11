/**
 * The group map for a live ride (P7.6a): the shared route, regroup points and
 * one marker per rider, coloured by status (riding, stopped, no signal).
 * Lazy-loaded so Mapbox stays out of Ride Mode's first load. The map needs
 * signal for its tiles; offline tiles come with the app (P11.4).
 */
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { EARTH } from "@/lib/palette";
import { MAPBOX_TOKEN, MAP_STYLES, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import type { LiveStop, RiderState } from "@/lib/liveRide";
import type { LatLng } from "@/types";

interface Props {
  route: LatLng[];
  regroup: LiveStop[];
  riders: RiderState[];
}

const STATUS_COLOR: Record<RiderState["status"], string> = {
  riding: EARTH.forest,
  stopped: EARTH.amber,
  no_signal: EARTH.slate,
  waiting: EARTH.slate,
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

function riderEl(r: RiderState): HTMLElement {
  const el = document.createElement("div");
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", `${r.name}${r.isMe ? " (you)" : ""}${r.sos ? ", SOS" : ""}`);
  el.style.cssText = [
    "width:34px;height:34px;border-radius:9999px;display:flex;align-items:center;justify-content:center",
    "font:600 12px/1 system-ui,sans-serif;color:#fff;box-shadow:0 1px 4px rgba(0,0,0,.35)",
    `background:${r.sos ? EARTH.danger : STATUS_COLOR[r.status]};border:3px solid ${r.isMe ? EARTH.amber : "#fff"}`,
    r.status === "no_signal" ? "opacity:.6" : "",
  ].join(";");
  el.textContent = r.isSweep ? "S" : initials(r.name);
  return el;
}

const GroupMap = ({ route, regroup, riders }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  // How many riders the view was last framed for; re-frame when more appear.
  const fittedFor = useRef(0);

  // Map + route + regroup points (they don't change during a ride).
  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured || route.length < 2) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES.streets,
        center: [route[0].lng, route[0].lat],
        zoom: 9,
        cooperativeGestures: true,
      });
    } catch (err) {
      console.warn("[GroupMap] Map could not start:", err);
      setFailed(true);
      return;
    }
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
    const stopMarkers = regroup.map((s) =>
      new mapboxgl.Marker({ color: EARTH.clay, scale: 0.8 })
        .setLngLat([s.lng, s.lat])
        .setPopup(new mapboxgl.Popup({ offset: 20 }).setText(`Regroup: ${s.name}`))
        .addTo(map),
    );
    map.on("load", () => {
      map.addSource("live-route", {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route.map((p) => [p.lng, p.lat]) } },
      });
      map.addLayer({
        id: "live-route",
        type: "line",
        source: "live-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": EARTH.river, "line-width": 4, "line-opacity": 0.8 },
      });
      setReady(true);
    });
    mapRef.current = map;
    return () => {
      stopMarkers.forEach((m) => m.remove());
      map.remove();
      mapRef.current = null;
      fittedFor.current = 0;
      setReady(false);
    };
  }, [route, regroup]);

  // Rider markers, redrawn as positions change.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    markersRef.current.forEach((m) => m.remove());
    const placed = riders.filter((r) => r.position);
    markersRef.current = placed.map((r) =>
      new mapboxgl.Marker({ element: riderEl(r) })
        .setLngLat([r.position!.lng, r.position!.lat])
        .setPopup(new mapboxgl.Popup({ offset: 20 }).setText(r.isMe ? `${r.name} (you)` : r.name))
        .addTo(map),
    );
    // Frame the group when riders first appear (not on every move, so the rider can pan).
    if (placed.length > fittedFor.current) {
      const bounds = new mapboxgl.LngLatBounds();
      placed.forEach((r) => bounds.extend([r.position!.lng, r.position!.lat]));
      if (placed.length === 1) map.easeTo({ center: bounds.getCenter(), zoom: 12 });
      else map.fitBounds(bounds, { padding: 60, maxZoom: 13 });
      fittedFor.current = placed.length;
    }
  }, [riders, ready]);

  useEffect(() => () => markersRef.current.forEach((m) => m.remove()), []);

  if (failed || !isMapboxConfigured) return <MapUnavailable />;

  return <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of your group on the route" />;
};

export default GroupMap;
