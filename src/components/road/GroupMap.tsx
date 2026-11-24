/**
 * The group map for a live ride (P7.6a): the shared route, regroup points and
 * one marker per rider, coloured by status (riding, stopped, no signal).
 * When the leader changes the route (R2.0) the new line is drawn in place and
 * the old one stays greyed out and dashed, without reloading the map.
 *
 * R2.1: the route is drawn like the planner's (amber on a clay casing), the
 * destination has a pin, and a "My location" button sits above the zoom
 * buttons when the rider's own position is known.
 * R2.4: the pumps or dhabas Ride Mode is listing are pinned on the map; tapping
 * one selects it in the list, and "Show on map" flies here and opens its label.
 * Lazy-loaded so the map engine stays out of Ride Mode's first load.
 *
 * With our own tiles (P11.4) it draws from the map saved on the phone first,
 * so it works with no signal along a saved trip or ride; without them it's
 * Mapbox and needs signal.
 */
import { useEffect, useRef, useState } from "react";
import type * as maplibregl from "maplibre-gl";
import { EARTH } from "@/lib/palette";
import { MAP_COLORS } from "@/config/mapbox";
import { isMapEngineConfigured, loadMapEngine, type MapLib } from "@/lib/map/engine";
import MapUnavailable from "@/components/maps/MapUnavailable";
import type { LiveStop, RiderState } from "@/lib/liveRide";
import type { RidePlace } from "@/lib/rideStops";
import type { LatLng } from "@/types";

interface Props {
  route: LatLng[];
  regroup: LiveStop[];
  riders: RiderState[];
  /** The line before the leader's last change, drawn greyed out. */
  previousRoute?: LatLng[];
  /** The destination's name for its pin, when known. */
  destinationName?: string;
  /**
   * This rider's own position, for the "My location" button. Leave it out
   * (watching from home) and there's no button.
   */
  myPosition?: LatLng | null;
  /** Pumps or dhabas to pin (R2.4). */
  places?: RidePlace[];
  selectedPlaceId?: string | null;
  onPlaceSelect?: (id: string) => void;
}

// Lucide's fuel and utensils icons, drawn white on the pin.
const PLACE_ICON: Record<RidePlace["kind"], string> = {
  fuel: '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
  food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
};

function placeEl(p: RidePlace, selected: boolean): HTMLElement {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", `${p.name}${p.detail ? `, ${p.detail}` : ""}`);
  const size = selected ? 32 : 26;
  el.style.cssText = [
    `width:${size}px;height:${size}px;border-radius:9999px;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0`,
    `background:${p.kind === "fuel" ? EARTH.slate : EARTH.clay};border:2px solid ${selected ? EARTH.amber : "#fff"}`,
    "box-shadow:0 1px 3px rgba(0,0,0,.35)",
  ].join(";");
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${size - 12}" height="${size - 12}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PLACE_ICON[p.kind]}</svg>`;
  return el;
}

const CROSSHAIR =
  '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';

/** A map button in the same group style as the zoom buttons (both engines' class names). */
function locateControl(onClick: () => void) {
  const button = document.createElement("button");
  let box: HTMLDivElement | null = null;
  return {
    button,
    control: {
      onAdd() {
        box = document.createElement("div");
        box.className = "maplibregl-ctrl maplibregl-ctrl-group mapboxgl-ctrl mapboxgl-ctrl-group";
        button.type = "button";
        button.title = "My location";
        button.setAttribute("aria-label", "My location");
        button.style.cssText = "display:flex;align-items:center;justify-content:center;color:#333";
        button.innerHTML = CROSSHAIR;
        button.addEventListener("click", onClick);
        box.appendChild(button);
        return box;
      },
      onRemove() {
        button.removeEventListener("click", onClick);
        box?.remove();
      },
    },
  };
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

const GroupMap = ({ route, regroup, riders, previousRoute = [], destinationName, myPosition, places = [], selectedPlaceId = null, onPlaceSelect }: Props) => {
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
  const withLocate = myPosition !== undefined;
  const myRef = useRef(myPosition ?? null);
  myRef.current = myPosition ?? null;
  const locateRef = useRef<HTMLButtonElement | null>(null);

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
        if (withLocate) {
          // Added after the zoom buttons, so it sits just above them.
          const locate = locateControl(() => {
            const me = myRef.current;
            if (me) m.easeTo({ center: [me.lng, me.lat], zoom: Math.max(m.getZoom(), 14) });
          });
          locate.button.disabled = !myRef.current;
          locateRef.current = locate.button;
          m.addControl(locate.control, "bottom-right");
        }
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
          // Drawn like the planner's route: amber on a dark clay casing.
          m.addSource("live-route", { type: "geojson", data: lineData([]) });
          m.addLayer({
            id: "live-route-casing",
            type: "line",
            source: "live-route",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": MAP_COLORS.routeCasing, "line-width": 7, "line-opacity": 0.7 },
          });
          m.addLayer({
            id: "live-route",
            type: "line",
            source: "live-route",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": MAP_COLORS.route, "line-width": 4.5, "line-opacity": 0.95 },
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
      locateRef.current = null;
      fittedFor.current = 0;
      setReady(false);
    };
  }, [hasRoute, withLocate]);

  // "My location" works once the phone has a fix.
  const hasFix = Boolean(myPosition);
  useEffect(() => {
    if (locateRef.current) locateRef.current.disabled = !hasFix;
  }, [hasFix, ready]);

  // The destination pin: the end of the group's line (it moves if the lead changes the route).
  const end = route[route.length - 1];
  const endKey = end ? `${end.lat},${end.lng}` : "";
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready || !endKey) return;
    const [lat, lng] = endKey.split(",").map(Number);
    const label = destinationName ? `Destination: ${destinationName}` : "Destination";
    const marker = new lib.Marker({ color: MAP_COLORS.end })
      .setLngLat([lng, lat])
      .setPopup(new lib.Popup({ offset: 25 }).setText(label))
      .addTo(map);
    marker.getElement().setAttribute("aria-label", label);
    return () => {
      marker.remove();
    };
  }, [endKey, destinationName, ready]);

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

  // Pumps and dhabas (R2.4). The selected one is drawn larger, centred and labelled.
  const selectRef = useRef(onPlaceSelect);
  selectRef.current = onPlaceSelect;
  const placesKey = JSON.stringify(places.map((p) => [p.id, p.kind, p.name, p.detail, p.lat, p.lng]));
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready) return;
    const markers = places.map((p) => {
      const selected = p.id === selectedPlaceId;
      const el = placeEl(p, selected);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        selectRef.current?.(p.id);
      });
      const popup = new lib.Popup({ offset: 18, closeButton: false }).setText(p.detail ? `${p.name} · ${p.detail}` : p.name);
      const marker = new lib.Marker({ element: el }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(map);
      if (selected) {
        map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 13) });
        marker.togglePopup();
      }
      return marker;
    });
    return () => markers.forEach((m) => m.remove());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content
  }, [placesKey, selectedPlaceId, ready]);

  if (failed || !isMapEngineConfigured) return <MapUnavailable />;

  return <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of your group on the route" />;
};

export default GroupMap;
