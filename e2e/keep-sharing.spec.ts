import { test, expect, signIn, RIDER, type Api } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * RR4: phones that stop ride sharing. On the website and in the app, Ride Mode
 * warns when nothing has reached the group for 5 min with signal. In the app:
 * a one-time "keep sharing when your screen is off" card with the phone
 * maker's steps, and a note when the phone killed the app mid-ride.
 */

const RIDE_ID = "d0000000-0000-4000-8000-000000000004";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function mockRide(api: Api, positionOk: () => boolean) {
  api.rpc("my_active_live_ride", () => ({ json: RIDE_ID }));
  api.rest("GET", "live_rides", () => [
    {
      id: RIDE_ID,
      owner_id: RIDER.id,
      title: "Tawang to Bum La",
      join_code: "K7MPQ2",
      event_id: null,
      route: [
        { lat: 27.586, lng: 91.859 },
        { lat: 27.786, lng: 91.859 },
      ],
      stops: [],
      regroup_stops: [],
      sweep_user_id: null,
      started_at: new Date().toISOString(),
      status: "active",
      route_version: 1,
      route_changed_at: null,
      previous_route: null,
    },
  ]);
  api.rest("GET", "live_ride_members", () => [
    { user_id: RIDER.id, joined_at: "2026-11-23T08:00:00Z" },
    { user_id: OTHER, joined_at: "2026-11-23T08:00:00Z" },
  ]);
  api.rest("GET", "live_positions", () => []);
  api.rest("GET", "sos_requests", () => []);
  api.rpc("update_live_position", () => (positionOk() ? { json: null } : { status: 500, json: { message: "server down" } }));
}

test("the website warns when the group hasn't had the rider's location for 5 min", async ({ page, context, api }) => {
  await signIn(context, api);
  let ok = false;
  mockRide(api, () => ok);
  await page.clock.install();
  await page.goto("/road/ride");
  await expect(page.getByText("Tawang to Bum La")).toBeVisible();
  await expect.poll(() => api.sent("POST", "/rpc/update_live_position").length).toBeGreaterThan(0);

  const stalled = page.getByTestId("sharing-stalled");
  await page.clock.fastForward(4 * 60_000);
  await expect(stalled).toHaveCount(0);
  await page.clock.fastForward(90_000);
  await expect(stalled).toContainText("Your group hasn't had your location for 5 min.");
  await expect(stalled).toContainText("Keep Ride Mode open on screen.");

  // It gets through again: the warning goes.
  ok = true;
  await context.setGeolocation({ latitude: 27.6, longitude: 91.859 });
  await expect(stalled).toHaveCount(0);
});

// 9:42 IST today: the note only shows for 24 h after the phone stopped the ride,
// so a fixed date broke this test a day later. (Later today still counts as fresh.)
const INTERRUPTED_AT = Date.parse(`${new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10)}T09:42:00+05:30`);

/** The app, with a stand-in RideLocation plugin (calls recorded in window.__rl). */
async function asAppWithRideLocation(page: Page) {
  await page.addInitScript((at) => {
    const w = window as unknown as Record<string, unknown>;
    const rl = { calls: [] as string[], listeners: {} as Record<string, (d: unknown) => void>, interruptedOnce: true };
    w.__rl = rl;
    w.CapacitorCustomPlatform = { name: "android", plugins: {} };
    const promise = ["start", "update", "stop", "card", "sent", "interrupted", "batteryHelp", "askBatteryExemption", "openBatterySettings", "removeListener"];
    w.Capacitor = {
      PluginHeaders: [
        {
          name: "RideLocation",
          methods: [...promise.map((name) => ({ name, rtype: "promise" })), { name: "addListener", rtype: "callback" }],
        },
      ],
      nativePromise: async (plugin: string, method: string) => {
        if (plugin !== "RideLocation") throw new Error("not in this test");
        rl.calls.push(method);
        if (method === "start") return { notifications: true };
        if (method === "batteryHelp") return { exempt: rl.calls.includes("askBatteryExemption"), manufacturer: "Xiaomi", brand: "Redmi" };
        if (method === "askBatteryExemption") return { exempt: true };
        if (method === "openBatterySettings") return { opened: "autostart" };
        if (method === "interrupted") {
          const was = rl.interruptedOnce && localStorage.getItem("e2e-interrupted-seen") !== "1";
          localStorage.setItem("e2e-interrupted-seen", "1");
          return { interrupted: was, at: was ? at : 0 };
        }
        return undefined;
      },
      nativeCallback: (plugin: string, method: string, opts: { eventName: string }, cb: (d: unknown) => void) => {
        if (plugin === "RideLocation" && method === "addListener") rl.listeners[opts.eventName] = cb;
        return String(Math.random());
      },
    };
  }, INTERRUPTED_AT);
}

const calls = (page: Page) => page.evaluate(() => (window as unknown as { __rl: { calls: string[] } }).__rl.calls);
const emitFix = (page: Page, lat: number) =>
  page.evaluate((la) => {
    const rl = (window as unknown as { __rl: { listeners: Record<string, (d: unknown) => void> } }).__rl;
    rl.listeners.fix?.({ lat: la, lng: 91.859, accuracy: 8, t: Date.now(), speed: 10, battery: 80, charging: false });
  }, lat);

test("in the app: asked once to keep sharing, the phone maker's steps, and a note when the phone killed the ride", async ({ page, context, api, isMobile }) => {
  test.skip(!isMobile, "The app runs on a phone.");
  await signIn(context, api);
  mockRide(api, () => true);
  await asAppWithRideLocation(page);
  await page.goto("/road/ride");
  await expect(page.getByText("Tawang to Bum La")).toBeVisible();

  // Last ride, the phone closed the app: said once, with the time.
  const note = page.getByTestId("sharing-interrupted");
  await expect(note.getByRole("heading", { name: "Your phone stopped your ride sharing" })).toBeVisible();
  await expect(note).toContainText("your group last got your location at 9:42");
  await expect(note.getByRole("button", { name: "Let Ridgeloom run in the background" })).toBeVisible();
  await note.getByRole("button", { name: "Close" }).click();
  await expect(note).toHaveCount(0);

  // Sharing with the screen off is on: positions that reach the group are reported to the service.
  await expect.poll(() => calls(page)).toContain("start");
  await emitFix(page, 27.59);
  await expect.poll(() => calls(page)).toContain("sent");

  // Before the first ride: ask once, then the Xiaomi steps.
  const card = page.getByTestId("keep-sharing-card");
  await expect(card.getByRole("heading", { name: "Keep sharing when your screen is off" })).toBeVisible();
  await card.getByRole("button", { name: "Keep sharing on" }).click();
  await expect.poll(() => calls(page)).toContain("askBatteryExemption");
  await expect(card).toContainText("Xiaomi, Redmi and POCO phones have their own battery saver");
  await expect(card).toContainText("Autostart: on");
  await expect(card).toContainText("lock Ridgeloom there");
  await card.getByRole("button", { name: "Open settings" }).click();
  await expect.poll(() => calls(page)).toContain("openBatterySettings");
  await card.getByRole("button", { name: "Done" }).click();
  await expect(card).toHaveCount(0);

  // Asked once: not again, and the interruption isn't repeated.
  await page.reload();
  await expect(page.getByText("Tawang to Bum La")).toBeVisible();
  await expect.poll(() => calls(page)).toContain("start");
  await expect(page.getByTestId("keep-sharing-card")).toHaveCount(0);
  await expect(page.getByTestId("sharing-interrupted")).toHaveCount(0);
});
