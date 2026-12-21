import { test, expect, signIn, RIDER, type Api } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * RR5a Battery for each rider in a group. The phone sends its battery with
 * each position; the group card shows it next to each rider (red when low,
 * "was" once they've gone quiet), the group gets a low-battery alert, and
 * the family watch page names a flat phone as the likely reason for silence.
 * A server without the migration still gets positions (sent without battery).
 */

const RIDE_ID = "d0000000-0000-4000-8000-000000000060";
const BIKRAM = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const CHEN = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const TOKEN = "b".repeat(40);
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

/** The browser says 42%, not charging. */
async function battery(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "getBattery", {
      configurable: true,
      value: () => Promise.resolve({ level: 0.42, charging: false, addEventListener() {}, removeEventListener() {} }),
    });
  });
}

function inRide(api: Api, opts: { oldServer?: boolean } = {}) {
  api.rest("GET", "profiles", () => [
    { id: RIDER.id, user_id: RIDER.id, full_name: RIDER.user_metadata.full_name, username: "testrider", avatar_url: null, created_at: RIDER.created_at },
    { id: BIKRAM, user_id: BIKRAM, full_name: "Bikram Roy", username: "b", avatar_url: null, created_at: RIDER.created_at },
    { id: CHEN, user_id: CHEN, full_name: "Chen Lepcha", username: "c", avatar_url: null, created_at: RIDER.created_at },
  ]);
  api.rpc("my_active_live_ride", () => ({ json: RIDE_ID }));
  api.rest("GET", "live_rides", () => [
    {
      id: RIDE_ID,
      owner_id: RIDER.id,
      title: "Riding to Tawang",
      join_code: "K7MPQ3",
      event_id: null,
      route: [],
      stops: [],
      regroup_stops: [],
      sweep_user_id: null,
      started_at: ago(60),
      status: "active",
      route_version: 1,
      route_changed_at: null,
      previous_route: null,
      destination: null,
      expected_at: null,
    },
  ]);
  api.rest("GET", "live_ride_members", () =>
    [RIDER.id, BIKRAM, CHEN].map((user_id) => ({ user_id, joined_at: "2026-12-21T08:00:00Z" })),
  );
  api.rest("GET", "live_arrivals", () => []);
  api.rest("GET", "live_positions", (c) => {
    if (opts.oldServer && c.url.search.includes("battery_pct")) return { status: 400, json: { code: "42703", message: "column live_positions.battery_pct does not exist" } };
    const row = (user_id: string, ageMin: number, extra: Record<string, unknown>) => ({
      user_id,
      lat: 27.586,
      lng: 91.859,
      accuracy_m: 10,
      recorded_at: ago(ageMin),
      moved_at: ago(ageMin),
      ...(opts.oldServer ? {} : extra),
    });
    return [row(BIKRAM, 0, { battery_pct: 11, charging: false }), row(CHEN, 25, { battery_pct: 4, charging: false })];
  });
  api.rest("GET", "sos_requests", () => []);
  api.rest("GET", "live_checkins", () => []);
  api.rest("GET", "live_watch_links", () => []);
  api.rest("GET", "trips", () => []);
  api.rpc("update_live_position", (c) =>
    opts.oldServer && "p_battery" in (c.body as object)
      ? { status: 404, json: { code: "PGRST202", message: "Could not find the function public.update_live_position(p_battery, ...)" } }
      : { json: null },
  );
}

async function osm(page: Page) {
  await page.route(/\/api\/interpreter$/, (route) => route.fulfill({ json: { elements: [] }, headers: { "access-control-allow-origin": "*" } }));
}

test("the group card shows each rider's battery, and a low one is an alert", async ({ page, context, api }) => {
  await signIn(context, api);
  await battery(page);
  inRide(api);
  await osm(page);
  await page.goto("/road/ride");

  // My phone's battery goes out with my position.
  await expect
    .poll(() => api.sent("POST", "/rpc/update_live_position").map((r) => r.body as Record<string, unknown>).find((b) => "p_battery" in b))
    .toMatchObject({ p_ride: RIDE_ID, p_battery: 42, p_charging: false });

  const bikram = page.getByRole("listitem").filter({ has: page.getByText("Bikram Roy", { exact: true }) });
  await expect(bikram.getByTestId("rider-battery")).toHaveText(" · battery 11%");
  await expect(bikram.getByTestId("rider-battery")).toHaveClass(/text-danger/);
  const chen = page.getByRole("listitem").filter({ has: page.getByText("Chen Lepcha", { exact: true }) });
  await expect(chen).toContainText(/Last seen 25 min ago · battery was 4%/);

  await expect(page.getByText("Bikram Roy's battery is at 11%")).toBeVisible();
  await expect(page.getByText("Chen Lepcha: no signal for 25 min, battery was 4%")).toBeVisible();
});

test("before the migration: positions still go out, without battery", async ({ page, context, api }) => {
  await signIn(context, api);
  await battery(page);
  inRide(api, { oldServer: true });
  await osm(page);
  await page.goto("/road/ride");

  await expect(page.getByRole("listitem").filter({ has: page.getByText("Bikram Roy", { exact: true }) })).toBeVisible();
  await expect(page.getByTestId("rider-battery")).toHaveCount(0);
  await expect
    .poll(() => api.sent("POST", "/rpc/update_live_position").some((r) => !("p_battery" in (r.body as object))))
    .toBe(true);
});

test("watch page: the battery, and a flat phone explains a silence", async ({ page, api }) => {
  let reply: unknown = {
    name: "Asha",
    label: "Mum",
    riding: true,
    ride: { title: "Riding to Tawang", route: [], started_at: ago(200) },
    position: { lat: 27.5, lng: 91.8, recorded_at: ago(1), moved_at: ago(1), battery: 64, charging: true },
    checkins: [],
  };
  api.rpc("get_live_watch", () => ({ json: reply }));
  await page.goto(`/watch/${TOKEN}`);
  await expect(page.getByTestId("watch-battery")).toHaveText("Phone battery 64%, charging.");

  reply = { ...(reply as object), position: { lat: 27.5, lng: 91.8, recorded_at: ago(50), moved_at: ago(50), battery: 6, charging: false } };
  await page.reload();
  await expect(page.getByTestId("watch-battery")).toHaveText("Their phone was at 6% at the last update, so it may simply have run out of battery.");
});
