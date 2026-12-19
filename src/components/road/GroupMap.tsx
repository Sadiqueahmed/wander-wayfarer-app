/**
 * The group map for a live ride (P7.6a): the shared route, regroup points and
 * one marker per rider, coloured by status (riding, stopped, no signal).
 * When the leader changes the route (R2.0) the new line is drawn in place and
 * the old one stays greyed out and dashed, without reloading the map.
 *
 * R2.1: the route is drawn like the planner's (amber on a clay casing), the
 * destination has a pin, and a "My location" button sits above the zoom
 * buttons when the rider's own position is known.
 * R1.47: it's also Ride Mode's one map, solo or in a group. It starts on the
 * rider when there's no route, and pins the pumps or dhabas the Fuel / Dhaba
 * list shows (icon pins numbered like the rows; tap one to light up its row).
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
import { pinTipHeight, placePinEl } from "./placePin";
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
  /** Pumps or dhabas to pin, in list order (pin n is row n). */
  places?: RidePlace[];
  selectedPlaceId?: string | null;
  onPlaceSelect?: (id: string | null) => void;
  /** Pumps before a long stretch without fuel. */
  lastFuelIds?: ReadonlySet<string>;
  /** The map's accessible name. */
  label?: string;
  /** + and − buttons. Ride Mode leaves them off (pinch zooms), so pins near the edge aren't hidden. */
  zoomButtons?: boolean;
}

/** The rider on a solo ride: a blue dot with a soft ring. */
function meDot(): HTMLElement {
  const el = document.createElement("div");
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", "You");
  el.style.cssText = `width:18px;height:18px;border-radius:9999px;background:${EARTH.river};border:3px solid #fff;box-shadow:0 0 0 6px rgba(29,106,133,.25)`;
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

const GroupMap = ({
  route,
  regroup,
  riders,
  previousRoute = [],
  destinationName,
  myPosition,
  places = [],
  selectedPlaceId = null,
  onPlaceSelect,
  lastFuelIds,
  label = "Map of your group on the route",
  zoomButtons = true,
}: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const libRef = useRef<MapLib | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  // How many riders the view was last framed for; re-frame when more appear.
  const fittedFor = useRef(0);
  // The map starts once, centred on the route's start (or the rider, with no route); the lines are updated in place.
  const firstPoint = useRef<LatLng | undefined>(route[0] ?? myPosition ?? undefined);
  firstPoint.current ??= route[0] ?? myPosition ?? undefined;
  const canStart = route.length >= 2 || Boolean(myPosition);
  const withLocate = myPosition !== undefined;
  const myRef = useRef(myPosition ?? null);
  myRef.current = myPosition ?? null;
  const locateRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!containerRef.current || !isMapEngineConfigured || !canStart) return;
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
          zoom: route.length >= 2 ? 9 : 12,
          cooperativeGestures: true,
        });
        map = m;
        if (zoomButtons) m.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- starts once; the route is drawn below
  }, [canStart, withLocate]);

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

  // With no group, a "you" dot (riders draw "you" themselves in a group).
  const soloMe = riders.length === 0 && myPosition ? myPosition : null;
  const meMarker = useRef<maplibregl.Marker | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready) return;
    if (!soloMe) {
      meMarker.current?.remove();
      meMarker.current = null;
      return;
    }
    if (!meMarker.current) {
      meMarker.current = new lib.Marker({ element: meDot() }).setLngLat([soloMe.lng, soloMe.lat]).addTo(map);
      // Solo with no places: frame the rider once.
      if (places.length === 0) map.easeTo({ center: [soloMe.lng, soloMe.lat], zoom: Math.max(map.getZoom(), 12) });
    }
    meMarker.current.setLngLat([soloMe.lng, soloMe.lat]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- by value
  }, [soloMe?.lat, soloMe?.lng, ready]);
  useEffect(
    () => () => {
      meMarker.current?.remove();
      meMarker.current = null;
    },
    [ready],
  );

  // Pumps and dhabas (R1.47): icon pins, numbered like the list. The selected one is larger, centred and named.
  const selectRef = useRef(onPlaceSelect);
  selectRef.current = onPlaceSelect;
  const lastKey = [...(lastFuelIds ?? [])].sort().join("|");
  const placesKey = JSON.stringify(places.map((p) => [p.id, p.kind, p.name, p.detail, p.lat, p.lng]));
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready) return;
    const last = new Set(lastKey ? lastKey.split("|") : []);
    let popup: maplibregl.Popup | null = null;
    // Later rows first, so pin 1 draws on top where they overlap.
    const markers = places
      .map((p, i) => ({ p, i }))
      .reverse()
      .map(({ p, i }) => {
        const selected = p.id === selectedPlaceId;
        const el = placePinEl(p, { number: i + 1, selected, lastFuel: last.has(p.id) });
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          selectRef.current?.(selected ? null : p.id);
        });
        const marker = new lib.Marker({ element: el, anchor: "bottom" }).setLngLat([p.lng, p.lat]).addTo(map);
        if (selected) {
          map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 13) });
          popup = new lib.Popup({ offset: [0, -(pinTipHeight(true) + 6)], closeButton: false, closeOnClick: false })
            .setLngLat([p.lng, p.lat])
            .setText(p.detail ? `${p.name} · ${p.detail}` : p.name)
            .addTo(map);
        }
        return marker;
      });
    return () => {
      markers.forEach((m) => m.remove());
      popup?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content
  }, [placesKey, selectedPlaceId, lastKey, ready]);

  // Frame the rider and the nearest places when a list opens or changes (not on every GPS move).
  const meRef = useRef(myPosition ?? null);
  meRef.current = myPosition ?? null;
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !ready || places.length === 0) return;
    const pts: LatLng[] = [...places.slice(0, 3), ...(meRef.current ? [meRef.current] : [])];
    if (pts.length === 1) {
      map.easeTo({ center: [pts[0].lng, pts[0].lat], zoom: 13 });
      return;
    }
    const bounds = new lib.LngLatBounds();
    pts.forEach((p) => bounds.extend([p.lng, p.lat]));
    // Room on top for the pins and the legend, on the right for the map buttons.
    map.fitBounds(bounds, { padding: { top: 80, bottom: 40, left: 40, right: 60 }, maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content
  }, [placesKey, ready]);

  if (failed || !isMapEngineConfigured) return <MapUnavailable />;

  return <div ref={containerRef} className="h-full w-full" role="region" aria-label={label} />;
};

export default GroupMap;
