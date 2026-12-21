/**
 * Minimal IndexedDB store for offline trip packs (no dependency).
 * IndexedDB survives reloads and works with no network; the app shell itself
 * is precached by the service worker, so /offline opens with zero signal.
 */
import type { OfflinePack, OfflinePackSummary } from "./pack";
import type { RideData } from "./rideData";

// Kept from the old name (TripWeave): renaming the database would wipe trips saved offline.
const DB_NAME = "tripweave-offline";
// 2: adds "ride" (Ride Mode data saved for a trip, P7.5), keyed by the pack id.
// 3: adds "tiles" (map tiles, shared between saved maps) and "maps" (one record per saved map), P11.4.
const DB_VERSION = 3;
const STORE = "packs";
const RIDE_STORE = "ride";
const TILE_STORE = "tiles";
const MAP_STORE = "maps";
type StoreName = typeof STORE | typeof RIDE_STORE | typeof TILE_STORE | typeof MAP_STORE;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Offline storage isn't available in this browser."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(RIDE_STORE)) db.createObjectStore(RIDE_STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(TILE_STORE)) db.createObjectStore(TILE_STORE, { keyPath: "key" });
      if (!db.objectStoreNames.contains(MAP_STORE)) db.createObjectStore(MAP_STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Couldn't open offline storage."));
  });
}

async function tx<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
  name: StoreName = STORE,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(name, mode);
      const req = run(t.objectStore(name));
      t.oncomplete = () => resolve(req.result);
      t.onerror = () => reject(t.error ?? req.error ?? new Error("Offline storage error."));
      t.onabort = () => reject(t.error ?? new Error("Offline storage was full or blocked."));
    });
  } finally {
    db.close();
  }
}

export const savePack = (pack: OfflinePack) => tx("readwrite", (s) => s.put(pack)).then(() => undefined);
export const getPack = (id: string) => tx<OfflinePack | undefined>("readonly", (s) => s.get(id));
export async function deletePack(id: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(id));
  await deleteRideData(id);
  await deleteMap(id);
}

export const saveRideData = (data: RideData) => tx("readwrite", (s) => s.put(data), RIDE_STORE).then(() => undefined);
export const getRideData = (id: string) => tx<RideData | undefined>("readonly", (s) => s.get(id), RIDE_STORE);
export const deleteRideData = (id: string) => tx("readwrite", (s) => s.delete(id), RIDE_STORE).then(() => undefined);

export async function listPacks(): Promise<OfflinePackSummary[]> {
  const all = await tx<OfflinePack[]>("readonly", (s) => s.getAll());
  return all
    .map(({ id, tripId, title, savedAt, distanceKm, durationMin, stops }) => ({
      id,
      ...(tripId ? { tripId } : {}),
      title,
      savedAt,
      distanceKm,
      durationMin,
      from: stops[0]?.name ?? "",
      to: stops[stops.length - 1]?.name ?? "",
    }))
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** Ask the browser not to evict offline data under storage pressure (best effort). */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/* ── Saved map tiles (P11.4) ─────────────────────────────────────────────── */

/**
 * A tile is stored once, whichever saved maps need it; `owners` lists them
 * (a trip pack id, or "ride:<id>" for a group ride's map). A tile is deleted
 * when its last owner is.
 */
export interface StoredTile {
  key: string;
  data: ArrayBuffer;
  owners: string[];
}

/** What one saved map holds. */
export interface SavedMap {
  /** The owner: a trip pack id or "ride:<id>". */
  id: string;
  savedAt: string;
  tiles: number;
  bytes: number;
  /** The deepest zoom saved (below 14 when the route was too long for full detail). */
  maxZoom: number;
  /** Tiles that didn't download. */
  missed: number;
}

/**
 * Tile reads come in bursts of dozens as the map pans, so they share one
 * connection instead of opening the database for each. It closes itself if
 * another tab upgrades the database.
 */
let readDb: Promise<IDBDatabase> | null = null;
function tileDb(): Promise<IDBDatabase> {
  if (!readDb) {
    readDb = openDb().then((db) => {
      db.onversionchange = () => {
        db.close();
        readDb = null;
      };
      db.onclose = () => {
        readDb = null;
      };
      return db;
    });
    readDb.catch(() => {
      readDb = null;
    });
  }
  return readDb;
}

/** A saved tile's bytes, or undefined. Never throws: a broken store just means "not saved". */
export async function getTile(key: string): Promise<ArrayBuffer | undefined> {
  try {
    const db = await tileDb();
    return await new Promise((resolve) => {
      const req = db.transaction(TILE_STORE, "readonly").objectStore(TILE_STORE).get(key);
      req.onsuccess = () => resolve((req.result as StoredTile | undefined)?.data);
      req.onerror = () => resolve(undefined);
    });
  } catch {
    return undefined;
  }
}

/** Which of these tiles are already stored, with their sizes (so a re-save or a second trip over the same road skips them). */
export async function storedTileSizes(keys: string[]): Promise<Map<string, number>> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const have = new Map<string, number>();
      const t = db.transaction(TILE_STORE, "readonly");
      const s = t.objectStore(TILE_STORE);
      for (const k of keys) {
        const req = s.get(k);
        req.onsuccess = () => {
          const tile = req.result as StoredTile | undefined;
          if (tile) have.set(k, tile.data.byteLength);
        };
      }
      t.oncomplete = () => resolve(have);
      t.onerror = () => reject(t.error ?? new Error("Offline storage error."));
    });
  } finally {
    db.close();
  }
}

/**
 * Adds `owner` to these tiles, storing the bytes of any that are new.
 * Entries without data must already be stored (they only gain the owner).
 */
export async function putTiles(owner: string, entries: Array<{ key: string; data?: ArrayBuffer }>): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction(TILE_STORE, "readwrite");
      const s = t.objectStore(TILE_STORE);
      for (const { key, data } of entries) {
        const req = s.get(key);
        req.onsuccess = () => {
          const cur = req.result as StoredTile | undefined;
          if (cur) {
            if (!cur.owners.includes(owner)) s.put({ ...cur, owners: [...cur.owners, owner] });
          } else if (data) {
            s.put({ key, data, owners: [owner] } satisfies StoredTile);
          }
        };
      }
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error ?? new Error("Offline storage error."));
      t.onabort = () => reject(t.error ?? new Error("Offline storage was full or blocked."));
    });
  } finally {
    db.close();
  }
}

export const saveMapRecord = (m: SavedMap) => tx("readwrite", (s) => s.put(m), MAP_STORE).then(() => undefined);
export const getMapRecord = (id: string) => tx<SavedMap | undefined>("readonly", (s) => s.get(id), MAP_STORE);
export const listMapRecords = () => tx<SavedMap[]>("readonly", (s) => s.getAll(), MAP_STORE);

/**
 * Removes a saved map: its record, and every tile no other saved map needs.
 * With `keep`, it's a prune after a re-save instead: the record stays, and the
 * owner lets go only of tiles outside `keep` (the old route's).
 */
export async function deleteMap(owner: string, keep?: ReadonlySet<string>): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction([TILE_STORE, MAP_STORE], "readwrite");
      if (!keep) t.objectStore(MAP_STORE).delete(owner);
      const cursorReq = t.objectStore(TILE_STORE).openCursor();
      cursorReq.onsuccess = () => {
        const c = cursorReq.result;
        if (!c) return;
        const tile = c.value as StoredTile;
        if (tile.owners.includes(owner) && !keep?.has(tile.key)) {
          const owners = tile.owners.filter((o) => o !== owner);
          if (owners.length === 0) c.delete();
          else c.update({ ...tile, owners });
        }
        c.continue();
      };
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error ?? new Error("Offline storage error."));
    });
  } finally {
    db.close();
  }
}
