/**
 * ExploreMap (P3.1) — the places on Explore, clustered. A pin opens a place
 * card (PlacePopupCard: photo, ride time, season, Save, Plan a trip here,
 * View) and gets a ring. On desktop it's a Mapbox popup beside the pin; on
 * phones it's a bottom sheet (R1.53). Lazy-loaded so Mapbox stays out of the
 * first load. The map always shows the same filtered set as the list.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { FeatureCollection, Point } from "geojson";
import { EARTH } from "@/lib/palette";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, NORTHEAST_CENTER, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import type { RideFrom } from "@/lib/cafes";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { Sheet } from "@/components/design";
import PlacePopupCard from "./PlacePopupCard";
import { CAFE_PIN, addCafePinImages } from "./cafePin";

const SOURCE_ID = "explore-places";

/** `slug` finds the place for its card; cafes get a cup pin (R1.45d). */
type PinProps = { slug: string; community: boolean; cafe: boolean };

/** Layers a tap on a single place can land on. */
const POINT_LAYERS = ["place-point", "cafe-point"];

function toGeoJSON(places: ExplorePlace[]): FeatureCollection<Point, PinProps> {
  return {
    type: "FeatureCollection",
    features: places
      .filter((p) => p.lngLat)
      .map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: p.lngLat as [number, number] },
        properties: {
          slug: p.slug,
          community: p.verification === "community",
          cafe: p.category === "cafe",
        },
      })),
  };
}

interface Props {
  places: ExplorePlace[];
  /**
   * Explore's phone map strip (R1.52): a strip above the list that the list's
   * sheet drags open. No zoom buttons (the Map / List pill sits in that
   * corner), no clusters (every place its own small dot), and framed tight on
   * the places, leaving room for the sheet edge.
   */
  strip?: boolean;
  /** The strip's sheet is pulled down: one finger pans the map (not two). */
  freeGestures?: boolean;
  /** The ride to a place from the rider's "Riding from", for its card. */
  rideOf?: (p: ExplorePlace) => RideFrom | null;
  /**
   * The strip: how many px of the map show above the list (R1.53). The map is
   * drawn once at its tallest and the strip only clips it, so the sheet slides
   * over a still map (no canvas resize per frame). Framing fits the places in
   * this visible part; when it changes, the map re-frames unless the rider has
   * moved it themselves.
   */
  visibleHeight?: number;
}

const ExploreMap = ({ places, strip = false, freeGestures = false, rideOf, visibleHeight }: Props) => {
  const stripRef = useRef(strip);
  const visibleRef = useRef(visibleHeight);
  visibleRef.current = visibleHeight;
  // The rider panned or zoomed since the last framing: leave their view alone.
  const userMoved = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const placesRef = useRef(places);
  placesRef.current = places;
  // Desktop: the open popup's place and the element React renders the card into.
  const [popup, setPopup] = useState<{ place: ExplorePlace; node: HTMLDivElement } | null>(null);
  // Phones and tablets: the card across the top of the map.
  const [sheetPlace, setSheetPlace] = useState<ExplorePlace | null>(null);
  const desktop = useBreakpoint() === "desktop";
  const desktopRef = useRef(desktop);
  desktopRef.current = desktop;
  const selectedRef = useRef<string | null>(null);
  const selectRef = useRef<(slug: string | null) => void>(() => {});
  const closeSheet = () => {
    setSheetPlace(null);
    selectRef.current(null);
  };

  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES[DEFAULT_MAP_STYLE],
        center: NORTHEAST_CENTER,
        zoom: 5.2,
        // On phones the map sits in the page flow, so one finger scrolls the page.
        cooperativeGestures: window.matchMedia("(max-width: 1023px)").matches,
      });
    } catch (err) {
      console.warn("[ExploreMap] Map could not start:", err);
      setFailed(true);
      return;
    }
    if (!stripRef.current) map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");

    for (const ev of ["dragstart", "zoomstart", "rotatestart", "pitchstart"] as const) {
      map.on(ev, (e) => {
        // Only a finger or mouse counts, not the map's own framing moves.
        if ((e as { originalEvent?: Event }).originalEvent) userMoved.current = true;
      });
    }

    map.on("load", () => {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: !stripRef.current,
        clusterRadius: 44,
        clusterMaxZoom: 10,
        // Feature ids from the slug, so the tapped pin can carry a "selected" state.
        promoteId: "slug",
      });
      map.addLayer({
        id: "place-clusters",
        type: "circle",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        paint: {
          "circle-color": EARTH.espresso,
          "circle-radius": ["step", ["get", "point_count"], 15, 5, 19, 15, 24],
          "circle-stroke-width": 3,
          "circle-stroke-color": EARTH.amber,
        },
      });
      map.addLayer({
        id: "place-cluster-count",
        type: "symbol",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 12,
          "text-font": ["DIN Pro Medium", "Arial Unicode MS Bold"],
        },
        paint: { "text-color": EARTH.paper },
      });
      // The tapped place: a soft amber ring under its pin (works for dots and cup pins alike).
      map.addLayer({
        id: "place-selected",
        type: "circle",
        source: SOURCE_ID,
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-radius": 17,
          "circle-color": EARTH.amber,
          "circle-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 0.35, 0],
          "circle-stroke-width": 2,
          "circle-stroke-color": EARTH.amber,
          "circle-stroke-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 1, 0],
          // Fade the ring in and out rather than blink.
          "circle-opacity-transition": { duration: 200, delay: 0 },
          "circle-stroke-opacity-transition": { duration: 200, delay: 0 },
        },
      });
      // Cafes get a cup pin when the canvas can draw it; otherwise they stay plain dots.
      const cupPins = addCafePinImages(map);
      map.addLayer({
        id: "place-point",
        type: "circle",
        source: SOURCE_ID,
        filter: cupPins
          ? ["all", ["!", ["has", "point_count"]], ["!", ["get", "cafe"]]]
          : ["!", ["has", "point_count"]],
        paint: {
          // Community-added, unverified places get a river-blue pin.
          "circle-color": ["case", ["get", "community"], EARTH.river, EARTH.amber],
          "circle-radius": stripRef.current ? 5 : 7,
          "circle-stroke-width": stripRef.current ? 2 : 2.5,
          "circle-stroke-color": EARTH.paper,
        },
      });
      map.addLayer({
        id: "cafe-point",
        type: "symbol",
        source: SOURCE_ID,
        filter: cupPins ? ["all", ["!", ["has", "point_count"]], ["get", "cafe"]] : ["==", 1, 0],
        layout: {
          "icon-image": ["case", ["get", "community"], CAFE_PIN.community, CAFE_PIN.verified],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
      });

      map.on("click", "place-clusters", (e) => {
        const feature = map.queryRenderedFeatures(e.point, { layers: ["place-clusters"] })[0];
        const clusterId = feature?.properties?.cluster_id;
        const source = map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
        if (clusterId == null || !source) return;
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err || zoom == null) return;
          map.easeTo({ center: (feature.geometry as Point).coordinates as [number, number], zoom });
        });
      });
      map.on("click", POINT_LAYERS, (e) => {
        const f = e.features?.[0];
        if (!f) return;
        const place = placesRef.current.find((p) => p.slug === (f.properties as PinProps).slug);
        if (!place) return;
        select(place.slug);
        if (!desktopRef.current) {
          setSheetPlace(place);
          return;
        }
        const node = document.createElement("div");
        // Draw the card first: Mapbox picks the popup's side from its size when it's added.
        flushSync(() => setPopup({ place, node }));
        const p = new mapboxgl.Popup({ offset: 12, closeButton: false, maxWidth: "none", className: "stay-popup" })
          .setLngLat((f.geometry as Point).coordinates as [number, number])
          .setDOMContent(node)
          .addTo(map);
        p.on("close", () => {
          setPopup((cur) => (cur?.node === node ? null : cur));
          if (selectedRef.current === place.slug) select(null);
        });
      });

      // Phones: a tap on empty map closes the card.
      map.on("click", (e) => {
        if (map.queryRenderedFeatures(e.point, { layers: POINT_LAYERS }).length) return;
        setSheetPlace(null);
        if (!desktopRef.current) select(null);
      });
      for (const layer of ["place-clusters", ...POINT_LAYERS]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
      }
      setLoaded(true);
    });

    // One ring at a time: the newly tapped place, or none.
    const select = (slug: string | null) => {
      const prev = selectedRef.current;
      if (prev && map.getSource(SOURCE_ID)) map.setFeatureState({ source: SOURCE_ID, id: prev }, { selected: false });
      selectedRef.current = slug;
      if (slug) map.setFeatureState({ source: SOURCE_ID, id: slug }, { selected: true });
    };
    selectRef.current = select;

    mapRef.current = map;
    // Dev only: lets browser checks find a pin on screen.
    if (import.meta.env.DEV) (window as unknown as { __exploreMap?: mapboxgl.Map }).__exploreMap = map;
    return () => {
      map.remove();
      mapRef.current = null;
      setLoaded(false);
    };
  }, []);

  // The strip pulled open: let one finger pan; back to a strip, the page scrolls again.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !strip) return;
    map.setCooperativeGestures(!freeGestures && window.matchMedia("(max-width: 1023px)").matches);
  }, [freeGestures, strip, loaded]);

  // New data: redraw and frame the places that are left.
  const frameRef = useRef<() => void>(() => {});
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const data = toGeoJSON(places);
    (map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined)?.setData(data);
    const coords = data.features.map((f) => f.geometry.coordinates as [number, number]);
    frameRef.current = () => {
      userMoved.current = false;
      if (coords.length === 0 || map.getContainer().clientWidth === 0) return;
      if (coords.length === 1) {
        const hidden = stripRef.current && visibleRef.current ? Math.max(0, map.getContainer().clientHeight - visibleRef.current) : 0;
        map.easeTo({ center: coords[0], zoom: 9, offset: [0, -hidden / 2] });
        return;
      }
      const bounds = coords.reduce((b, c) => b.extend(c), new mapboxgl.LngLatBounds(coords[0], coords[0]));
      // The strip: tight, in the part above the list (the rest of the canvas sits under it).
      const hidden = visibleRef.current ? Math.max(0, map.getContainer().clientHeight - visibleRef.current) : 24;
      const padding = stripRef.current ? { top: 20, bottom: hidden + 20, left: 20, right: 20 } : 48;
      map.fitBounds(bounds, { padding, maxZoom: 9, duration: 600 });
    };
    frameRef.current();
  }, [places, loaded]);

  // The sheet came to rest somewhere else: fit the places in the new visible part, unless the rider moved the map.
  // After the sheet's glide (300 ms), not during it: both at once stutters on a phone.
  useEffect(() => {
    if (!loaded || !strip || visibleHeight === undefined || userMoved.current) return;
    const t = window.setTimeout(() => frameRef.current(), 320);
    return () => window.clearTimeout(t);
  }, [visibleHeight, loaded, strip]);

  // On phones the map starts hidden behind the List/Map switch: resize and
  // re-frame when it becomes visible.
  useEffect(() => {
    const el = containerRef.current;
    const map = mapRef.current;
    if (!el || !map || !loaded) return;
    let wasHidden = el.clientWidth === 0;
    const observer = new ResizeObserver(() => {
      map.resize();
      const hidden = el.clientWidth === 0;
      if (wasHidden && !hidden) frameRef.current();
      wasHidden = hidden;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [loaded]);

  if (failed || !isMapboxConfigured) return <MapUnavailable />;

  return (
    <>
      <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of places in Northeast India" />
      {popup && createPortal(<PlacePopupCard place={popup.place} ride={rideOf?.(popup.place) ?? null} />, popup.node)}
      {/* Phones: the list's sheet covers the map's edge, so a pin's card opens in a sheet of its own. */}
      {!desktop && (
        <Sheet
          open={sheetPlace !== null}
          onOpenChange={(o) => !o && closeSheet()}
          side="bottom"
          bare
          title={sheetPlace?.name ?? "Place"}
        >
          {sheetPlace && (
            <PlacePopupCard place={sheetPlace} ride={rideOf?.(sheetPlace) ?? null} layout="sheet" onClose={closeSheet} />
          )}
        </Sheet>
      )}
    </>
  );
};

export default ExploreMap;
