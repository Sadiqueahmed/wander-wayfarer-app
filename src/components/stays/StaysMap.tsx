/**
 * StaysMap — Mapbox GL map of stays with native (Supercluster) clustering.
 * Reports which stays are inside the current viewport so the page can list
 * "stays in view".
 */
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import 'mapbox-gl/dist/mapbox-gl.css';
import type { FeatureCollection, Point } from "geojson";
import {
  MAPBOX_TOKEN,
  MAP_STYLES,
  NORTHEAST_CENTER,
  isMapboxConfigured,
  MAPBOX_NOT_CONFIGURED_MESSAGE,
} from "@/config/mapbox";
import { STAY_TYPES, type Stay, type StayType } from "@/types/stay";

const SOURCE_ID = "stays";
const AMBER = "#D97706";
const ESPRESSO = "#14120F";
const PAPER = "#FAF7F2";

type StayProps = { id: string; name: string; place: string; type: string; demo: boolean };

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
          place: `${s.village}, ${s.state}`,
          type: STAY_TYPES[s.stay_type as StayType] ?? "Stay",
          demo: !!s.is_demo,
        },
      })),
  };
}

/** Builds popup content with textContent only, since stay names are user-submitted. */
function popupNode(p: StayProps): HTMLElement {
  const root = document.createElement("div");
  root.style.cssText = `font-family: inherit; color: ${ESPRESSO}; min-width: 160px;`;
  const type = document.createElement("div");
  type.textContent = p.demo ? `${p.type} · DEMO` : p.type;
  type.style.cssText = "font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #B45309;";
  const name = document.createElement("div");
  name.textContent = p.name;
  name.style.cssText = "font-size: 13px; font-weight: 600; margin-top: 2px;";
  const place = document.createElement("div");
  place.textContent = p.place;
  place.style.cssText = "font-size: 11px; color: rgba(20,18,15,.55); margin-top: 1px;";
  root.append(type, name, place);
  return root;
}

interface Props {
  stays: Stay[];
  onVisibleChange: (ids: Set<string>) => void;
}

const StaysMap = ({ stays, onVisibleChange }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [deviceError, setDeviceError] = useState(false);
  const onVisibleRef = useRef(onVisibleChange);
  onVisibleRef.current = onVisibleChange;

  // Init once.
  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;

    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES.outdoors,
        center: NORTHEAST_CENTER,
        zoom: 5.4,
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
          "circle-color": ["case", ["get", "demo"], "#F59E0B", AMBER],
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
          .setDOMContent(popupNode(f.properties as StayProps))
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
    report();
    map.on("moveend", report);
    return () => {
      map.off("moveend", report);
    };
  }, [stays, loaded]);

  if (deviceError || !isMapboxConfigured) {
    return (
      <div
        className="h-[420px] rounded-2xl flex items-center justify-center text-sm px-6 text-center"
        style={{ background: "rgba(20, 18, 15, 0.04)", color: "rgba(20, 18, 15, 0.5)" }}
      >
        {deviceError
          ? "This browser couldn't start the interactive map (WebGL is off or unsupported). The stays list below still works."
          : MAPBOX_NOT_CONFIGURED_MESSAGE}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-[420px] sm:h-[480px] w-full rounded-2xl overflow-hidden"
      style={{ border: "1px solid rgba(20, 18, 15, 0.08)" }}
      aria-label="Map of Northeast stays"
    />
  );
};

export default StaysMap;
