/**
 * The group map for a live ride (P7.6a): the shared route, regroup points and
 * one marker per rider, coloured by status (riding, stopped, no signal).
 * When the leader changes the route (R2.0) the new line is drawn in place and
 * the old one stays greyed out and dashed, without reloading the map.
 * Lazy-loaded so the map engine stays out of Ride Mode's first load.
 *
 * With our own tiles (P11.4) it draws from the map saved on the phone first,
 * so it works with no signal along a saved trip or ride; without them it's
 * Mapbox and needs signal.
 */
import { useEffect, useRef, useState } from "react";
import type * as maplibregl from "maplibre-gl";
import { EARTH } from "@/lib/palette";
import { isMapEngineConfigured, loadMapEngine, type MapLib } from "@/lib/map/engine";
import MapUnavailable from "@/components/maps/MapUnavailable";
import type { LiveStop, RiderState } from "@/lib/liveRide";
import type { LatLng } from "@/types";

interface Props {
  route: LatLng[];
  regroup: LiveStop[];
  riders: RiderState[];
  /** The line before the leader's last change, drawn greyed out. */
  previousRoute?: LatLng[];
}

const lineData = (points: readonly LatLng[]) => ({
  type: "Feature" as const,
  properties: {},
  geometry: { type: "LineString" as const, coordinates: points.length >= 2 ? points.map((p) => [p.lng, p.lat]) : [] },
});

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

const GroupMap = ({ route, regroup, riders, previousRoute = [] }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const libRef = useRef<MapLib | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  // How many riders the view was last framed for; re-frame when more appear.
  const fittedFor = useRef(0);
  // The map starts once, centred on the route's start; the lines are updated in place.
  const firstPoint = useRef(route[0]);
  firstPoint.current ??= route[0];
  const hasRoute = route.length >= 2;

  useEffect(() => {
    if (!containerRef.current || !isMapEngineConfigured || !hasRoute) return;
    const container = containerRef.current;
    const start = firstPoint.current!;
    let cancelled = false;
    let map: maplibregl.Map | null = null;

    loadMapEngine()
      .then(({ lib, style }) => {
        if (cancelled) return;
        libRef.current = lib;
        const m = new lib.Map({
          container,
          style,
          center: [start.lng, start.lat],
          zoom: 9,
          cooperativeGestures: true,
        });
        map = m;
        m.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
        m.on("load", () => {
          // The old line first, so the current one draws over it.
          m.addSource("live-route-old", { type: "geojson", data: lineData([]) });
          m.addLayer({
            id: "live-route-old",
            type: "line",
            source: "live-route-old",
            layout: { "line-join": "round", "line-cap": "butt" },
            paint: { "line-color": EARTH.slate, "line-width": 3, "line-opacity": 0.55, "line-dasharray": [2, 2] },
          });
          m.addSource("live-route", { type: "geojson", data: lineData([]) });
          m.addLayer({
            id: "live-route",
            type: "line",
            source: "live-route",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": EARTH.river, "line-width": 4, "line-opacity": 0.8 },
          });
          setReady(true);
        });
        mapRef.current = m;
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn("[GroupMap] Map could not start:", err);
        setFailed(true);
      });

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      fittedFor.current = 0;
      setReady(false);
    };
  }, [hasRoute]);

  // The group's line and the one it replaced. Keyed by content: a refetch with the same route draws nothing.
  const routeKey = JSON.stringify(route);
  const oldKey = JSON.stringify(previousRoute);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("live-route") as maplibregl.GeoJSONSource | undefined)?.setData(lineData(JSON.parse(routeKey)));
    (map.getSource("live-route-old") as maplibregl.GeoJSONSource | undefined)?.setData(lineData(JSON.parse(oldKey)));
  }, [routeKey, oldKey, ready]);

  // Regroup points.
  const regroupKey = JSON.stringify(regroup);
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready) return;
    const markers = (JSON.parse(regroupKey) as LiveStop[]).map((s) =>
      new lib.Marker({ color: EARTH.clay, scale: 0.8 })
        .setLngLat([s.lng, s.lat])
        .setPopup(new lib.Popup({ offset: 20 }).setText(`Regroup: ${s.name}`))
        .addTo(map),
    );
    return () => markers.forEach((m) => m.remove());
  }, [regroupKey, ready]);

  // Rider markers, redrawn as positions change.
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready) return;
    markersRef.current.forEach((m) => m.remove());
    const placed = riders.filter((r) => r.position);
    markersRef.current = placed.map((r) =>
      new lib.Marker({ element: riderEl(r) })
        .setLngLat([r.position!.lng, r.position!.lat])
        .setPopup(new lib.Popup({ offset: 20 }).setText(r.isMe ? `${r.name} (you)` : r.name))
        .addTo(map),
    );
    // Frame the group when riders first appear (not on every move, so the rider can pan).
    if (placed.length > fittedFor.current) {
      const bounds = new lib.LngLatBounds();
      placed.forEach((r) => bounds.extend([r.position!.lng, r.position!.lat]));
      if (placed.length === 1) map.easeTo({ center: bounds.getCenter(), zoom: 12 });
      else map.fitBounds(bounds, { padding: 60, maxZoom: 13 });
      fittedFor.current = placed.length;
    }
  }, [riders, ready]);

  useEffect(() => () => markersRef.current.forEach((m) => m.remove()), []);

  if (failed || !isMapEngineConfigured) return <MapUnavailable />;

  return <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of your group on the route" />;
};

export default GroupMap;
