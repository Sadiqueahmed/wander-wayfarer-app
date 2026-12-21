import { test, expect, asApp, signIn } from "./fixtures";

/**
 * Stays S1: /stays with no filters reads as the Tawang road. Stops in riding
 * order with km and height, rider-checked hosts before the district list, each
 * host on two lines with WhatsApp and Call; the rest of the Northeast below.
 */

const base = {
  listing_type: "homestay",
  stay_type: "homestay",
  status: "verified",
  state: "Arunachal Pradesh",
  description: null,
  host_name: null,
  host_community: null,
  pending_host_phone: null,
  pending_host_whatsapp: null,
  host_checks: [],
  host_verified_at: null,
  owner_id: null,
  submitted_by: null,
  admin_edited_at: null,
  latitude: null,
  longitude: null,
  price_min: null,
  price_max: null,
  photos: [],
  image_url: null,
  has_bike_parking: null,
  has_hot_water: null,
  has_fireplace: null,
  network_reliability: "unknown",
  rating: null,
  review_count: 0,
  season_note: null,
  address: null,
  drive_mode: null,
  hours: null,
  vehicles: null,
  website: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};
let n = 0;
const stay = (name: string, village: string, extra: Record<string, unknown> = {}) => ({
  ...base,
  id: `dddddddd-dddd-4ddd-8ddd-${String(++n).padStart(12, "0")}`,
  name,
  village,
  host_phone: "919876543210",
  host_whatsapp: "919876543210",
  ...extra,
});

const STAYS = [
  stay("Lama's Homestay", "Shergaon", { has_bike_parking: true, has_hot_water: true, network_reliability: "good" }),
  stay("Zewa Cottage - Riverside homestay, camp", "Sangti", { has_bike_parking: true }),
  stay("Tenzin Paying Guest House", "Damgyen"),
  stay("Ziro Pine Homestay", "Ziro"),
];

for (const app of [false, true]) {
  test(`${app ? "app" : "website"}: the road, stop by stop, then off the road`, async ({ page, context, api }) => {
    api.rest("GET", "stays", () => STAYS);
    // The app is sign-in-first.
    if (app) {
      await asApp(page);
      await signIn(context, api);
    }
    await page.goto("/stays");

    const stops = page.getByTestId("road-stop");
    await expect(stops).toHaveCount(3);
    await expect(stops.nth(0)).toContainText("km 268");
    await expect(stops.nth(0)).toContainText("Shergaon");
    await expect(stops.nth(0)).toContainText("1,900 m");
    await expect(stops.nth(0)).toContainText("Rider-checked");
    const lama = stops.nth(0).getByTestId("host-row");
    await expect(lama).toContainText("Lama's Homestay");
    await expect(lama).toContainText("Bike parking");
    await expect(lama).toContainText("Hot water");
    await expect(lama.getByRole("link", { name: "Call Lama's Homestay" })).toHaveAttribute("href", "tel:+919876543210");
    await expect(lama.getByRole("button", { name: "WhatsApp Lama's Homestay" })).toBeVisible();

    // The tagline goes; the name opens the stay.
    await expect(stops.nth(1).getByRole("link", { name: /^Zewa Cottage/ })).toHaveAttribute("href", /\/stays\/zewa-cottage/);
    await expect(stops.nth(1)).not.toContainText("Riverside homestay");

    // Nobody's checked Tawang yet: the district list, with the village.
    await expect(stops.nth(2)).toContainText("District list");
    await expect(stops.nth(2)).not.toContainText("Rider-checked");
    await expect(stops.nth(2)).toContainText("Damgyen");

    await expect(page.getByRole("heading", { name: "Off the Tawang road" })).toBeVisible();
    await expect(page.getByText("Ziro Pine Homestay").first()).toBeVisible();
  });
}

test("desktop: the road panel lists the stops; a filter brings back the plain list", async ({ page, api }, info) => {
  test.skip(info.project.name !== "desktop", "desktop layout");
  api.rest("GET", "stays", () => STAYS);
  await page.goto("/stays");
  const panel = page.getByTestId("road-panel");
  await expect(panel).toContainText("Guwahati → Zemithang");
  await expect(panel).toContainText("Shergaon");
  await expect(panel).toContainText("Rider-checked");

  await page.goto("/stays?state=Arunachal+Pradesh");
  await expect(page.getByTestId("road-stop")).toHaveCount(0);
  await expect(page.getByTestId("road-panel")).toHaveCount(0);
});

/* S2: height, cold and no signal. */

const LOWS = [1, 5, -5, -1];
async function forecast(page: import("@playwright/test").Page) {
  await page.route(/api\.open-meteo\.com\/v1\/forecast/, (route) =>
    route.fulfill({
      json: LOWS.map((t) => ({ daily: { time: ["2026-12-21"], temperature_2m_min: [t + 0.2] } })),
      headers: { "access-control-allow-origin": "*" },
    }),
  );
}

test("tonight's low on each stop: the rail, the banners and, scrolled, the strip", async ({ page, api }, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  api.rest("GET", "stays", () => STAYS);
  await forecast(page);
  await page.goto("/stays");

  const rail = page.getByTestId("road-rail");
  await expect(rail).toContainText("Tawang road · 3 stays");
  await expect(rail.getByRole("img", { name: /highest Sela at 4,170 m/ })).toBeVisible();
  await expect(rail.getByRole("button", { name: "Tawang: 1 stays, tonight -5°C" })).toBeVisible();
  await expect(page.getByTestId("road-stop").nth(0)).toContainText("Tonight 1°C");

  await expect(page.getByTestId("road-strip")).toHaveCount(0);
  await page.getByTestId("road-stop").nth(2).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 200);
  await expect(page.getByTestId("road-strip")).toBeVisible();
  await expect(page.getByTestId("road-strip")).toContainText("-5°");
});

test("no forecast, no lows: nothing made up", async ({ page, api }, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  api.rest("GET", "stays", () => STAYS);
  await page.route(/api\.open-meteo\.com/, (route) => route.fulfill({ status: 503, body: "" }));
  await page.goto("/stays");
  await expect(page.getByTestId("road-rail")).toContainText("1,900 m");
  await expect(page.getByTestId("road-stop").nth(0)).not.toContainText("Tonight");
});

test("desktop: the profile and each stop's low in the road panel", async ({ page, api }, info) => {
  test.skip(info.project.name !== "desktop", "desktop layout");
  api.rest("GET", "stays", () => STAYS);
  await forecast(page);
  await page.goto("/stays");
  const panel = page.getByTestId("road-panel");
  await expect(panel.getByRole("img", { name: /Sela/ })).toBeVisible();
  await expect(panel).toContainText("-5°");
});

test("no data: the saved list, a no-signal bar, Call still there", async ({ page, api }) => {
  await page.addInitScript((stays) => {
    localStorage.setItem("ridgeloom-stays-saved", JSON.stringify({ stays, savedAt: Date.now() - 2 * 3_600_000 }));
  }, STAYS);
  api.rest("GET", "stays", () => ({ status: 503, json: { message: "upstream down" } }));
  await page.goto("/stays");
  const bar = page.getByTestId("no-signal-bar");
  await expect(bar).toContainText("No signal · list saved 2 h ago");
  await expect(bar).toContainText("Calls still work");
  const lama = page.getByTestId("host-row").filter({ hasText: "Lama's Homestay" });
  await expect(lama.getByRole("link", { name: "Call Lama's Homestay" })).toHaveAttribute("href", "tel:+919876543210");
});

test("going offline mutes WhatsApp and says so", async ({ page, context, api }) => {
  api.rest("GET", "stays", () => STAYS);
  await page.goto("/stays");
  await expect(page.getByTestId("road-stop").first()).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByTestId("no-signal-bar")).toContainText("No signal");
  await expect(page.getByRole("button", { name: "WhatsApp Lama's Homestay (sends when you're back online)" })).toBeVisible();
  await context.setOffline(false);
});
