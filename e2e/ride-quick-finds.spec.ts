import { test, expect, signIn, RIDER, type Api } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * R2.4: Fuel and Dhaba inside Ride Mode. They list the pumps and places to eat
 * ahead (OpenStreetMap, mocked here), the leader can add one to the group's
 * route, and a rider can suggest one to the leader. Google Maps stays as the
 * fallback. The test GPS is Tawang (playwright.config.ts).
 */

const RIDE_ID = "d0000000-0000-4000-8000-000000000002";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
// Due north from Tawang: ~1.1 km per 0.01°.
const LINE = Array.from({ length: 21 }, (_, i) => ({ lat: 27.586 + i * 0.01, lng: 91.859 }));
const STOPS = [
  { name: "Tawang", lat: 27.586, lng: 91.859 },
  { name: "Bum La", lat: 27.786, lng: 91.859 },
];

/** OpenStreetMap: one pump and one dhaba ahead on the line, one restaurant behind. */
async function mockOverpass(page: Page) {
  await page.route(/\/api\/interpreter$/, (route) => {
    const q = new URLSearchParams(route.request().postData() ?? "").get("data") ?? "";
    const elements = q.includes("restaurant")
      ? [
          { type: "node", id: 11, lat: 27.646, lon: 91.8592, tags: { amenity: "restaurant", name: "Jang Dhaba" } },
          { type: "node", id: 12, lat: 27.5, lon: 91.859, tags: { amenity: "restaurant", name: "Behind Café" } },
        ]
      : [{ type: "node", id: 21, lat: 27.666, lon: 91.8591, tags: { amenity: "fuel", name: "IOCL Jang" } }];
    return route.fulfill({ json: { elements }, headers: { "access-control-allow-origin": "*" } });
  });
}

/** Mapbox: a road line (12 points) through whatever was asked. */
async function mockRoad(page: Page) {
  await page.route(/api\.mapbox\.com\/directions\//, (route) => {
    const coords = Array.from({ length: 12 }, (_, i) => [91.859, 27.586 + i * 0.02]);
    return route.fulfill({
      json: { code: "Ok", routes: [{ distance: 25000, duration: 3600, geometry: { type: "LineString", coordinates: coords }, legs: [] }] },
      headers: { "access-control-allow-origin": "*" },
    });
  });
}

function mockRide(api: Api, ride: Record<string, unknown>) {
  api.rpc("my_active_live_ride", () => ({ json: RIDE_ID }));
  api.rest("GET", "live_rides", () => [
    {
      id: RIDE_ID,
      owner_id: RIDER.id,
      title: "Tawang to Bum La",
      join_code: "K7MPQ2",
      event_id: null,
      route: LINE,
      stops: STOPS,
      regroup_stops: [1],
      sweep_user_id: null,
      started_at: new Date().toISOString(),
      status: "active",
      route_version: 3,
      route_changed_at: null,
      previous_route: null,
      ...ride,
    },
  ]);
  api.rest("GET", "live_ride_members", () => [
    { user_id: RIDER.id, joined_at: "2026-11-24T08:00:00Z" },
    { user_id: OTHER, joined_at: "2026-11-24T08:00:00Z" },
  ]);
  api.rest("GET", "live_positions", () => []);
  api.rest("GET", "sos_requests", () => []);
  api.rpc("update_live_position", () => ({ json: null }));
}

test("Dhaba lists places to eat ahead inside the app, with Google Maps as the fallback", async ({ page }) => {
  await mockOverpass(page);
  await page.goto("/road/ride");
  await expect(page.getByText(/^Following you/)).toBeVisible();

  await page.getByRole("button", { name: "Dhaba" }).click();
  const list = page.getByRole("region", { name: "Dhabas and food ahead" });
  await expect(list.getByText("Jang Dhaba")).toBeVisible();
  await expect(list.getByText("Dhaba", { exact: true })).toBeVisible();
  await expect(list.getByRole("link", { name: "More in Google Maps" })).toHaveAttribute(
    "href",
    "https://www.google.com/maps/search/dhaba/@27.58600,91.85900,14z",
  );
  // Not in a ride: nothing to add to.
  await expect(list.getByRole("button", { name: "Add to route" })).toHaveCount(0);

  await list.getByRole("button", { name: "Close" }).click();
  await expect(list).toBeHidden();
});

test("the leader adds a pump to the route; the group is told", async ({ page, context, api }) => {
  await signIn(context, api);
  mockRide(api, {});
  await mockOverpass(page);
  await mockRoad(page);
  api.rpc("add_live_ride_stop", () => ({ json: 4 }));
  api.fn("send-ride-alert", () => ({ sent: 1 }));

  await page.goto("/road/ride");
  await expect(page.getByText("Tawang to Bum La")).toBeVisible();
  await expect(page.getByText(/^Following you/)).toBeVisible();

  await page.getByRole("button", { name: "Fuel", exact: true }).click();
  const list = page.getByRole("region", { name: "Fuel ahead" });
  const pump = list.getByRole("listitem").filter({ hasText: "IOCL Jang" });
  await expect(pump).toBeVisible();
  await pump.getByRole("button", { name: "Add to route" }).click();

  await expect.poll(() => api.sent("POST", "/rpc/add_live_ride_stop").length).toBe(1);
  const body = api.sent("POST", "/rpc/add_live_ride_stop")[0].body as {
    p_ride: string;
    p_version: number;
    p_stops: Array<{ name: string }>;
    p_regroup: number[];
    p_route: unknown[];
  };
  expect(body.p_ride).toBe(RIDE_ID);
  expect(body.p_version).toBe(3);
  // Between the start and the destination; the regroup point (Bum La) moves along.
  expect(body.p_stops.map((s) => s.name)).toEqual(["Tawang", "IOCL Jang", "Bum La"]);
  expect(body.p_regroup).toEqual([2]);
  expect(body.p_route.length).toBe(12);

  await expect.poll(() => api.sent("POST", "/functions/v1/send-ride-alert").length).toBe(1);
  expect(api.sent("POST", "/functions/v1/send-ride-alert")[0].body).toEqual({ ride_id: RIDE_ID, kind: "stop_added", subject: "4", stop: 1 });
  await expect(page.getByText("IOCL Jang is on the route. The group has been told.")).toBeVisible();
});

test("a rider who isn't leading suggests a dhaba to the lead", async ({ page, context, api }) => {
  await signIn(context, api);
  mockRide(api, { owner_id: OTHER });
  await mockOverpass(page);
  api.fn("send-ride-alert", () => ({ sent: 1 }));

  await page.goto("/road/ride");
  await expect(page.getByText("Tawang to Bum La")).toBeVisible();
  await page.getByRole("button", { name: "Dhaba" }).click();
  const place = page.getByRole("region", { name: "Dhabas and food ahead" }).getByRole("listitem").filter({ hasText: "Jang Dhaba" });
  await expect(place.getByRole("button", { name: "Add to route" })).toHaveCount(0);
  await place.getByRole("button", { name: "Suggest to lead" }).click();

  await expect.poll(() => api.sent("POST", "/functions/v1/send-ride-alert").length).toBe(1);
  expect(api.sent("POST", "/functions/v1/send-ride-alert")[0].body).toEqual({
    ride_id: RIDE_ID,
    kind: "stop_suggested",
    subject: "27.64600,91.85920",
  });
  await expect(page.getByText("Sent to your lead.")).toBeVisible();
});

test("Fuel shows the 3 nearest as numbered rows, the rest one tap away, and a row tap selects it (R1.46)", async ({ page }) => {
  // Five pumps ahead on the road north from Tawang, ~2 km apart.
  await page.route(/\/api\/interpreter$/, (route) =>
    route.fulfill({
      json: {
        elements: [1, 2, 3, 4, 5].map((n) => ({ type: "node", id: 100 + n, lat: 27.586 + n * 0.02, lon: 91.8591, tags: { amenity: "fuel", name: `Pump ${n}` } })),
      },
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await page.goto("/road/ride");
  await expect(page.getByText(/^Following you/)).toBeVisible();

  await page.getByRole("button", { name: "Fuel", exact: true }).click();
  const panel = page.getByRole("region", { name: "Fuel ahead" });
  const rows = panel.getByRole("listitem");
  await expect(rows).toHaveCount(3);
  await expect(panel.getByRole("button", { name: "1. Pump 1", exact: false })).toBeVisible();
  await expect(panel.getByRole("button", { name: "3. Pump 3", exact: false })).toBeVisible();

  await panel.getByRole("button", { name: "Show 2 more" }).click();
  await expect(rows).toHaveCount(5);
  await expect(panel.getByRole("button", { name: "Show 2 more" })).toHaveCount(0);

  const second = panel.getByRole("button", { name: /^2\. Pump 2/ });
  await second.click();
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await second.click();
  await expect(second).toHaveAttribute("aria-pressed", "false");
});

test("one map on the page in a group ride, and joining a ride goes back up to it (R1.47)", async ({ page, context, api }) => {
  await signIn(context, api);
  mockRide(api, {});
  let joined = false;
  api.rpc("my_active_live_ride", () => ({ json: joined ? RIDE_ID : null }));
  api.rpc("join_live_ride", () => {
    joined = true;
    return { json: RIDE_ID };
  });
  await mockOverpass(page);

  await page.goto("/road/ride");
  await expect(page.getByText(/^Following you/)).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // Join from Start my ride (R1.57a): "Have a code?" opens the box.
  await page.getByRole("button", { name: /Join a ride/ }).click();
  const code = page.getByLabel("Join with a code");
  await code.fill("K7MPQ2");
  await page.evaluate(() => window.scrollTo(0, 400));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.getByRole("button", { name: /^Join/ }).click();
  await expect(page.getByText("Tawang to Bum La")).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  // Fuel on: still one map (the group's card has none of its own).
  await page.getByRole("button", { name: "Fuel", exact: true }).click();
  await expect(page.getByRole("region", { name: "Fuel ahead" }).getByText("IOCL Jang")).toBeVisible();
  await expect(page.getByRole("region", { name: "Map of your group on the route" })).toHaveCount(0);
  expect(await page.getByRole("region", { name: "Ride map" }).count()).toBeLessThanOrEqual(1);
});
