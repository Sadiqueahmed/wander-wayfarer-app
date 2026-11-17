/**
 * Saves the map along a route onto the phone (P11.4): the tiles from
 * `tilesForRoute`, read from our hosted PMTiles file, plus the map's fonts and
 * icons (warmed into the service worker's cache on the web; in the Android app
 * they're inside the app already).
 *
 * Tiles already stored for another trip aren't downloaded again; they just
 * gain this owner. A tile that fails twice is skipped and counted.
 */
import type { LatLng } from "@/types";
import { MAP_ASSET_URLS, tileArchive } from "@/lib/map/ownTiles";
import { deleteMap, putTiles, requestPersistence, saveMapRecord, storedTileSizes, type SavedMap } from "./store";
import { parseTileKey, tilesForRoute } from "./tiles";

export interface MapSaveProgress {
  done: number;
  total: number;
}

const CONCURRENCY = 6;
const BATCH = 100;

async function fetchTile(key: string, signal?: AbortSignal): Promise<ArrayBuffer | null> {
  const t = parseTileKey(key);
  if (!t) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await tileArchive().getZxy(t.z, t.x, t.y, signal);
      // No tile in the archive (open water, edge of the extract): nothing to save, not a failure.
      return res?.data ?? new ArrayBuffer(0);
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }
  return null;
}

async function warmAssets(): Promise<void> {
  await Promise.all(MAP_ASSET_URLS.map((u) => fetch(u).catch(() => undefined)));
}

export async function saveMapForRoute(
  owner: string,
  line: LatLng[],
  onProgress?: (p: MapSaveProgress) => void,
  signal?: AbortSignal,
): Promise<SavedMap> {
  const { keys, maxZoom } = tilesForRoute(line);
  if (keys.length === 0) throw new Error("This route has no line to save a map for.");

  const have = await storedTileSizes(keys);
  const todo = keys.filter((k) => !have.has(k));
  // Tiles already on the phone: just add this owner.
  const haveKeys = [...have.keys()];
  for (let i = 0; i < haveKeys.length; i += 500) {
    await putTiles(owner, haveKeys.slice(i, i + 500).map((key) => ({ key })));
  }

  const total = keys.length;
  let done = have.size;
  let missed = 0;
  let bytes = [...have.values()].reduce((a, b) => a + b, 0);
  onProgress?.({ done, total });
  void warmAssets();

  let pending: Array<{ key: string; data: ArrayBuffer }> = [];
  let writing = Promise.resolve();
  const flush = () => {
    const batch = pending;
    pending = [];
    writing = writing.then(() => (batch.length ? putTiles(owner, batch) : undefined));
    return writing;
  };

  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
      const key = todo[next++];
      const data = await fetchTile(key, signal);
      if (data === null) missed++;
      else if (data.byteLength > 0) {
        pending.push({ key, data });
        bytes += data.byteLength;
        if (pending.length >= BATCH) flush().catch(() => undefined); // the final flush reports a failure
      }
      done++;
      onProgress?.({ done, total });
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker));
  await flush();

  if (todo.length > 0 && missed === todo.length) throw new Error("The map server isn't answering right now. Try again on good signal.");

  const record: SavedMap = {
    id: owner,
    savedAt: new Date().toISOString(),
    tiles: keys.length - missed,
    bytes,
    maxZoom,
    missed,
  };
  await saveMapRecord(record);
  // A re-save after the route changed: let go of the old route's tiles.
  await deleteMap(owner, new Set(keys));
  void requestPersistence();
  return record;
}
