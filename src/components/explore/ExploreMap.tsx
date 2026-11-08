/**
 * ExploreMap (P3.1) — the places on Explore, clustered, with a popup that
 * opens the place page. Lazy-loaded so Mapbox stays out of the first load.
 * The map always shows the same filtered set as the list next to it.
 */
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { FeatureCollection, Point } from "geojson";
import { EARTH } from "@/lib/palette";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, NORTHEAST_CENTER, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import { placeTypeLabel } from "@/lib/places";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";

const SOURCE_ID = "explore-places";

/** `slug` opens the place page. */
type PinProps = { slug: string; name: string; meta: string; community: boolean };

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
          name: p.name,
          meta: [placeTypeLabel(p.category), p.state, p.verification === "community" ? "Community-added" : null]
            .filter(Boolean)
            .join(" · "),
          community: p.verification === "community",
        },
      })),
  };
}

/** Popup built with textContent only, ready for community-added names (P3.3). */
function popupNode(p: PinProps, onOpen: (slug: string) => void): HTMLElement {
  const root = document.createElement("div");
  root.style.cssText = "min-width: 170px;";
  const meta = document.createElement("div");
  meta.textContent = p.meta;
  meta.style.cssText = "font-size: 11px; color: hsl(var(--muted-foreground));";
  const name = document.createElement("div");
  name.textContent = p.name;
  name.style.cssText = "font-size: 14px; font-weight: 600; margin-top: 2px;";
  const open = document.createElement("button");
  open.type = "button";
  open.textContent = "View place →";
  open.style.cssText = "margin-top: 8px; font-size: 12px; font-weight: 600; color: hsl(var(--primary)); background: none; border: 0; padding: 0; cursor: pointer;";
  open.addEventListener("click", () => onOpen(p.slug));
  root.append(meta, name, open);
  return root;
}

interface Props {
  places: ExplorePlace[];
  /** Called with the place slug. */
  onOpen: (slug: string) => void;
}

const ExploreMap = ({ places, onOpen }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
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
        zoom: 5.2,
        // On phones the map sits in the page flow, so one finger scrolls the page.
        cooperativeGestures: window.matchMedia("(max-width: 1023px)").matches,
      });
    } catch (err) {
      console.warn("[ExploreMap] Map could not start:", err);
      setFailed(true);
      return;
    }
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");

    map.on("load", () => {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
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
      map.addLayer({
        id: "place-point",
        type: "circle",
        source: SOURCE_ID,
        filter: ["!", ["has", "point_count"]],
        paint: {
          // Community-added, unverified places get a river-blue pin.
          "circle-color": ["case", ["get", "community"], EARTH.river, EARTH.amber],
          "circle-radius": 7,
          "circle-stroke-width": 2.5,
          "circle-stroke-color": EARTH.paper,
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
      map.on("click", "place-point", (e) => {
        const f = e.features?.[0];
        if (!f) return;
        new mapboxgl.Popup({ offset: 12, closeButton: false })
          .setLngLat((f.geometry as Point).coordinates as [number, number])
          .setDOMContent(popupNode(f.properties as PinProps, (slug) => onOpenRef.current(slug)))
          .addTo(map);
      });
      for (const layer of ["place-clusters", "place-point"]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
      }
      setLoaded(true);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      setLoaded(false);
    };
  }, []);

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
      map.fitBounds(bounds, { padding: 48, maxZoom: 9, duration: 600 });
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

  return <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of places in Northeast India" />;
};

export default ExploreMap;
