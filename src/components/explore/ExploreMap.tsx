/**
 * ExploreMap (P3.1) — the places on Explore, clustered. A pin opens a place
 * card (PlacePopupCard: photo, season, Save, Plan a trip here, View). On
 * desktop it's a Mapbox popup beside the pin; on phones and tablets it sits
 * across the top of the map, like the stays map. Lazy-loaded so Mapbox stays
 * out of the first load. The map always shows the same filtered set as the list.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { FeatureCollection, Point } from "geojson";
import { EARTH } from "@/lib/palette";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, NORTHEAST_CENTER, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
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
   * The app's full-screen map (P11.8 B4a): one finger pans the map (no
   * cooperative gestures), no zoom buttons behind the sheet, and the tapped
   * place's card sits below the search and chips.
   */
  fullScreen?: boolean;
  /**
   * Explore's phone map strip (R1.52): a short strip above the list. No zoom
   * buttons ("Full map" sits in that corner), no clusters (every place its own
   * small dot), and framed tight on the places, leaving room for the sheet edge.
   */
  strip?: boolean;
  /** The strip's sheet is pulled down: one finger pans the map (not two). */
  freeGestures?: boolean;
  /** Slugs of the places inside the map's view, after each move. */
  onViewChange?: (slugs: Set<string>) => void;
}

const ExploreMap = ({ places, fullScreen = false, strip = false, freeGestures = false, onViewChange }: Props) => {
  const fullScreenRef = useRef(fullScreen);
  const stripRef = useRef(strip);
  const onViewChangeRef = useRef(onViewChange);
  onViewChangeRef.current = onViewChange;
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
        cooperativeGestures: !fullScreenRef.current && window.matchMedia("(max-width: 1023px)").matches,
      });
    } catch (err) {
      console.warn("[ExploreMap] Map could not start:", err);
      setFailed(true);
      return;
    }
    if (!fullScreenRef.current && !stripRef.current) map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
    // The places in view, for the app's "N places in view" sheet.
    map.on("moveend", () => {
      const report = onViewChangeRef.current;
      if (!report) return;
      const bounds = map.getBounds();
      if (!bounds) return;
      report(new Set(placesRef.current.filter((p) => p.lngLat && bounds.contains(p.lngLat)).map((p) => p.slug)));
    });

    map.on("load", () => {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: !stripRef.current,
        clusterRadius: 44,
        clusterMaxZoom: 10,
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
        p.on("close", () => setPopup((cur) => (cur?.node === node ? null : cur)));
      });

      // Phones: a tap on empty map closes the card.
      map.on("click", (e) => {
        if (!map.queryRenderedFeatures(e.point, { layers: POINT_LAYERS }).length) setSheetPlace(null);
      });
      for (const layer of ["place-clusters", ...POINT_LAYERS]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
      }
      setLoaded(true);
    });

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
      if (coords.length === 0 || map.getContainer().clientWidth === 0) return;
      if (coords.length === 1) {
        map.easeTo({ center: coords[0], zoom: 9 });
        return;
      }
      const bounds = coords.reduce((b, c) => b.extend(c), new mapboxgl.LngLatBounds(coords[0], coords[0]));
      // The strip: tight, with room at the bottom where the list's sheet overlaps it.
      const padding = stripRef.current ? { top: 20, bottom: 44, left: 20, right: 20 } : 48;
      map.fitBounds(bounds, { padding, maxZoom: 9, duration: 600 });
    };
    frameRef.current();
  }, [places, loaded]);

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
      {popup && createPortal(<PlacePopupCard place={popup.place} />, popup.node)}
      {/* The strip is short and the list's sheet covers its edge: its card opens in a sheet of its own. */}
      {strip && !desktop && (
        <Sheet
          open={sheetPlace !== null}
          onOpenChange={(o) => !o && setSheetPlace(null)}
          side="bottom"
          title={<span className="sr-only">{sheetPlace?.name ?? "Place"}</span>}
          className="[&>div:has(>h2)]:border-0 [&>div:has(>h2)]:p-0 [&>div:has(>h2)]:pt-2"
        >
          {sheetPlace && <PlacePopupCard place={sheetPlace} className="w-full border border-border" />}
        </Sheet>
      )}
      {sheetPlace && !desktop && !strip && (
        <div className={cn("absolute inset-x-2 z-10", fullScreen ? "top-[8.25rem]" : "top-2")}>
          <PlacePopupCard
            place={sheetPlace}
            onClose={() => setSheetPlace(null)}
            className="w-full border border-border shadow-[var(--shadow-lg)]"
          />
        </div>
      )}
    </>
  );
};

export default ExploreMap;
