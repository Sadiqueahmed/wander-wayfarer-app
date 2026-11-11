/**
 * The map engine for maps that should work offline (P11.4): MapLibre with our
 * own tiles when VITE_MAP_TILES_URL is set, otherwise Mapbox as before.
 * The two share the API these maps use (Map, Marker, Popup, LngLatBounds,
 * NavigationControl, sources and layers), so callers write against MapLibre's
 * types. Each engine loads in its own chunk.
 */
import type { StyleSpecification } from "maplibre-gl";
import { isMapboxConfigured } from "@/config/mapbox";
import { isOwnTilesConfigured } from "@/config/mapTiles";

export type MapLib = typeof import("maplibre-gl");

export interface MapEngine {
  lib: MapLib;
  style: string | StyleSpecification;
  /** True when tiles saved on the phone are used (our own tiles). */
  offline: boolean;
}

export const isOfflineMapEngine = isOwnTilesConfigured;
export const isMapEngineConfigured = isOwnTilesConfigured || isMapboxConfigured;

export async function loadMapEngine(): Promise<MapEngine> {
  if (isOwnTilesConfigured) {
    const [{ default: lib }, own] = await Promise.all([import("./maplibre"), import("./ownTiles")]);
    own.registerTileProtocol(lib);
    return { lib, style: own.ownTilesStyle(window.location.origin), offline: true };
  }
  const [{ default: lib }, { MAPBOX_TOKEN, MAP_STYLES }] = await Promise.all([import("./mapbox"), import("@/config/mapbox")]);
  lib.accessToken = MAPBOX_TOKEN;
  return { lib: lib as unknown as MapLib, style: MAP_STYLES.streets, offline: false };
}
