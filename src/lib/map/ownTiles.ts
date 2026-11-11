/**
 * Our own map tiles (P11.4): an OpenStreetMap extract of the Northeast in one
 * PMTiles file that we host, drawn with MapLibre. Unlike Mapbox's, these tiles
 * may be stored on the phone, so a map saved for a trip works with no signal.
 *
 * Every tile request goes through the "tw" protocol: a tile saved on the phone
 * is used first, then the hosted file is asked (by HTTP range request) when
 * there's signal. With no signal and no saved tile the map is just blank there.
 *
 * Off until VITE_MAP_TILES_URL is set; the group map then falls back to Mapbox.
 */
import { PMTiles } from "pmtiles";
import { layers, namedFlavor } from "@protomaps/basemaps";
import type { StyleSpecification } from "maplibre-gl";
import { getTile } from "@/lib/offline/store";
import { TILE_MAX_ZOOM } from "@/lib/offline/tiles";

import { MAP_TILES_URL } from "@/config/mapTiles";

export const OWN_TILES_ATTRIBUTION =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a>';

/** Fonts and icons ship with the app (public/map), so labels work offline. */
export const MAP_ASSET_URLS = (() => {
  const fonts = ["Noto Sans Regular", "Noto Sans Medium", "Noto Sans Italic"];
  const ranges = ["0-255", "256-511", "8192-8447"];
  const font = (f: string, r: string) => `/map/fonts/${encodeURIComponent(f)}/${r}.pbf`;
  return [
    ...fonts.flatMap((f) => ranges.map((r) => font(f, r))),
    // Hindi names (the style's only non-Latin font).
    ...["0-255", "2304-2559", "8192-8447"].map((r) => font("Noto Sans Devanagari Regular v1", r)),
    ...["light.json", "light.png", "light@2x.json", "light@2x.png"].map((s) => `/map/sprites/${s}`),
  ];
})();

let archive: PMTiles | null = null;
export function tileArchive(): PMTiles {
  archive ??= new PMTiles(MAP_TILES_URL);
  return archive;
}

const EMPTY = new ArrayBuffer(0);

/** "tw://tiles/14/12345/6789" → saved tile, else the hosted file, else empty. */
export async function loadTile(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  const m = /(\d+)\/(\d+)\/(\d+)$/.exec(url);
  if (!m) return EMPTY;
  const key = `${m[1]}/${m[2]}/${m[3]}`;
  const saved = await getTile(key);
  if (saved) return saved;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return EMPTY;
  try {
    const res = await tileArchive().getZxy(Number(m[1]), Number(m[2]), Number(m[3]), signal);
    return res?.data ?? EMPTY;
  } catch (err) {
    if (signal?.aborted) throw err;
    return EMPTY; // patchy signal: a blank tile beats an error on every pan
  }
}

let registered = false;
/** Registers the "tw" protocol with MapLibre (once). */
export function registerTileProtocol(maplibre: typeof import("maplibre-gl")) {
  if (registered) return;
  maplibre.addProtocol("tw", async (params, abort) => ({ data: await loadTile(params.url, abort.signal) }));
  registered = true;
}

/**
 * The warm editorial look: warm sand land (a shade darker than the page's
 * paper, so the white roads stand out), river-blue water and amber highways.
 */
function flavor() {
  const f = namedFlavor("light");
  return {
    ...f,
    background: "#E9E2D6",
    earth: "#EDE7DC",
    water: "#A9CBD6",
    highway: "#F4C886",
    highway_casing_early: "#D9A75E",
    major_casing_early: "#D6CDBE",
  };
}

/** The style for our own tiles. `origin` is where the app is served (fonts and icons come from it). */
export function ownTilesStyle(origin: string): StyleSpecification {
  return {
    version: 8,
    glyphs: `${origin}/map/fonts/{fontstack}/{range}.pbf`,
    sprite: `${origin}/map/sprites/light`,
    sources: {
      protomaps: {
        type: "vector",
        tiles: ["tw://tiles/{z}/{x}/{y}"],
        minzoom: 0,
        maxzoom: TILE_MAX_ZOOM,
        attribution: OWN_TILES_ATTRIBUTION,
      },
    },
    layers: layers("protomaps", flavor(), { lang: "en" }),
  };
}
