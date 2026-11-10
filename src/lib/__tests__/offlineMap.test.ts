import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_TILES,
  TILE_MAX_ZOOM,
  TILE_MIN_ZOOM,
  latToY,
  lngToX,
  parseTileKey,
  tileKey,
  tileWidthKm,
  tilesForRoute,
} from "@/lib/offline/tiles";
import { deleteMap, deletePack, getMapRecord, getTile, putTiles, saveMapRecord, savePack, storedTileSizes } from "@/lib/offline/store";
import type { OfflinePack } from "@/lib/offline/pack";

// Tezpur → Bhalukpong → Bomdila, roughly along NH13.
const ROUTE = [
  { lat: 26.6338, lng: 92.8 },
  { lat: 27.0137, lng: 92.6345 },
  { lat: 27.2645, lng: 92.4159 },
];

const zoomOf = (k: string) => parseTileKey(k)!.z;

describe("tile maths", () => {
  it("matches the standard slippy-map tile for Guwahati", () => {
    // Guwahati (26.1445, 91.7362) at z10 is tile 772/434 (worked out independently with asinh).
    expect(lngToX(91.7362, 10)).toBe(772);
    expect(latToY(26.1445, 10)).toBe(434);
  });

  it("clamps to the world and parses keys", () => {
    expect(lngToX(200, 3)).toBe(7);
    expect(latToY(-89, 3)).toBe(7);
    expect(parseTileKey("14/12/34")).toEqual({ z: 14, x: 12, y: 34 });
    expect(parseTileKey("nope")).toBeNull();
    expect(tileKey({ z: 1, x: 2, y: 3 })).toBe("1/2/3");
  });

  it("a z14 tile is about 2 km wide in the Northeast", () => {
    expect(tileWidthKm(14, 27)).toBeGreaterThan(2);
    expect(tileWidthKm(14, 27)).toBeLessThan(2.3);
  });
});

describe("tilesForRoute", () => {
  it("covers every zoom from 5 to 14 for a short route, without duplicates", () => {
    const { keys, maxZoom } = tilesForRoute(ROUTE);
    expect(maxZoom).toBe(TILE_MAX_ZOOM);
    expect(new Set(keys).size).toBe(keys.length);
    const zooms = new Set(keys.map(zoomOf));
    for (let z = TILE_MIN_ZOOM; z <= TILE_MAX_ZOOM; z++) expect(zooms.has(z)).toBe(true);
    // Lowest zoom first.
    expect(keys.map(zoomOf)).toEqual([...keys.map(zoomOf)].sort((a, b) => a - b));
  });

  it("includes the tile under every point of the road at street level", () => {
    const keys = new Set(tilesForRoute(ROUTE).keys);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const p = { lat: ROUTE[0].lat + (ROUTE[1].lat - ROUTE[0].lat) * t, lng: ROUTE[0].lng + (ROUTE[1].lng - ROUTE[0].lng) * t };
      expect(keys.has(`14/${lngToX(p.lng, 14)}/${latToY(p.lat, 14)}`)).toBe(true);
    }
  });

  it("keeps street level to a narrow strip, not the route's whole box", () => {
    const z14 = tilesForRoute(ROUTE).keys.filter((k) => zoomOf(k) === 14).length;
    // ~90 km of road, ~2.2 km tiles, a 3 km strip each side: a few hundred tiles, not the box's thousands.
    expect(z14).toBeGreaterThan(100);
    expect(z14).toBeLessThan(800);
  });

  it("drops the deepest zooms when the cap is hit, never part of a zoom", () => {
    const full = tilesForRoute(ROUTE);
    const capped = tilesForRoute(ROUTE, full.keys.length - 1);
    expect(capped.maxZoom).toBe(TILE_MAX_ZOOM - 1);
    expect(capped.keys.every((k) => zoomOf(k) <= TILE_MAX_ZOOM - 1)).toBe(true);
    expect(capped.keys).toEqual(full.keys.filter((k) => zoomOf(k) <= TILE_MAX_ZOOM - 1));
  });

  it("a long route stays under the cap", () => {
    // Guwahati → Tawang → back down to Itanagar → Ziro, ~900 km of zig-zag.
    const long = [
      { lat: 26.14, lng: 91.74 },
      { lat: 27.59, lng: 91.87 },
      { lat: 27.08, lng: 93.6 },
      { lat: 27.54, lng: 93.83 },
      { lat: 28.07, lng: 95.33 },
    ];
    const r = tilesForRoute(long);
    expect(r.keys.length).toBeLessThanOrEqual(MAX_TILES);
    expect(r.maxZoom).toBeGreaterThanOrEqual(12);
  });

  it("ignores empty and 0,0 points", () => {
    expect(tilesForRoute([]).keys).toEqual([]);
    expect(tilesForRoute([{ lat: 0, lng: 0 }]).keys).toEqual([]);
    expect(tilesForRoute([ROUTE[0]]).keys.length).toBeGreaterThan(0);
  });
});

const buf = (n: number) => new Uint8Array(n).fill(7).buffer;

const pack = (id: string): OfflinePack => ({
  version: 1,
  id,
  title: "T",
  savedAt: new Date().toISOString(),
  vehicle: "bike",
  distanceKm: 1,
  durationMin: 1,
  roads: "",
  stops: [],
  sketch: ROUTE,
  directions: [],
  days: [],
  alerts: [],
  permits: [],
  contacts: [],
  emergency: [],
  gpx: "",
});

describe("tile store", () => {
  beforeEach(async () => {
    // A fresh database per test.
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase("tripweave-offline");
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    });
  });

  it("stores a tile once and shares it between saved maps", async () => {
    await putTiles("a", [{ key: "14/1/1", data: buf(10) }]);
    await putTiles("b", [{ key: "14/1/1" }, { key: "14/1/2", data: buf(5) }]);
    expect(await storedTileSizes(["14/1/1", "14/1/2", "14/9/9"])).toEqual(new Map([["14/1/1", 10], ["14/1/2", 5]]));

    // Deleting "a" keeps the shared tile for "b".
    await deleteMap("a");
    expect((await getTile("14/1/1"))?.byteLength).toBe(10);
    await deleteMap("b");
    expect(await getTile("14/1/1")).toBeUndefined();
    expect(await getTile("14/1/2")).toBeUndefined();
  });

  it("an entry without data doesn't create a tile", async () => {
    await putTiles("a", [{ key: "14/3/3" }]);
    expect(await getTile("14/3/3")).toBeUndefined();
  });

  it("a prune keeps the record and lets go of the old route's tiles only", async () => {
    await putTiles("a", [{ key: "1/0/0", data: buf(1) }, { key: "2/0/0", data: buf(1) }]);
    await saveMapRecord({ id: "a", savedAt: "x", tiles: 2, bytes: 2, maxZoom: 14, missed: 0 });
    await deleteMap("a", new Set(["2/0/0"]));
    expect(await getTile("1/0/0")).toBeUndefined();
    expect(await getTile("2/0/0")).toBeDefined();
    expect(await getMapRecord("a")).toBeDefined();
  });

  it("deleting a trip deletes its map", async () => {
    await savePack(pack("p1"));
    await putTiles("p1", [{ key: "5/1/1", data: buf(3) }]);
    await saveMapRecord({ id: "p1", savedAt: "x", tiles: 1, bytes: 3, maxZoom: 14, missed: 0 });
    await deletePack("p1");
    expect(await getMapRecord("p1")).toBeUndefined();
    expect(await getTile("5/1/1")).toBeUndefined();
  });
});

describe("saveMapForRoute", () => {
  beforeEach(async () => {
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase("tripweave-offline");
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    });
    vi.resetModules();
  });

  async function withArchive(getZxy: (z: number, x: number, y: number) => Promise<{ data: ArrayBuffer } | undefined>) {
    vi.doMock("@/lib/map/ownTiles", () => ({ MAP_ASSET_URLS: [], tileArchive: () => ({ getZxy }) }));
    return (await import("@/lib/offline/saveMap")).saveMapForRoute;
  }

  it("downloads each tile once, skips tiles already saved and empty ones, and counts failures", async () => {
    const short = [ROUTE[0], { lat: 26.7, lng: 92.78 }];
    const total = tilesForRoute(short).keys.length;
    let calls = 0;
    const save = await withArchive(async (z, x) => {
      calls++;
      if (z === 14 && x % 7 === 0) throw new Error("flaky");
      if (z === 5) return undefined; // not in the archive
      return { data: buf(4) };
    });
    const progress: number[] = [];
    const m = await save("trip", short, (p) => progress.push(p.done));
    expect(progress.at(-1)).toBe(total);
    expect(m.tiles).toBe(total - m.missed);
    expect(m.maxZoom).toBe(TILE_MAX_ZOOM);
    const failing = tilesForRoute(short).keys.filter((k) => zoomOf(k) === 14 && parseTileKey(k)!.x % 7 === 0).length;
    expect(m.missed).toBe(failing);
    expect(calls).toBe(total + failing); // a failing tile is tried twice

    // A second trip over the same road downloads only what's missing.
    calls = 0;
    const save2 = await withArchive(async () => {
      calls++;
      return { data: buf(4) };
    });
    const m2 = await save2("ride:1", short);
    expect(calls).toBe(failing + 1); // the failed ones and the z5 tile that wasn't there
    expect(m2.missed).toBe(0);
    // Deleting the first keeps the tiles the second needs.
    await deleteMap("trip");
    const somez14 = tilesForRoute(short).keys.find((k) => zoomOf(k) === 14 && parseTileKey(k)!.x % 7 !== 0)!;
    expect(await getTile(somez14)).toBeDefined();
  });

  it("fails plainly when the server doesn't answer at all", async () => {
    const save = await withArchive(async () => {
      throw new Error("offline");
    });
    await expect(save("trip", ROUTE.slice(0, 2))).rejects.toThrow(/map server isn't answering/);
  });
});
