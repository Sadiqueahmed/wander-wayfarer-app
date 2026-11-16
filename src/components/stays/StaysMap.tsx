/**
 * StaysMap — Mapbox GL map of stays with native (Supercluster) clustering.
 * Reports which stays are inside the current viewport so the page can list
 * "stays in view"; a pin's popup opens the listing page (P5.2).
 */
import { useEffect, useRef, useState } from "react";
import { EARTH } from "@/lib/palette";
import mapboxgl from "mapbox-gl";
import 'mapbox-gl/dist/mapbox-gl.css';
import type { FeatureCollection, Point } from "geojson";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, NORTHEAST_CENTER, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import { stayLabel, type Stay } from "@/types/stay";
import { placeLine } from "@/lib/listings/stays";

const SOURCE_ID = "stays";
const AMBER = EARTH.amber;
const ESPRESSO = EARTH.espresso;
const PAPER = EARTH.paper;

type StayProps = { id: string; name: string; place: string; type: string };

function toGeoJSON(stays: Stay[]): FeatureCollection<Point, StayProps> {
  return {
    type: "FeatureCollection",
    features: stays
      .filter((s) => s.latitude != null && s.longitude != null)
      .map((s) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [s.longitude as number, s.latitude as number] },
        properties: {
          id: s.id,
          name: s.name,
          place: placeLine(s),
          type: stayLabel(s),
        },
      })),
  };
}

/** Builds popup content with textContent only, since stay names are user-submitted. */
function popupNode(p: StayProps, onOpen: (id: string) => void): HTMLElement {
  const root = document.createElement("div");
  root.style.cssText = `font-family: inherit; color: ${ESPRESSO}; min-width: 170px;`;
  const type = document.createElement("div");
  type.textContent = p.type;
  type.style.cssText = "font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: hsl(var(--primary));";
  const name = document.createElement("div");
  name.textContent = p.name;
  name.style.cssText = "font-size: 13px; font-weight: 600; margin-top: 2px;";
  const place = document.createElement("div");
  place.textContent = p.place;
  place.style.cssText = "font-size: 11px; color: hsl(var(--foreground) / .55); margin-top: 1px;";
  const open = document.createElement("button");
  open.type = "button";
  open.textContent = "View stay →";
  open.style.cssText = "margin-top: 8px; font-size: 12px; font-weight: 600; color: hsl(var(--primary)); background: none; border: 0; padding: 0; cursor: pointer;";
  open.addEventListener("click", () => onOpen(p.id));
  root.append(type, name, place, open);
  return root;
}

interface Props {
  stays: Stay[];
  onVisibleChange: (ids: Set<string>) => void;
  /** Called when the person pans or zooms the map themselves (not on load or fit). */
  onUserMove?: () => void;
  /** Called with the stay id when "View stay" is pressed in a popup. */
  onOpen: (id: string) => void;
}

const StaysMap = ({ stays, onVisibleChange, onUserMove, onOpen }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [deviceError, setDeviceError] = useState(false);
  const onVisibleRef = useRef(onVisibleChange);
  onVisibleRef.current = onVisibleChange;
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const onUserMoveRef = useRef(onUserMove);
  onUserMoveRef.current = onUserMove;

  // Init once.
  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;

    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES[DEFAULT_MAP_STYLE],
        center: NORTHEAST_CENTER,
        zoom: 5.4,
        // The map sits in the page flow on phones: one finger scrolls the page.
        cooperativeGestures: true,
      });
    } catch (err) {
      console.warn("[StaysMap] Map could not start:", err);
      setDeviceError(true);
      return;
    }
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

    map.on("load", () => {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterRadius: 48,
        clusterMaxZoom: 11,
      });

      map.addLayer({
        id: "stay-clusters",
        type: "circle",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        paint: {
          "circle-color": ESPRESSO,
          "circle-radius": ["step", ["get", "point_count"], 16, 5, 20, 15, 26],
          "circle-stroke-width": 3,
          "circle-stroke-color": AMBER,
        },
      });
      map.addLayer({
        id: "stay-cluster-count",
        type: "symbol",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 12,
          "text-font": ["DIN Pro Medium", "Arial Unicode MS Bold"],
        },
        paint: { "text-color": PAPER },
      });
      map.addLayer({
        id: "stay-point",
        type: "circle",
        source: SOURCE_ID,
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": AMBER,
          "circle-radius": 8,
          "circle-stroke-width": 2.5,
          "circle-stroke-color": PAPER,
        },
      });

      map.on("click", "stay-clusters", async (e) => {
        const feature = map.queryRenderedFeatures(e.point, { layers: ["stay-clusters"] })[0];
        const clusterId = feature?.properties?.cluster_id;
        const source = map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
        if (clusterId == null || !source) return;
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err || zoom == null) return;
          map.easeTo({ center: (feature.geometry as Point).coordinates as [number, number], zoom });
        });
      });

      map.on("click", "stay-point", (e) => {
        const f = e.features?.[0];
        if (!f) return;
        new mapboxgl.Popup({ offset: 12, closeButton: false })
          .setLngLat((f.geometry as Point).coordinates as [number, number])
          .setDOMContent(popupNode(f.properties as StayProps, (id) => onOpenRef.current(id)))
          .addTo(map);
      });

      for (const layer of ["stay-clusters", "stay-point"]) {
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

  // Push data whenever stays change.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const source = map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    source?.setData(toGeoJSON(stays));
  }, [stays, loaded]);

  // Report stays inside the viewport (screen-bounds search).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const report = () => {
      const b = map.getBounds();
      if (!b) return;
      const ids = new Set(
        stays
          .filter((s) => s.latitude != null && s.longitude != null && b.contains([s.longitude, s.latitude]))
          .map((s) => s.id),
      );
      onVisibleRef.current(ids);
    };
    // Only moves the person made carry an originalEvent (drag, scroll, the +/- buttons).
    const userMove = (e: { originalEvent?: unknown }) => {
      if (e.originalEvent) onUserMoveRef.current?.();
    };
    report();
    map.on("moveend", report);
    map.on("moveend", userMove);
    return () => {
      map.off("moveend", report);
      map.off("moveend", userMove);
    };
  }, [stays, loaded]);

  if (deviceError || !isMapboxConfigured) return <MapUnavailable />;

  return <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of Northeast stays" />;
};

export default StaysMap;
