/**
 * Minimal IndexedDB store for offline trip packs (no dependency).
 * IndexedDB survives reloads and works with no network; the app shell itself
 * is precached by the service worker, so /offline opens with zero signal.
 */
import type { OfflinePack, OfflinePackSummary } from "./pack";
import type { RideData } from "./rideData";

const DB_NAME = "tripweave-offline";
// 2: adds "ride" (Ride Mode data saved for a trip, P7.5), keyed by the pack id.
const DB_VERSION = 2;
const STORE = "packs";
const RIDE_STORE = "ride";
type StoreName = typeof STORE | typeof RIDE_STORE;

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
}

export const saveRideData = (data: RideData) => tx("readwrite", (s) => s.put(data), RIDE_STORE).then(() => undefined);
export const getRideData = (id: string) => tx<RideData | undefined>("readonly", (s) => s.get(id), RIDE_STORE);
export const deleteRideData = (id: string) => tx("readwrite", (s) => s.delete(id), RIDE_STORE).then(() => undefined);

export async function listPacks(): Promise<OfflinePackSummary[]> {
  const all = await tx<OfflinePack[]>("readonly", (s) => s.getAll());
  return all
    .map(({ id, title, savedAt, distanceKm, durationMin, stops }) => ({
      id,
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
