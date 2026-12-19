import { test, expect, signIn, RIDER, type Api } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * R1.57c End ride + safe arrival. "I've arrived safe" tells family (watch
 * page) and the group; a summary follows with one tap to text home; at the
 * destination Ride Mode asks "Arrived safe?"; past "arrive by" there's a
 * "Running late" check-in, and the watch page says "expected by".
 * The test GPS is Tawang (playwright.config.ts).
 */

const RIDE_ID = "d0000000-0000-4000-8000-000000000059";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TAWANG = { name: "Tawang", lat: 27.586, lng: 91.859 };
const TOKEN = "a".repeat(40);

interface Opts {
  /** Someone else in the ride, not arrived. */
  group?: boolean;
  owner?: boolean;
  destination?: typeof TAWANG | null;
  expectedAt?: string | null;
  /** The server doesn't have arrive_safe yet. */
  missing?: boolean;
  /** arrive_safe says the ride stays on (others still riding). */
  staysOn?: boolean;
  arrivals?: Array<{ user_id: string; place: string | null; arrived_at: string }>;
  links?: number;
}

function inRide(api: Api, o: Opts = {}) {
  let active = true;
  const arrivals = [...(o.arrivals ?? [])];
  api.rpc("my_active_live_ride", () => ({ json: active ? RIDE_ID : null }));
  api.rest("GET", "live_rides", () =>
    active
      ? [
          {
            id: RIDE_ID,
            owner_id: o.owner === false ? OTHER : RIDER.id,
            title: "Riding to Tawang",
            join_code: "K7MPQ2",
            event_id: null,
            route: [],
            stops: o.destination === null ? [] : [TAWANG],
            regroup_stops: [],
            sweep_user_id: null,
            started_at: new Date(Date.now() - 320 * 60_000).toISOString(),
            status: "active",
            route_version: 1,
            route_changed_at: null,
            previous_route: null,
            destination: o.destination === undefined ? TAWANG : o.destination,
            expected_at: o.expectedAt ?? null,
          },
        ]
      : [],
  );
  api.rest("GET", "live_ride_members", () => [
    { user_id: RIDER.id, joined_at: "2026-12-19T08:00:00Z" },
    ...(o.group ? [{ user_id: OTHER, joined_at: "2026-12-19T08:00:00Z" }] : []),
  ]);
  api.rest("GET", "live_arrivals", () => arrivals);
  api.rest("GET", "live_positions", () => []);
  api.rest("GET", "sos_requests", () => []);
  api.rest("GET", "live_checkins", () => []);
  api.rest("GET", "live_watch_links", () =>
    Array.from({ length: o.links ?? 0 }, (_, i) => ({ id: `l${i}`, token: `tok${i}`, label: i ? "Dad" : "Mum", created_at: "2026-12-01T00:00:00Z" })),
  );
  api.rest("GET", "trips", () => []);
  api.rpc("update_live_position", () => ({ json: null }));
  api.rpc("add_live_checkin", () => ({ json: "c1" }));
  api.rpc("arrive_safe", (c) => {
    if (o.missing) return { status: 404, json: { code: "PGRST202", message: "Could not find the function" } };
    const body = c.body as { p_place?: string };
    arrivals.push({ user_id: RIDER.id, place: body.p_place ?? null, arrived_at: new Date().toISOString() });
    if (!o.staysOn) active = false;
    return { json: { arrived_at: new Date().toISOString(), ended: !o.staysOn } };
  });
  api.rpc("end_live_ride", () => {
    active = false;
    return { json: null };
  });
  api.rpc("leave_live_ride", () => {
    active = false;
    return { json: null };
  });
}

async function osm(page: Page) {
  await page.route(/\/api\/interpreter$/, (route) => route.fulfill({ json: { elements: [] }, headers: { "access-control-allow-origin": "*" } }));
}

test("at the destination: Arrived safe? → one tap → the summary, with Text home", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api, { links: 1 });
  await osm(page);
  await page.goto("/road/ride");

  const nudge = page.getByTestId("arrival-nudge");
  await expect(nudge.getByText("You're at Tawang. Arrived safe?")).toBeVisible();
  await nudge.getByRole("button", { name: "I've arrived safe" }).click();

  await expect.poll(() => api.sent("POST", "/rpc/arrive_safe").length).toBe(1);
  expect(api.sent("POST", "/rpc/arrive_safe")[0].body).toMatchObject({ p_ride: RIDE_ID, p_place: "Tawang" });
  await expect(page.getByText("Arrived safe. Your family links and group can see it.")).toBeVisible();

  const summary = page.getByTestId("ride-summary");
  await expect(summary.getByRole("heading", { name: "Arrived safe at Tawang" })).toBeVisible();
  await expect(summary.getByText(/5h 20m riding/)).toBeVisible();
  const sms = await summary.getByRole("link", { name: "Text home" }).getAttribute("href");
  expect(decodeURIComponent(sms!)).toContain("Arrived safe at Tawang after 5h 20m");
  // The ride is over: Start my ride is back, under the summary.
  await expect(page.getByTestId("start-ride")).toBeVisible();
  await expect(nudge).toHaveCount(0);

  // It stays after a reload (the same evening), and Done hides it.
  await page.reload();
  await expect(page.getByTestId("ride-summary")).toBeVisible();
  await page.getByRole("button", { name: "Done, hide the ride summary" }).click();
  await expect(page.getByTestId("ride-summary")).toHaveCount(0);
});

test("Not yet hides the nudge for this ride", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api);
  await osm(page);
  await page.goto("/road/ride");
  await page.getByTestId("arrival-nudge").getByRole("button", { name: "Not yet" }).click();
  await expect(page.getByTestId("arrival-nudge")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("ride-bar")).toBeVisible();
  await expect(page.getByTestId("arrival-nudge")).toHaveCount(0);
});

test("no nudge away from the destination; the header sheet still arrives, without a place", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api, { destination: { name: "Shillong", lat: 25.5788, lng: 91.8933 } });
  await osm(page);
  await page.goto("/road/ride");
  await expect(page.getByTestId("ride-bar")).toBeVisible();
  await expect(page.getByTestId("arrival-nudge")).toHaveCount(0);

  await page.locator("header").first().getByRole("button", { name: "End ride" }).click();
  const sheet = page.getByTestId("end-ride-sheet");
  await expect(sheet.getByText(/No one at home has a link yet/)).toBeVisible();
  await sheet.getByRole("button", { name: "I've arrived safe" }).click();
  await expect.poll(() => api.sent("POST", "/rpc/arrive_safe").length).toBe(1);
  expect((api.sent("POST", "/rpc/arrive_safe")[0].body as Record<string, unknown>).p_place).toBeUndefined();
  await expect(page.getByTestId("ride-summary").getByRole("heading", { name: "Arrived safe", exact: true })).toBeVisible();
});

test("the leader arriving first stays in the ride; End ride for everyone after", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api, { group: true, staysOn: true });
  await osm(page);
  await page.goto("/road/ride");

  await page.locator("header").first().getByRole("button", { name: "End ride" }).click();
  const sheet = page.getByTestId("end-ride-sheet");
  await expect(sheet.getByText(/The ride stays on for the 1 rider still on the road/)).toBeVisible();
  await sheet.getByRole("button", { name: "I've arrived safe at Tawang" }).click();
  await expect(page.getByText("You're in. The ride stays on until the others arrive.")).toBeVisible();

  // Still in the ride, marked arrived; the nudge is gone.
  await expect(page.getByTestId("ride-bar")).toBeVisible();
  await expect(page.getByTestId("ride-summary")).toBeVisible();
  await expect(page.getByTestId("arrival-nudge")).toHaveCount(0);
  await expect(page.getByText("Arrived safe", { exact: true })).toBeVisible();

  await page.locator("header").first().getByRole("button", { name: "End", exact: true }).click();
  await expect(page.getByRole("heading", { name: "You've arrived" })).toBeVisible();
  await page.getByTestId("end-ride-sheet").getByRole("button", { name: "End ride for everyone" }).click();
  await expect.poll(() => api.sent("POST", "/rpc/end_live_ride").length).toBe(1);
  // The summary still says arrived.
  await expect(page.getByTestId("ride-summary").getByRole("heading", { name: "Arrived safe at Tawang" })).toBeVisible();
});

test("a rider leaving without arriving gets a plain summary", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api, { owner: false, group: true });
  await osm(page);
  await page.goto("/road/ride");
  await page.locator("header").first().getByRole("button", { name: "Leave" }).click();
  await page.getByTestId("end-ride-sheet").getByRole("button", { name: "Leave without arriving" }).click();
  await expect.poll(() => api.sent("POST", "/rpc/leave_live_ride").length).toBe(1);
  expect(api.sent("POST", "/rpc/arrive_safe")).toHaveLength(0);
  const summary = page.getByTestId("ride-summary");
  await expect(summary.getByRole("heading", { name: "Ride ended" })).toBeVisible();
  await expect(summary.getByRole("link", { name: "Text home" })).toHaveCount(0);
});

test("before the server has arrive_safe, arriving ends the ride and says to text home", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api, { missing: true });
  await osm(page);
  await page.goto("/road/ride");
  await page.getByTestId("arrival-nudge").getByRole("button", { name: "I've arrived safe" }).click();
  await expect.poll(() => api.sent("POST", "/rpc/end_live_ride").length).toBe(1);
  await expect(page.getByText(/Ride ended. Send home that you've arrived/)).toBeVisible();
  await expect(page.getByTestId("ride-summary").getByRole("link", { name: "Text home" })).toBeVisible();
});

test("the group sees who has arrived, and past arrive-by there's Running late", async ({ page, context, api }) => {
  await signIn(context, api);
  api.rest("GET", "profiles", () => [
    { id: RIDER.id, user_id: RIDER.id, full_name: RIDER.user_metadata.full_name, username: "testrider", avatar_url: null, created_at: RIDER.created_at },
    { id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", user_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", full_name: "Bikram Roy", username: "b", avatar_url: null, created_at: RIDER.created_at },
  ]);
  inRide(api, {
    destination: null,
    expectedAt: new Date(Date.now() - 50 * 60_000).toISOString(),
    arrivals: [{ user_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", place: "Tawang", arrived_at: new Date().toISOString() }],
  });
  await osm(page);
  await page.goto("/road/ride");
  await expect(page.getByTestId("arrived-list").getByText(/Bikram Roy\s*arrived safe at Tawang/)).toBeVisible();

  await page.getByRole("button", { name: "Running late, all good" }).click();
  await expect.poll(() => api.sent("POST", "/rpc/add_live_checkin").length).toBe(1);
  expect((api.sent("POST", "/rpc/add_live_checkin")[0].body as Record<string, unknown>).p_text).toBe("Running late, all good");
});

test("watch page: arrived safe, then expected by and running late", async ({ page, api }) => {
  let reply: unknown = { name: "Asha", label: "Mum", riding: false, arrived: { at: new Date(Date.now() - 12 * 60_000).toISOString(), place: "Shillong", title: "Riding to Shillong" } };
  api.rpc("get_live_watch", () => ({ json: reply }));
  await page.goto(`/watch/${TOKEN}`);
  const status = page.getByRole("status");
  await expect(status.getByRole("heading", { name: "Asha arrived safe at Shillong" })).toBeVisible();
  await expect(status.getByText(/12 min ago/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Call 112" })).toHaveCount(0);

  reply = {
    name: "Asha",
    label: "Mum",
    riding: true,
    ride: { title: "Riding to Shillong", route: [], started_at: new Date(Date.now() - 300 * 60_000).toISOString(), destination: "Shillong", expected_at: new Date(Date.now() - 45 * 60_000).toISOString() },
    position: { lat: 25.5, lng: 91.8, recorded_at: new Date().toISOString(), moved_at: new Date().toISOString() },
    checkins: [],
  };
  await page.reload();
  await expect(page.getByTestId("watch-expected")).toContainText(/Asha planned to be in Shillong by .+ Running late is common/);
  await expect(page.getByRole("heading", { name: /Asha was here/ })).toBeVisible();
});
