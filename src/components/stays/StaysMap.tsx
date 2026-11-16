/**
 * StaysMap — Mapbox GL map of stays with native (Supercluster) clustering.
 * Reports which stays are inside the current viewport so the page can list
 * "stays in view". A pin opens a small card (StayPopupCard: Plan route, Save,
 * View). On desktop it's a Mapbox popup beside the pin; on phones and tablets
 * it sits across the top of the map, as in map apps, because a bubble beside
 * a pin doesn't fit a phone-width map.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { EARTH } from "@/lib/palette";
import mapboxgl from "mapbox-gl";
import 'mapbox-gl/dist/mapbox-gl.css';
import type { FeatureCollection, Point } from "geojson";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, NORTHEAST_CENTER, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import type { Stay } from "@/types/stay";
import StayPopupCard from "./StayPopupCard";
import { useBreakpoint } from "@/hooks/useBreakpoint";

const SOURCE_ID = "stays";
const AMBER = EARTH.amber;
const ESPRESSO = EARTH.espresso;
const PAPER = EARTH.paper;

type StayProps = { id: string };

function toGeoJSON(stays: Stay[]): FeatureCollection<Point, StayProps> {
  return {
    type: "FeatureCollection",
    features: stays
      .filter((s) => s.latitude != null && s.longitude != null)
      .map((s) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [s.longitude as number, s.latitude as number] },
        properties: { id: s.id },
      })),
  };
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
  const staysRef = useRef(stays);
  staysRef.current = stays;
  // Desktop: the open popup's stay and the element React renders the card into.
  const [popup, setPopup] = useState<{ stay: Stay; node: HTMLDivElement } | null>(null);
  // Phones and tablets: the stay whose card is shown across the top of the map.
  const [sheetStay, setSheetStay] = useState<Stay | null>(null);
  const desktop = useBreakpoint() === "desktop";
  const desktopRef = useRef(desktop);
  desktopRef.current = desktop;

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
        const stay = staysRef.current.find((s) => s.id === (f.properties as StayProps).id);
        if (!stay) return;
        if (!desktopRef.current) {
          setSheetStay(stay);
          return;
        }
        const node = document.createElement("div");
        // Draw the card first: Mapbox picks the popup's side from its size when it's added,
        // and an empty box made it open off the map's edge on phones.
        flushSync(() => setPopup({ stay, node }));
        const p = new mapboxgl.Popup({ offset: 12, closeButton: false, maxWidth: "none", className: "stay-popup" })
          .setLngLat((f.geometry as Point).coordinates as [number, number])
          .setDOMContent(node)
          .addTo(map);
        p.on("close", () => setPopup((cur) => (cur?.node === node ? null : cur)));
      });

      // Phones: a tap on empty map closes the card.
      map.on("click", (e) => {
        if (!map.queryRenderedFeatures(e.point, { layers: ["stay-point"] }).length) setSheetStay(null);
      });

      for (const layer of ["stay-clusters", "stay-point"]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
      }

      setLoaded(true);
    });

    mapRef.current = map;
    // Dev only: lets browser checks find a pin on screen.
    if (import.meta.env.DEV) (window as unknown as { __staysMap?: mapboxgl.Map }).__staysMap = map;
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

  return (
    <>
      <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of Northeast stays" />
      {popup && createPortal(<StayPopupCard stay={popup.stay} onOpen={(id) => onOpenRef.current(id)} />, popup.node)}
      {sheetStay && !desktop && (
        <div className="absolute inset-x-2 top-2 z-10">
          <StayPopupCard
            stay={sheetStay}
            onOpen={(id) => onOpenRef.current(id)}
            onClose={() => setSheetStay(null)}
            className="w-full border border-border shadow-[var(--shadow-lg)]"
          />
        </div>
      )}
    </>
  );
};

export default StaysMap;
