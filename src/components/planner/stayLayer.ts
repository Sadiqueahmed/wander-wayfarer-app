/**
 * Stay pins for the /plan map: a clustered GeoJSON layer plus a popup with
 * Biker Truth badges, host contact (verified stays only) and "Add as night halt".
 * All popup text uses textContent, since stay names are user-submitted.
 */
import mapboxgl from "mapbox-gl";
import type { FeatureCollection, Point } from "geojson";
import { STAY_TYPES, NETWORK_LABELS, type Stay, type StayType, type NetworkReliability } from "@/types/stay";

export const STAY_SOURCE_ID = "tripweave-stays";
const CLUSTER_LAYER = "tripweave-stay-clusters";
const COUNT_LAYER = "tripweave-stay-cluster-count";
const POINT_LAYER = "tripweave-stay-point";
const ICON_LAYER = "tripweave-stay-icon";
const BED_IMAGE = "tripweave-bed";

const AMBER = "#D97706";
const DEMO_AMBER = "#F59E0B";
const ESPRESSO = "#14120F";
const PAPER = "#FAF7F2";

/** Lucide "bed-double" glyph, rasterised once for the symbol layer. */
const BED_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FAF7F2" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/></svg>';

export interface StayLayerHandlers {
  getStay: (id: string) => Stay | undefined;
  isAdded: (stay: Stay) => boolean;
  onAdd?: (stay: Stay) => void;
}

const formatINR = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** Digits with country code; bare 10-digit Indian numbers get the 91 prefix. */
export const digitsOnly = (phone: string) => {
  const d = phone.replace(/[^0-9]/g, "");
  return d.length === 10 ? `91${d}` : d;
};

export function staysToGeoJSON(stays: Stay[]): FeatureCollection<Point, { id: string; demo: boolean }> {
  return {
    type: "FeatureCollection",
    features: stays
      .filter((s) => s.latitude != null && s.longitude != null)
      .map((s) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [s.longitude as number, s.latitude as number] },
        properties: { id: s.id, demo: !!s.is_demo },
      })),
  };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.style.cssText = css;
  if (text != null) node.textContent = text;
  return node;
}

function popupNode(stay: Stay, handlers: StayLayerHandlers, close: () => void): HTMLElement {
  const root = el("div", `font-family:inherit;color:${ESPRESSO};min-width:190px;max-width:230px;`);

  const typeLabel = STAY_TYPES[stay.stay_type as StayType] ?? "Stay";
  const tag = stay.is_demo ? " · DEMO" : stay.status === "pending" ? " · Pending review" : "";
  root.append(
    el("div", "font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#B45309;", typeLabel + tag),
    el("div", "font-size:13px;font-weight:600;margin-top:2px;", stay.name),
    el("div", "font-size:11px;color:rgba(20,18,15,.55);margin-top:1px;", `${stay.village}, ${stay.state}`),
  );

  if (stay.price_min != null) {
    const price =
      stay.price_max != null && stay.price_max !== stay.price_min
        ? `${formatINR(stay.price_min)}–${formatINR(stay.price_max)}`
        : formatINR(stay.price_min);
    root.append(el("div", "font-size:12px;font-weight:600;margin-top:6px;font-variant-numeric:tabular-nums;", `${price} / night`));
  }

  const network = (stay.network_reliability in NETWORK_LABELS ? stay.network_reliability : "unknown") as NetworkReliability;
  const badges: [string, boolean][] = [
    ["Bike parking", stay.has_bike_parking],
    ["Hot water", stay.has_hot_water],
    ["Fireplace", stay.has_fireplace],
    [NETWORK_LABELS[network], network === "good" || network === "patchy"],
  ];
  const badgeRow = el("div", "display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;");
  for (const [label, on] of badges) {
    badgeRow.append(
      el(
        "span",
        `font-size:10px;padding:2px 6px;border-radius:5px;${
          on ? "background:rgba(217,119,6,.1);color:#B45309;" : "background:rgba(20,18,15,.04);color:rgba(20,18,15,.35);text-decoration:line-through;"
        }`,
        label,
      ),
    );
  }
  root.append(badgeRow);

  const actions = el("div", "display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;");
  const btnCss =
    "font-size:11px;font-weight:500;padding:5px 8px;border-radius:7px;cursor:pointer;text-decoration:none;display:inline-block;";

  const canContact = !stay.is_demo && stay.status !== "pending";
  const phone = stay.host_phone ? digitsOnly(stay.host_phone) : "";
  const whatsapp = stay.host_whatsapp ? digitsOnly(stay.host_whatsapp) : "";
  if (canContact && phone) {
    const a = el("a", `${btnCss}border:1px solid rgba(20,18,15,.12);color:${ESPRESSO};`, "Call");
    a.href = `tel:+${phone}`;
    actions.append(a);
  }
  if (canContact && whatsapp) {
    const a = el("a", `${btnCss}border:1px solid rgba(20,18,15,.12);color:${ESPRESSO};`, "WhatsApp");
    a.href = `https://wa.me/${whatsapp}`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    actions.append(a);
  }

  if (handlers.onAdd) {
    const added = handlers.isAdded(stay);
    const b = el(
      "button",
      `${btnCss}border:none;${added ? "background:rgba(20,18,15,.06);color:rgba(20,18,15,.45);cursor:default;" : `background:${ESPRESSO};color:${PAPER};`}`,
      added ? "Added to trip" : "Add as night halt",
    );
    b.type = "button";
    b.disabled = added;
    b.addEventListener("click", () => {
      handlers.onAdd?.(stay);
      close();
    });
    actions.append(b);
  }

  if (!canContact) {
    root.append(
      el(
        "div",
        "font-size:10px;color:rgba(20,18,15,.45);margin-top:6px;",
        stay.is_demo ? "Demo listing: contact disabled." : "Contact shown once an admin verifies this stay.",
      ),
    );
  }
  if (actions.childElementCount > 0) root.append(actions);
  return root;
}

function loadBedImage(map: mapboxgl.Map): Promise<void> {
  if (map.hasImage(BED_IMAGE)) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image(24, 24);
    img.onload = () => {
      if (!map.hasImage(BED_IMAGE)) map.addImage(BED_IMAGE, img, { pixelRatio: 2 });
      resolve();
    };
    img.onerror = () => resolve();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BED_SVG)}`;
  });
}

/** Adds the stays source and layers (call again after setStyle wipes them). */
export async function addStayLayers(map: mapboxgl.Map, data: FeatureCollection): Promise<void> {
  if (map.getSource(STAY_SOURCE_ID)) return;
  map.addSource(STAY_SOURCE_ID, { type: "geojson", data, cluster: true, clusterRadius: 48, clusterMaxZoom: 11 });
  map.addLayer({
    id: CLUSTER_LAYER,
    type: "circle",
    source: STAY_SOURCE_ID,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": ESPRESSO,
      "circle-radius": ["step", ["get", "point_count"], 15, 5, 19, 15, 24],
      "circle-stroke-width": 3,
      "circle-stroke-color": AMBER,
    },
  });
  map.addLayer({
    id: COUNT_LAYER,
    type: "symbol",
    source: STAY_SOURCE_ID,
    filter: ["has", "point_count"],
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-size": 12,
      "text-font": ["DIN Pro Medium", "Arial Unicode MS Bold"],
    },
    paint: { "text-color": PAPER },
  });
  map.addLayer({
    id: POINT_LAYER,
    type: "circle",
    source: STAY_SOURCE_ID,
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-color": ["case", ["get", "demo"], DEMO_AMBER, AMBER],
      "circle-radius": 11,
      "circle-stroke-width": 2.5,
      "circle-stroke-color": PAPER,
    },
  });
  await loadBedImage(map);
  if (map.getSource(STAY_SOURCE_ID) && map.hasImage(BED_IMAGE) && !map.getLayer(ICON_LAYER)) {
    map.addLayer({
      id: ICON_LAYER,
      type: "symbol",
      source: STAY_SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      layout: { "icon-image": BED_IMAGE, "icon-size": 0.55, "icon-allow-overlap": true },
    });
  }
}

export function setStayData(map: mapboxgl.Map, data: FeatureCollection): void {
  (map.getSource(STAY_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined)?.setData(data);
}

export function setStayVisibility(map: mapboxgl.Map, visible: boolean): void {
  for (const id of [CLUSTER_LAYER, COUNT_LAYER, POINT_LAYER, ICON_LAYER]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
  }
}

/** Click/hover handlers on layer ids survive setStyle(); bind once per map. */
export function bindStayHandlers(map: mapboxgl.Map, handlers: StayLayerHandlers): void {
  map.on("click", CLUSTER_LAYER, (e) => {
    const feature = map.queryRenderedFeatures(e.point, { layers: [CLUSTER_LAYER] })[0];
    const clusterId = feature?.properties?.cluster_id;
    const source = map.getSource(STAY_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    if (clusterId == null || !source) return;
    source.getClusterExpansionZoom(clusterId, (err, zoom) => {
      if (err || zoom == null) return;
      map.easeTo({ center: (feature.geometry as Point).coordinates as [number, number], zoom });
    });
  });

  map.on("click", POINT_LAYER, (e) => {
    const f = e.features?.[0];
    const stay = f ? handlers.getStay(String(f.properties?.id)) : undefined;
    if (!f || !stay) return;
    const popup = new mapboxgl.Popup({ offset: 14, closeButton: true, maxWidth: "250px" });
    popup
      .setLngLat((f.geometry as Point).coordinates as [number, number])
      .setDOMContent(popupNode(stay, handlers, () => popup.remove()))
      .addTo(map);
  });

  for (const layer of [CLUSTER_LAYER, POINT_LAYER]) {
    map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
  }
}
