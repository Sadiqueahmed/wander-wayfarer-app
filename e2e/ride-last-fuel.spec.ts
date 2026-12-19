import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * R1.35d: on a trip saved for offline, Ride Mode's Next fuel tile warns at the
 * last pump before a long stretch with no fuel, and inside the stretch says how
 * far the next pump is, even past the tile's usual 60 km. The test GPS starts
 * at Tawang (playwright.config.ts).
 */

const TRIP_ID = "e2e-last-fuel";
// Due north from Tawang, ~150 km: ~1.11 km per 0.01°.
const LINE = Array.from({ length: 136 }, (_, i) => ({ lat: +(27.586 + i * 0.01).toFixed(3), lng: 91.859 }));
const atKm = (km: number) => ({ lat: 27.586 + km / 111, lng: 91.859 });

/** A pump at km 5 (OSM and Mapbox both list it), then nothing until Mapbox's at km 140. */
function rideData(extra: Record<string, unknown> = {}) {
  const p5 = atKm(5);
  const p140 = atKm(140);
  return {
    version: 1,
    id: TRIP_ID,
    savedAt: new Date().toISOString(),
    osm: [{ ref: "node/5", kind: "fuel", name: "HPCL Tawang", ...p5, open24h: false, detail: null, emergency: null }],
    helpPoints: [],
    network: [],
    supply: [],
    mapbox: [
      { id: "mb5", kind: "fuel", name: "HPCL Tawang", ...p5, alongKm: 5, offKm: 0, place: null },
      { id: "mb140", kind: "fuel", name: "Bomdila HP", ...p140, alongKm: 140, offKm: 0, place: null },
    ],
    missedCells: 0,
    truncated: false,
    ...extra,
  };
}

async function seedTrip(page: Page, data: Record<string, unknown>) {
  await page.goto("/road");
  await page.evaluate(
    async ({ id, line, data }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("tripweave-offline", 3);
        req.onupgradeneeded = () => {
          for (const [name, keyPath] of [["packs", "id"], ["ride", "id"], ["tiles", "key"], ["maps", "id"]]) {
            if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const put = (store: string, value: unknown) =>
        new Promise<void>((resolve, reject) => {
          const t = db.transaction(store, "readwrite");
          t.objectStore(store).put(value);
          t.oncomplete = () => resolve();
          t.onerror = () => reject(t.error);
        });
      await put("packs", {
        version: 1, id, title: "Tawang north", savedAt: new Date().toISOString(), vehicle: "bike", distanceKm: 150, durationMin: 300,
        roads: "", stops: [{ name: "Tawang", lat: line[0].lat, lng: line[0].lng }, { name: "North", ...line[line.length - 1] }],
        sketch: line, directions: [], days: [], alerts: [], permits: [], contacts: [], emergency: [], gpx: "",
      });
      await put("ride", data);
      db.close();
      localStorage.setItem("tw-ride-trip", id);
    },
    { id: TRIP_ID, line: LINE, data },
  );
}

test.beforeEach(async ({ page }) => {
  // Live OpenStreetMap: nothing, so only the saved trip counts.
  await page.route(/\/api\/interpreter$/, (route) => route.fulfill({ json: { elements: [] }, headers: { "access-control-allow-origin": "*" } }));
  await page.route(/functions\/v1\/osm-overpass/, (route) => route.fulfill({ json: { elements: [] } }));
});

test("warns at the last pump, then counts down to the next one inside the gap", async ({ page, context }) => {
  await seedTrip(page, rideData());
  await page.goto("/road/ride");
  const tile = page.getByRole("region", { name: "Next fuel" });
  await expect(tile.getByText(/^Last fuel for 13\d km\. Fill up here\.$/)).toBeVisible();
  await expect(tile.getByText("HPCL Tawang")).toBeVisible();
  // The same pump from OSM and Mapbox counts once.
  await expect(page.getByText(/: 2 fuel stops, 0 ATMs and 0 signal reports along the route\./)).toBeVisible();

  // 40 km on: the next pump is 100 km ahead, past the usual 60 km reach.
  const km40 = atKm(40);
  await context.setGeolocation({ latitude: km40.lat, longitude: km40.lng });
  await expect(tile.getByText(/^About (99|100|101) km$/)).toBeVisible();
  await expect(tile.getByText("with no fuel. Next pump: Bomdila HP.")).toBeVisible();
});

test("says nothing about gaps when the saved trip is partial", async ({ page }) => {
  await seedTrip(page, rideData({ missedCells: 1 }));
  await page.goto("/road/ride");
  const tile = page.getByRole("region", { name: "Next fuel" });
  await expect(tile.getByText("HPCL Tawang")).toBeVisible();
  await expect(tile.getByText(/Last fuel for/)).toHaveCount(0);
});
