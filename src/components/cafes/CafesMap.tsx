/**
 * The /cafes map (R1.45i): each cafe is a round photo pin with its ride time
 * under it, and the rider's starting town is a blue dot. Hovering a card in
 * the list lights up its pin (activeId); clicking a pin opens the cafe.
 * HTML markers, not a symbol layer: there are only a few dozen cafes, and
 * photo pins are what make the map feel like a guide.
 */
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, NORTHEAST_CENTER, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";

export interface CafeMapPin {
  id: string;
  name: string;
  lngLat: [number, number];
  image: string | null;
  /** "1h 40m". */
  time: string;
}

interface Props {
  pins: CafeMapPin[];
  /** Pins the first view should fit (the nearer ones); all pins when empty. */
  fitIds: string[];
  origin: { lat: number; lng: number; name: string };
  activeId: string | null;
  onHover: (id: string | null) => void;
  onOpen: (id: string) => void;
}

const PIN_BASE =
  "cafe-map-pin group flex -translate-y-1/2 flex-col items-center gap-1 focus-visible:outline-none";
const PHOTO_BASE =
  "block h-11 w-11 overflow-hidden rounded-full border-[3px] border-card bg-muted shadow-[0_8px_18px_-6px_rgba(0,0,0,.45)] transition-all duration-150 group-focus-visible:ring-2 group-focus-visible:ring-ring";
const PHOTO_ACTIVE = "h-14 w-14 border-primary";
const TAG_BASE =
  "whitespace-nowrap rounded-full bg-card px-2 py-0.5 text-[0.75rem] font-bold tabular-nums text-foreground shadow-[0_4px_10px_-4px_rgba(0,0,0,.4)] transition-colors";
const TAG_ACTIVE = "bg-primary text-primary-foreground";

function pinElement(pin: CafeMapPin): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.className = PIN_BASE;
  el.setAttribute("aria-label", `${pin.name}, ${pin.time} ride`);
  const photo = document.createElement("span");
  photo.className = PHOTO_BASE;
  if (pin.image) {
    const img = document.createElement("img");
    img.src = pin.image;
    img.alt = "";
    img.loading = "lazy";
    img.className = "h-full w-full object-cover";
    photo.appendChild(img);
  }
  const tag = document.createElement("span");
  tag.className = TAG_BASE;
  tag.textContent = pin.time;
  el.append(photo, tag);
  return el;
}

function setActive(el: HTMLElement, on: boolean) {
  const [photo, tag] = Array.from(el.children) as HTMLElement[];
  photo.className = on ? `${PHOTO_BASE} ${PHOTO_ACTIVE}` : PHOTO_BASE;
  tag.className = on ? `${TAG_BASE} ${TAG_ACTIVE}` : TAG_BASE;
  el.style.zIndex = on ? "2" : "";
}

const CafesMap = ({ pins, fitIds, origin, activeId, onHover, onOpen }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef(new Map<string, { marker: mapboxgl.Marker; el: HTMLButtonElement }>());
  const originRef = useRef<mapboxgl.Marker | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [deviceError, setDeviceError] = useState(false);
  const onHoverRef = useRef(onHover);
  onHoverRef.current = onHover;
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES[DEFAULT_MAP_STYLE],
        center: NORTHEAST_CENTER,
        zoom: 6,
        cooperativeGestures: true,
      });
    } catch (err) {
      console.warn("[CafesMap] Map could not start:", err);
      setDeviceError(true);
      return;
    }
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    map.on("load", () => setLoaded(true));
    mapRef.current = map;
    const markers = markersRef.current;
    return () => {
      markers.clear();
      map.remove();
      mapRef.current = null;
      setLoaded(false);
    };
  }, []);

  // Pins: rebuilt when the list changes (a few dozen at most).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const markers = markersRef.current;
    for (const { marker } of markers.values()) marker.remove();
    markers.clear();
    for (const pin of pins) {
      const el = pinElement(pin);
      el.addEventListener("mouseenter", () => onHoverRef.current(pin.id));
      el.addEventListener("mouseleave", () => onHoverRef.current(null));
      el.addEventListener("click", () => onOpenRef.current(pin.id));
      const marker = new mapboxgl.Marker({ element: el, anchor: "top" }).setLngLat(pin.lngLat).addTo(map);
      markers.set(pin.id, { marker, el });
    }
  }, [pins, loaded]);

  // Starting town.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    originRef.current?.remove();
    const el = document.createElement("div");
    el.className = "h-4 w-4 rounded-full border-[3px] border-white bg-[#2563EB] shadow-[0_0_0_8px_rgba(37,99,235,.18)]";
    el.setAttribute("aria-hidden", "true");
    originRef.current = new mapboxgl.Marker({ element: el }).setLngLat([origin.lng, origin.lat]).addTo(map);
  }, [origin.lat, origin.lng, loaded]);

  // First view: the starting town and the nearer cafes.
  const fitKey = `${origin.lat},${origin.lng}|${fitIds.join(",")}`;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const ids = new Set(fitIds);
    const shown = pins.filter((p) => ids.size === 0 || ids.has(p.id));
    const bounds = new mapboxgl.LngLatBounds([origin.lng, origin.lat], [origin.lng, origin.lat]);
    for (const p of shown) bounds.extend(p.lngLat);
    map.fitBounds(bounds, { padding: { top: 60, bottom: 60, left: 50, right: 50 }, maxZoom: 10, duration: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refit only when the origin or the nearer set changes
  }, [fitKey, loaded]);

  useEffect(() => {
    for (const [id, { el }] of markersRef.current) setActive(el, id === activeId);
  }, [activeId, pins]);

  if (deviceError || !isMapboxConfigured) return <MapUnavailable />;
  return <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of coffee rides" />;
};

export default CafesMap;
