import { test, expect, signIn, RIDER, type Api } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

/**
 * R2.0: Ride Together, the route follows the leader. The leader rides off the
 * group's line; a minute later their app plans a new route and, unless they
 * keep the old one, shares it. Followers see the change and can hand off to
 * Google Maps. The GPS is Playwright's geolocation; time is the page clock.
 */

const RIDE_ID = "d0000000-0000-4000-8000-000000000001";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
// Due north from Tawang (the test GPS starts on it): ~1.1 km per 0.01°.
const LINE = Array.from({ length: 21 }, (_, i) => ({ lat: 27.586 + i * 0.01, lng: 91.859 }));
const OLD_LINE = [
  { lat: 27.5, lng: 91.9 },
  { lat: 27.786, lng: 91.859 },
];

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
      stops: [],
      regroup_stops: [],
      sweep_user_id: null,
      started_at: new Date().toISOString(),
      status: "active",
      route_version: 1,
      route_changed_at: null,
      previous_route: null,
      ...ride,
    },
  ]);
  api.rest("GET", "live_ride_members", () => [
    { user_id: RIDER.id, joined_at: "2026-11-23T08:00:00Z" },
    { user_id: OTHER, joined_at: "2026-11-23T08:00:00Z" },
  ]);
  api.rest("GET", "live_positions", () => []);
  api.rest("GET", "sos_requests", () => []);
  api.rpc("update_live_position", () => ({ json: null }));
}

/** Ride on the line, then ~1.5 km east of it for over a minute. */
async function rideOffTheLine(page: Page, context: BrowserContext, api: Api) {
  await page.clock.install();
  await page.goto("/road/ride");
  await expect(page.getByText("Tawang to Bum La")).toBeVisible();
  await expect(page.getByText(/^Following you/)).toBeVisible();
  await context.setGeolocation({ latitude: 27.6, longitude: 91.874 });
  // Wait until the app has the off-line fix (it sends it: >200 m moved), so the
  // minute starts before the clock jumps. Without this, a slow CI runner gets
  // the fix after the jump and the minute never passes.
  await expect
    .poll(() => api.sent("POST", "/rpc/update_live_position").some((r) => (r.body as { p_lng?: number }).p_lng === 91.874))
    .toBe(true);
  await page.clock.fastForward(61_000);
  await context.setGeolocation({ latitude: 27.6005, longitude: 91.874 });
}

test.describe("Ride together: the route follows the leader (R2.0)", () => {
  test("the leader goes off the line and shares a new route with the group", async ({ page, context, api }) => {
    await signIn(context, api);
    mockRide(api, {});
    api.rpc("update_live_ride_route", () => ({ json: 2 }));
    api.fn("send-ride-alert", () => ({ sent: 1 }));

    await rideOffTheLine(page, context, api);
    const pending = page.getByRole("status").filter({ hasText: "You're off the group's route" });
    await expect(pending).toBeVisible();
    await expect(pending).toContainText("goes to the group in");
    await pending.getByRole("button", { name: "Share now" }).click();

    await expect.poll(() => api.sent("POST", "/rpc/update_live_ride_route").length).toBe(1);
    const body = api.sent("POST", "/rpc/update_live_ride_route")[0].body as { p_ride: string; p_version: number; p_route: unknown[] };
    expect(body.p_ride).toBe(RIDE_ID);
    expect(body.p_version).toBe(1);
    // The planned route (the Mapbox mock), from where the leader is.
    expect(body.p_route.length).toBeGreaterThanOrEqual(2);
    await expect.poll(() => api.sent("POST", "/functions/v1/send-ride-alert").length).toBe(1);
    expect(api.sent("POST", "/functions/v1/send-ride-alert")[0].body).toEqual({ ride_id: RIDE_ID, kind: "route_changed", subject: "2" });
    await expect(pending).toBeHidden();
  });

  test("the leader keeps the old route: nothing goes to the group", async ({ page, context, api }) => {
    await signIn(context, api);
    mockRide(api, {});
    api.rpc("update_live_ride_route", () => ({ json: 2 }));

    await rideOffTheLine(page, context, api);
    const pending = page.getByRole("status").filter({ hasText: "You're off the group's route" });
    await pending.getByRole("button", { name: "Keep the old route" }).click();
    await expect(pending).toBeHidden();
    // Well past the 30 s hold, still off the line: no new route.
    await page.clock.fastForward(90_000);
    await context.setGeolocation({ latitude: 27.601, longitude: 91.874 });
    await page.clock.fastForward(5_000);
    expect(api.sent("POST", "/rpc/update_live_ride_route")).toHaveLength(0);
    await expect(pending).toBeHidden();
  });

  test("a follower sees that the lead changed the route, and can navigate in Google Maps", async ({ page, context, api }) => {
    await signIn(context, api);
    mockRide(api, { owner_id: OTHER, route_version: 2, route_changed_at: "2026-11-23T08:35:00Z", previous_route: OLD_LINE });

    await page.goto("/road/ride");
    const banner = page.getByRole("status").filter({ hasText: "The lead changed the route at" });
    await expect(banner).toBeVisible();
    await expect(banner.getByText("The old route is greyed out on the map.")).toBeVisible();
    const nav = banner.getByRole("link", { name: "Navigate in Google Maps" });
    await expect(nav).toHaveAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=27.78600,91.85900&travelmode=driving");
    // Followers never plan or share a route.
    await expect(page.getByRole("button", { name: "Share now" })).toHaveCount(0);

    await banner.getByRole("button", { name: "Hide this message" }).click();
    await expect(banner).toBeHidden();
  });
});

test.describe("Ride together: start the route from here (R1.24)", () => {
  // ~5 km east of the line's start: the leader starts the ride from somewhere else.
  const AWAY = { latitude: 27.586, longitude: 91.91 };

  test("the leader starts away from the route and shares a line from where they are", async ({ page, context, api }) => {
    await signIn(context, api);
    await context.setGeolocation(AWAY);
    mockRide(api, {});
    api.rpc("update_live_ride_route", () => ({ json: 2 }));
    api.fn("send-ride-alert", () => ({ sent: 1 }));

    await page.goto("/road/ride");
    await expect(page.getByText("Tawang to Bum La")).toBeVisible();
    const offer = page.getByRole("status").filter({ hasText: "from the route. Start it from where you are?" });
    await expect(offer).toBeVisible();
    await offer.getByRole("button", { name: "Start from here" }).click();

    await expect.poll(() => api.sent("POST", "/rpc/update_live_ride_route").length).toBe(1);
    const body = api.sent("POST", "/rpc/update_live_ride_route")[0].body as {
      p_version: number;
      p_route: { lat: number; lng: number }[];
    };
    expect(body.p_version).toBe(1);
    // The road from the leader (the Mapbox mock), then the rest of the line to Bum La.
    expect(body.p_route.at(-1)).toEqual({ lat: 27.786, lng: 91.859 });
    expect(body.p_route.length).toBeGreaterThan(LINE.length - 1);
    await expect(offer).toBeHidden();
  });

  test("the leader keeps the planned route: nothing goes to the group", async ({ page, context, api }) => {
    await signIn(context, api);
    await context.setGeolocation(AWAY);
    mockRide(api, {});
    api.rpc("update_live_ride_route", () => ({ json: 2 }));

    await page.goto("/road/ride");
    const offer = page.getByRole("status").filter({ hasText: "from the route. Start it from where you are?" });
    await offer.getByRole("button", { name: "Keep the route" }).click();
    await expect(offer).toBeHidden();
    expect(api.sent("POST", "/rpc/update_live_ride_route")).toHaveLength(0);
  });

  test("a leader who starts on the line isn't asked", async ({ page, context, api }) => {
    await signIn(context, api);
    await context.setGeolocation({ latitude: 27.596, longitude: 91.859 });
    mockRide(api, {});

    await page.goto("/road/ride");
    await expect(page.getByText(/^Following you/)).toBeVisible();
    await expect(page.getByText("Start it from where you are?")).toBeHidden();
  });
});

