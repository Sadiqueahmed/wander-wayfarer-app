/**
 * R1.35 "Along your route" pins for the /plan map: a clustered GeoJSON layer,
 * one colour and icon per kind, and a popup with the name, km into the route
 * and where the place came from. Popup text uses textContent: names come from
 * riders and OpenStreetMap.
 */
import mapboxgl from "mapbox-gl";
import type { FeatureCollection, Point } from "geojson";
import { Fuel, Landmark, UtensilsCrossed, Wrench, type LucideIcon } from "lucide-react";
import { EARTH } from "@/lib/palette";
import { iconSvg } from "@/lib/map/markerIcon";
import { ALONG_KINDS, SOURCE_TEXT, type AlongKind, type AlongPlace } from "@/lib/route-intel/along";

export const ALONG_SOURCE_ID = "ridgeloom-along";
const CLUSTER_LAYER = "ridgeloom-along-clusters";
const COUNT_LAYER = "ridgeloom-along-cluster-count";
const POINT_LAYER = "ridgeloom-along-point";
const ICON_LAYER = "ridgeloom-along-icon";

/** Red stays for SOS; stays keep amber. */
export const ALONG_COLOR: Record<AlongKind, string> = {
  fuel: EARTH.clay,
  food: EARTH.moss,
  atm: EARTH.forest,
  help: EARTH.river,
};

export const ALONG_ICON: Record<AlongKind, LucideIcon> = {
  fuel: Fuel,
  food: UtensilsCrossed,
  atm: Landmark,
  help: Wrench,
};

const imageId = (kind: AlongKind) => `ridgeloom-along-${kind}`;

export function alongToGeoJSON(places: readonly AlongPlace[]): FeatureCollection<Point, { key: string; kind: AlongKind }> {
  return {
    type: "FeatureCollection",
    features: places.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      properties: { key: p.key, kind: p.kind },
    })),
  };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.style.cssText = css;
  if (text != null) node.textContent = text;
  return node;
}

export interface AlongLayerHandlers {
  getPlace: (key: string) => AlongPlace | undefined;
  /** "km 42 of 310 · 600 m off the road" */
  kmText: (place: AlongPlace) => string;
}

function popupNode(p: AlongPlace, handlers: AlongLayerHandlers): HTMLElement {
  // Theme colours only (they flip with light and dark): the pin colours are too dark to read as text on the dark card.
  const root = el("div", "font-family:inherit;color:hsl(var(--card-foreground));min-width:180px;max-width:230px;");
  const label = ALONG_KINDS.find((k) => k.kind === p.kind)?.label ?? "";
  const kindLine = p.detail && p.detail !== p.name ? `${label} · ${p.detail}` : label;
  const kindRow = el("div", "display:flex;align-items:center;gap:6px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:hsl(var(--primary));font-weight:600;");
  kindRow.append(el("span", `width:8px;height:8px;border-radius:9999px;flex:none;background:${ALONG_COLOR[p.kind]};box-shadow:0 0 0 1.5px ${EARTH.paper};`), el("span", "", kindLine));
  root.append(
    kindRow,
    el("div", "font-size:13px;font-weight:600;margin-top:2px;", p.name),
    el("div", "font-size:12px;color:hsl(var(--muted-foreground));margin-top:2px;font-variant-numeric:tabular-nums;", handlers.kmText(p)),
    el("div", "font-size:11px;color:hsl(var(--muted-foreground));margin-top:4px;", SOURCE_TEXT[p.source]),
  );
  return root;
}

function loadImages(map: mapboxgl.Map): Promise<void> {
  return Promise.all(
    ALONG_KINDS.map(
      ({ kind }) =>
        new Promise<void>((resolve) => {
          if (map.hasImage(imageId(kind))) return resolve();
          const img = new Image(24, 24);
          img.onload = () => {
            if (!map.hasImage(imageId(kind))) map.addImage(imageId(kind), img, { pixelRatio: 2 });
            resolve();
          };
          img.onerror = () => resolve();
          img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg(ALONG_ICON[kind], 24, EARTH.paper))}`;
        }),
    ),
  ).then(() => undefined);
}

const kindColor: mapboxgl.Expression = [
  "match",
  ["get", "kind"],
  "fuel", ALONG_COLOR.fuel,
  "food", ALONG_COLOR.food,
  "atm", ALONG_COLOR.atm,
  ALONG_COLOR.help,
];

/** Adds the source and layers (call again after setStyle wipes them). */
export async function addAlongLayers(map: mapboxgl.Map, data: FeatureCollection): Promise<void> {
  if (map.getSource(ALONG_SOURCE_ID)) return;
  map.addSource(ALONG_SOURCE_ID, { type: "geojson", data, cluster: true, clusterRadius: 40, clusterMaxZoom: 10 });
  map.addLayer({
    id: CLUSTER_LAYER,
    type: "circle",
    source: ALONG_SOURCE_ID,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": EARTH.paper,
      "circle-radius": ["step", ["get", "point_count"], 13, 10, 16, 40, 20],
      "circle-stroke-width": 2,
      "circle-stroke-color": EARTH.espresso,
    },
  });
  map.addLayer({
    id: COUNT_LAYER,
    type: "symbol",
    source: ALONG_SOURCE_ID,
    filter: ["has", "point_count"],
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-size": 12,
      "text-font": ["DIN Pro Medium", "Arial Unicode MS Bold"],
    },
    paint: { "text-color": EARTH.espresso },
  });
  map.addLayer({
    id: POINT_LAYER,
    type: "circle",
    source: ALONG_SOURCE_ID,
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-color": kindColor,
      "circle-radius": 10,
      "circle-stroke-width": 2,
      "circle-stroke-color": EARTH.paper,
    },
  });
  await loadImages(map);
  if (map.getSource(ALONG_SOURCE_ID) && !map.getLayer(ICON_LAYER)) {
    map.addLayer({
      id: ICON_LAYER,
      type: "symbol",
      source: ALONG_SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      layout: {
        "icon-image": ["concat", "ridgeloom-along-", ["get", "kind"]],
        "icon-size": 0.5,
        "icon-allow-overlap": true,
      },
    });
  }
}

export function setAlongData(map: mapboxgl.Map, data: FeatureCollection): void {
  (map.getSource(ALONG_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined)?.setData(data);
}

export function setAlongVisibility(map: mapboxgl.Map, visible: boolean): void {
  for (const id of [CLUSTER_LAYER, COUNT_LAYER, POINT_LAYER, ICON_LAYER]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
  }
}

/** Click/hover handlers on layer ids survive setStyle(); bind once per map. */
export function bindAlongHandlers(map: mapboxgl.Map, handlers: AlongLayerHandlers): void {
  map.on("click", CLUSTER_LAYER, (e) => {
    const feature = map.queryRenderedFeatures(e.point, { layers: [CLUSTER_LAYER] })[0];
    const clusterId = feature?.properties?.cluster_id;
    const source = map.getSource(ALONG_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    if (clusterId == null || !source) return;
    source.getClusterExpansionZoom(clusterId, (err, zoom) => {
      if (err || zoom == null) return;
      map.easeTo({ center: (feature.geometry as Point).coordinates as [number, number], zoom });
    });
  });

  map.on("click", POINT_LAYER, (e) => {
    const f = e.features?.[0];
    const place = f ? handlers.getPlace(String(f.properties?.key)) : undefined;
    if (!f || !place) return;
    new mapboxgl.Popup({ offset: 12, closeButton: true, maxWidth: "250px" })
      .setLngLat((f.geometry as Point).coordinates as [number, number])
      .setDOMContent(popupNode(place, handlers))
      .addTo(map);
  });

  for (const layer of [CLUSTER_LAYER, POINT_LAYER]) {
    map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
  }
}
