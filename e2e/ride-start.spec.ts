import { test, expect, signIn, RIDER, type Api } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * R1.57a Start my ride: one place to start, at the top of Ride Mode. A trip is
 * optional ("Just ride", with or without a destination), Solo or With my
 * group, family links, an "arrive by". The Ride tab leads with it.
 * The test GPS is Tawang (playwright.config.ts).
 */

const RIDE_ID = "d0000000-0000-4000-8000-000000000057";
const TRIP_ID = "e0000000-0000-4000-8000-000000000057";
const ROAD = Array.from({ length: 30 }, (_, i) => ({ lat: 26.6 + i * 0.03, lng: 92.8 - i * 0.03 }));

/** OpenStreetMap: nothing around (these tests are about starting a ride). */
async function quietOsm(page: Page) {
  await page.route(/\/api\/interpreter$/, (route) => route.fulfill({ json: { elements: [] }, headers: { "access-control-allow-origin": "*" } }));
}

/** A rider with one saved trip, not in a ride until begin_ride is called. */
function setup(api: Api, opts: { trips?: boolean; links?: number; beginMissing?: boolean } = {}) {
  let started = false;
  let title = "";
  api.rpc("my_active_live_ride", () => ({ json: started ? RIDE_ID : null }));
  api.rest("GET", "trips", () =>
    opts.trips === false
      ? []
      : [
          {
            id: TRIP_ID,
            title: "Tezpur to Tawang",
            start_location: "Tezpur, Assam",
            end_location: "Tawang, Arunachal Pradesh",
            updated_at: "2026-12-18T08:00:00Z",
            distance: 320,
            duration: 300,
            trip_data: { waypoints: [], routeData: { coordinates: ROAD, distance: 320, duration: 300 } },
          },
        ],
  );
  api.rest("GET", "live_watch_links", () =>
    Array.from({ length: opts.links ?? 0 }, (_, i) => ({ id: `l${i}`, token: `tok${i}`, label: i ? "Dad" : "Mum", created_at: "2026-12-01T00:00:00Z" })),
  );
  api.rpc("create_watch_link", () => ({ json: "newtoken" }));
  const begin = (body: Record<string, unknown>) => {
    started = true;
    title = String(body.p_title ?? "My ride");
    return { json: { id: RIDE_ID, join_code: "K7MPQ2" } };
  };
  api.rpc("begin_ride", (c) => (opts.beginMissing ? { status: 404, json: { code: "PGRST202", message: "Could not find the function" } } : begin(c.body as Record<string, unknown>)));
  api.rpc("start_live_ride", (c) => begin(c.body as Record<string, unknown>));
  api.rest("GET", "live_rides", () =>
    started
      ? [
          {
            id: RIDE_ID,
            owner_id: RIDER.id,
            title,
            join_code: "K7MPQ2",
            event_id: null,
            route: [],
            stops: [],
            regroup_stops: [],
            sweep_user_id: null,
            started_at: new Date().toISOString(),
            status: "active",
            route_version: 1,
            route_changed_at: null,
            previous_route: null,
            destination: null,
            expected_at: null,
          },
        ]
      : [],
  );
  api.rest("GET", "live_ride_members", () => (started ? [{ user_id: RIDER.id, joined_at: new Date().toISOString() }] : []));
  api.rest("GET", "live_positions", () => []);
  api.rest("GET", "sos_requests", () => []);
  api.rest("GET", "live_checkins", () => []);
  api.rpc("update_live_position", () => ({ json: null }));
}

const panel = (page: Page) => page.getByTestId("start-ride");

test("Start my ride comes first, and a saved trip starts with its route and a suggested arrival", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api);
  await quietOsm(page);
  await page.goto("/road/ride");

  const p = panel(page);
  await expect(p.getByRole("heading", { name: "Start my ride" })).toBeVisible();
  // Above the map and the fuel cards.
  const panelTop = (await p.boundingBox())!.y;
  const fuelTop = (await page.getByRole("button", { name: "Fuel", exact: true }).boundingBox())!.y;
  expect(panelTop).toBeLessThan(fuelTop);

  // The trip is picked, and "arrive by" is suggested from its riding time.
  await expect(p.getByRole("radio", { name: /Tezpur to Tawang/ })).toHaveAttribute("aria-checked", "true");
  await expect(p.getByLabel(/Arrive by/)).not.toHaveValue("");
  await expect(p.getByText(/From the trip's riding time/)).toBeVisible();

  await p.getByRole("button", { name: "Start ride" }).click();
  await expect.poll(() => api.sent("POST", "/rpc/begin_ride").length).toBe(1);
  const body = api.sent("POST", "/rpc/begin_ride")[0].body as Record<string, unknown>;
  expect(body.p_trip_id).toBe(TRIP_ID);
  expect(body.p_title).toBe("Tezpur to Tawang");
  expect(typeof body.p_expected_at).toBe("string");
  expect(body.p_dest).toBeUndefined();

  // The ride is on: the panel gives way to the ride.
  await expect(page.getByText("Ride started. Ride safe.")).toBeVisible();
  await expect(p).toHaveCount(0);
  await expect(page.getByTestId("ride-bar").getByText("Tezpur to Tawang")).toBeVisible();
});

test("Just ride: no trip, no destination, no arrival time", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api);
  await quietOsm(page);
  await page.goto("/road/ride");

  const p = panel(page);
  await p.getByRole("button", { name: "Just ride" }).click();
  await expect(p.getByText(/Leave it empty to just ride/)).toBeVisible();
  await expect(p.getByLabel(/Arrive by/)).toHaveValue("");
  await p.getByRole("button", { name: "Start ride" }).click();

  await expect.poll(() => api.sent("POST", "/rpc/begin_ride").length).toBe(1);
  const body = api.sent("POST", "/rpc/begin_ride")[0].body as Record<string, unknown>;
  expect(body.p_trip_id).toBeUndefined();
  expect(body.p_expected_at).toBeUndefined();
  expect(body.p_title).toBe("My ride");
  await expect(page.getByTestId("ride-bar").getByText("My ride")).toBeVisible();
});

test("With my group: the code comes up as soon as the ride starts, and the choice is remembered", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api);
  await quietOsm(page);
  await page.goto("/road/ride");

  const p = panel(page);
  await p.getByRole("button", { name: "With my group" }).click();
  await expect(p.getByRole("button", { name: "With my group" })).toHaveAttribute("aria-pressed", "true");
  await expect(p.getByText(/You get a code to send your group/)).toBeVisible();
  await p.getByRole("button", { name: "Start ride" }).click();
  await expect(page.getByText("Ride started. Your code is K7MPQ2.")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("tw-ride-who"))).toBe("group");
});

test("no saved trips: Just ride is picked, with a way to plan one", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api, { trips: false });
  await quietOsm(page);
  await page.goto("/road/ride");

  const p = panel(page);
  await expect(p.getByRole("button", { name: "Just ride" })).toHaveAttribute("aria-pressed", "true");
  await p.getByRole("button", { name: "Saved trip" }).click();
  await expect(p.getByRole("link", { name: "Plan a trip" })).toBeVisible();
});

test("Tell home: one tap makes the first family link; with links it says family can follow", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api);
  await quietOsm(page);
  await page.goto("/road/ride");

  const p = panel(page);
  await expect(p.getByText("Let family see where you are while you ride.")).toBeVisible();
  await p.getByRole("button", { name: "Send a link" }).click();
  await expect.poll(() => api.sent("POST", "/rpc/create_watch_link").length).toBe(1);
  expect((api.sent("POST", "/rpc/create_watch_link")[0].body as { p_label: string }).p_label).toBe("Family");
});

test("with family links already, the panel just says they'll follow", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api, { links: 2 });
  await quietOsm(page);
  await page.goto("/road/ride");
  await expect(panel(page).getByText("Family can follow this ride (2 links).")).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Send a link" })).toHaveCount(0);
  // The link can still be sent again from here, without making a new one.
  await expect(panel(page).getByRole("button", { name: "Send again" })).toBeVisible();
});

test("before the server update, a trip ride falls back to the old start", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api, { beginMissing: true });
  await quietOsm(page);
  await page.goto("/road/ride");

  await panel(page).getByRole("button", { name: "Start ride" }).click();
  await expect.poll(() => api.sent("POST", "/rpc/start_live_ride").length).toBe(1);
  expect((api.sent("POST", "/rpc/start_live_ride")[0].body as { p_trip_id: string }).p_trip_id).toBe(TRIP_ID);
  await expect(page.getByText("Ride started. Ride safe.")).toBeVisible();
});

test("before the server update, Just ride says it isn't ready rather than failing silently", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api, { beginMissing: true });
  await quietOsm(page);
  await page.goto("/road/ride");

  await panel(page).getByRole("button", { name: "Just ride" }).click();
  await panel(page).getByRole("button", { name: "Start ride" }).click();
  await expect(page.getByText(/isn't switched on yet/)).toBeVisible();
  expect(api.sent("POST", "/rpc/start_live_ride")).toHaveLength(0);
});

test("join someone's ride with a code from the panel", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api);
  api.rpc("join_live_ride", () => ({ json: RIDE_ID }));
  await quietOsm(page);
  await page.goto("/road/ride");

  const p = panel(page);
  await p.getByRole("button", { name: /Join a ride/ }).click();
  await p.getByLabel("Join with a code").fill("k7mpq2");
  await p.getByRole("button", { name: "Join", exact: true }).click();
  await expect.poll(() => api.sent("POST", "/rpc/join_live_ride").length).toBe(1);
  expect((api.sent("POST", "/rpc/join_live_ride")[0].body as { p_code: string }).p_code).toBe("K7MPQ2");
});

test("the Ride tab leads with Start my ride", async ({ page, context, api }) => {
  await signIn(context, api);
  setup(api);
  await page.goto("/road");
  const hero = page.getByTestId("start-ride-hero");
  await expect(hero).toContainText("Start my ride");
  await expect(hero).toHaveAttribute("href", "/road/ride");
});

test("signed out, Ride Mode asks to sign in to start a ride and still shows what's ahead", async ({ page }) => {
  await quietOsm(page);
  await page.goto("/road/ride");
  await expect(page.getByRole("link", { name: "Sign in to ride" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fuel", exact: true })).toBeVisible();
});
