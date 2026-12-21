import { test, expect, signIn, RIDER, type Api } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * The family watch link is easy to find (owner couldn't, 2026-12-21): the
 * ride bar at the top of Ride Mode has Family, which sends the newest link
 * again, or makes one called "Family" first when there's none.
 */

const RIDE_ID = "d0000000-0000-4000-8000-000000000061";

function inRide(api: Api, links: number) {
  api.rpc("my_active_live_ride", () => ({ json: RIDE_ID }));
  api.rest("GET", "live_rides", () => [
    {
      id: RIDE_ID,
      owner_id: RIDER.id,
      title: "A long ride from Guwahati to Tawang over Sela",
      join_code: "K7MPQ4",
      event_id: null,
      route: [],
      stops: [],
      regroup_stops: [],
      sweep_user_id: null,
      started_at: new Date(Date.now() - 30 * 60_000).toISOString(),
      status: "active",
      route_version: 1,
      route_changed_at: null,
      previous_route: null,
      destination: null,
      expected_at: null,
    },
  ]);
  api.rest("GET", "live_ride_members", () => [{ user_id: RIDER.id, joined_at: "2026-12-21T08:00:00Z" }]);
  api.rest("GET", "live_arrivals", () => []);
  api.rest("GET", "live_positions", () => []);
  api.rest("GET", "sos_requests", () => []);
  api.rest("GET", "live_checkins", () => []);
  api.rest("GET", "live_watch_links", () =>
    Array.from({ length: links }, (_, i) => ({
      id: `l${i}`,
      token: String(i + 1).repeat(40),
      label: i ? "Dad" : "Mum",
      created_at: `2026-12-0${i + 1}T00:00:00Z`,
    })),
  );
  api.rest("GET", "trips", () => []);
  api.rpc("create_watch_link", () => ({ json: "f".repeat(40) }));
  api.rpc("update_live_position", () => ({ json: null }));
}

async function setUp(page: Page) {
  await page.route(/\/api\/interpreter$/, (route) => route.fulfill({ json: { elements: [] }, headers: { "access-control-allow-origin": "*" } }));
  await page.addInitScript(() => {
    (window as unknown as { __shared: unknown[] }).__shared = [];
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: (d: unknown) => {
        (window as unknown as { __shared: unknown[] }).__shared.push(d);
        return Promise.resolve();
      },
    });
  });
}

const shared = (page: Page) => page.evaluate(() => (window as unknown as { __shared: { url?: string }[] }).__shared);

test("no link yet: Family in the ride bar makes one and shares it", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api, 0);
  await setUp(page);
  await page.goto("/road/ride");

  const bar = page.getByTestId("ride-bar");
  await bar.getByRole("button", { name: "Send your family a link to follow this ride" }).click();
  await expect.poll(() => api.sent("POST", "/rpc/create_watch_link").length).toBe(1);
  expect((api.sent("POST", "/rpc/create_watch_link")[0].body as { p_label: string }).p_label).toBe("Family");
  await expect.poll(async () => (await shared(page)).map((d) => d.url)).toEqual([expect.stringContaining(`/watch/${"f".repeat(40)}`)]);
});

test("with links: Family sends the newest again, without making another", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api, 2);
  await setUp(page);
  await page.goto("/road/ride");

  await page.getByTestId("send-to-family").click();
  await expect.poll(async () => (await shared(page)).map((d) => d.url)).toEqual([expect.stringContaining(`/watch/${"2".repeat(40)}`)]);
  expect(api.sent("POST", "/rpc/create_watch_link")).toHaveLength(0);
});

test("the ride bar fits a 360 px phone with both buttons", async ({ page, context, api }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await signIn(context, api);
  inRide(api, 1);
  await setUp(page);
  await page.goto("/road/ride");

  const bar = page.getByTestId("ride-bar");
  await expect(bar.getByTestId("send-to-family")).toBeVisible();
  await expect(bar.getByRole("button", { name: /Share the join code/ })).toBeVisible();
  const box = (await bar.boundingBox())!;
  const fam = (await bar.getByTestId("send-to-family").boundingBox())!;
  expect(fam.x + fam.width).toBeLessThanOrEqual(box.x + box.width);
  expect(fam.height).toBeGreaterThanOrEqual(48);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
