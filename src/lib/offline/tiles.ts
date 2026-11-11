/**
 * Which map tiles to save for a route (P11.4). Pure maths, no I/O.
 *
 * Tiles are the usual web-mercator z/x/y. A route gets:
 *   - z5 to z8: the route's whole box, padded, for an overview;
 *   - z9 to z11: a 10 km strip each side, enough to see the valley you're in;
 *   - z12 to z14: a 3 km strip each side, street level along the road.
 * The map overzooms past z14, so that's the deepest we save.
 */
import type { LatLng } from "@/types";

export const TILE_MIN_ZOOM = 5;
export const TILE_MAX_ZOOM = 14;
/** One save stops here (roughly 1,500 km of route at full detail). */
export const MAX_TILES = 8000;

/** Strip width each side of the route, in km, per zoom. Infinity = the whole padded box. */
export function bufferKm(z: number): number {
  if (z <= 8) return Infinity;
  if (z <= 11) return 10;
  return 3;
}

const BOX_PAD_KM = 20;
const KM_PER_DEG_LAT = 111.32;

export interface Tile {
  z: number;
  x: number;
  y: number;
}

export const tileKey = ({ z, x, y }: Tile) => `${z}/${x}/${y}`;

export function parseTileKey(key: string): Tile | null {
  const m = /^(\d+)\/(\d+)\/(\d+)$/.exec(key);
  return m ? { z: Number(m[1]), x: Number(m[2]), y: Number(m[3]) } : null;
}

const clampLat = (lat: number) => Math.max(-85.0511, Math.min(85.0511, lat));

export function lngToX(lng: number, z: number): number {
  const n = 2 ** z;
  return Math.min(n - 1, Math.max(0, Math.floor(((lng + 180) / 360) * n)));
}

export function latToY(lat: number, z: number): number {
  const n = 2 ** z;
  const r = (clampLat(lat) * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  return Math.min(n - 1, Math.max(0, Math.floor(y)));
}

/** Width of one tile at this zoom and latitude, in km. */
export function tileWidthKm(z: number, lat: number): number {
  return ((40_075 * Math.cos((clampLat(lat) * Math.PI) / 180)) / 2 ** z);
}

interface Box {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

function padBox(p: LatLng, km: number): Box {
  const dLat = km / KM_PER_DEG_LAT;
  const dLng = km / (KM_PER_DEG_LAT * Math.max(0.01, Math.cos((p.lat * Math.PI) / 180)));
  return { minLat: p.lat - dLat, maxLat: p.lat + dLat, minLng: p.lng - dLng, maxLng: p.lng + dLng };
}

function addBox(out: Set<string>, box: Box, z: number) {
  const x0 = lngToX(box.minLng, z);
  const x1 = lngToX(box.maxLng, z);
  const y0 = latToY(box.maxLat, z); // y grows southwards
  const y1 = latToY(box.minLat, z);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.add(`${z}/${x}/${y}`);
}

/** Points along the line no further apart than `stepKm` (straight-line, good enough at this scale). */
function densify(line: LatLng[], stepKm: number): LatLng[] {
  const out: LatLng[] = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const dy = (b.lat - a.lat) * KM_PER_DEG_LAT;
    const dx = (b.lng - a.lng) * KM_PER_DEG_LAT * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
    const n = Math.ceil(Math.hypot(dx, dy) / stepKm);
    for (let k = 1; k <= n; k++) out.push({ lat: a.lat + ((b.lat - a.lat) * k) / n, lng: a.lng + ((b.lng - a.lng) * k) / n });
  }
  return out;
}

export interface RouteTiles {
  /** Tile keys ("z/x/y"), lowest zoom first. */
  keys: string[];
  /** The deepest zoom that fitted under MAX_TILES. Below TILE_MAX_ZOOM means the save is less detailed. */
  maxZoom: number;
}

/**
 * The tiles covering a route, lowest zoom first. Zooms are added whole: if the
 * next zoom would take the total over `maxTiles`, it and deeper ones are left out.
 */
export function tilesForRoute(line: LatLng[], maxTiles = MAX_TILES): RouteTiles {
  const pts = line.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && !(p.lat === 0 && p.lng === 0));
  if (pts.length === 0) return { keys: [], maxZoom: TILE_MIN_ZOOM - 1 };

  const box: Box = {
    minLat: Math.min(...pts.map((p) => p.lat)),
    maxLat: Math.max(...pts.map((p) => p.lat)),
    minLng: Math.min(...pts.map((p) => p.lng)),
    maxLng: Math.max(...pts.map((p) => p.lng)),
  };
  const midLat = (box.minLat + box.maxLat) / 2;
  const padLat = BOX_PAD_KM / KM_PER_DEG_LAT;
  const padLng = BOX_PAD_KM / (KM_PER_DEG_LAT * Math.cos((midLat * Math.PI) / 180));
  const padded: Box = { minLat: box.minLat - padLat, maxLat: box.maxLat + padLat, minLng: box.minLng - padLng, maxLng: box.maxLng + padLng };

  const keys: string[] = [];
  let maxZoom = TILE_MIN_ZOOM - 1;
  for (let z = TILE_MIN_ZOOM; z <= TILE_MAX_ZOOM; z++) {
    const zoomTiles = new Set<string>();
    const buf = bufferKm(z);
    if (!Number.isFinite(buf)) {
      addBox(zoomTiles, padded, z);
    } else {
      // Sample at most half a tile (or half the strip) apart so no tile along the road is skipped.
      const step = Math.max(0.2, Math.min(buf, tileWidthKm(z, midLat)) / 2);
      for (const p of densify(pts.length === 1 ? [pts[0], pts[0]] : pts, step)) addBox(zoomTiles, padBox(p, buf), z);
    }
    if (keys.length + zoomTiles.size > maxTiles) break;
    keys.push(...zoomTiles);
    maxZoom = z;
  }
  return { keys, maxZoom };
}
