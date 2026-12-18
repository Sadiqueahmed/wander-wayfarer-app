import { test, expect, asApp, signIn } from "./fixtures";

/**
 * P11.8 B3b: a stay in the app (08-stay, v2.1 wording). A photo under the
 * floating bar (back, save, share), "Checked by Ridgeloom" or "Listed by host",
 * feature tiles from the real amenity fields, the host, and a price bar with
 * Call and WhatsApp host in place of the tabs. The website is unchanged.
 */

const STAY = {
  id: "dddddddd-dddd-4ddd-8ddd-0000000000b3",
  name: "Dirang River Homestay",
  listing_type: "homestay",
  stay_type: "homestay",
  status: "verified",
  state: "Arunachal Pradesh",
  village: "Dirang",
  description: "Rooms by the river, ten minutes from the hot springs.",
  host_name: "Pema Tsering",
  host_community: "Monpa",
  host_phone: "919876543210",
  host_whatsapp: "919876543210",
  pending_host_phone: null,
  pending_host_whatsapp: null,
  host_checks: [],
  host_verified_at: null,
  owner_id: null,
  submitted_by: null,
  admin_edited_at: null,
  latitude: null,
  longitude: null,
  price_min: 1800,
  price_max: 1800,
  photos: [],
  image_url: "/images/destinations/dzuleke.webp",
  has_bike_parking: true,
  has_hot_water: true,
  has_fireplace: null,
  network_reliability: "patchy",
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
const PATH = `/stays/dirang-river-homestay-${STAY.id}`;

test.describe("App stay screen", () => {
  test("photo header, Checked by Ridgeloom, features, host, and the price bar instead of tabs", async ({ page, api, context }) => {
    api.rest("GET", "stays", () => [STAY]);
    api.rpc("record_listing_view", () => null);
    await asApp(page);
    await signIn(context, api);
    await page.goto(PATH);

    const screen = page.getByTestId("app-stay");
    await expect(screen.getByRole("heading", { level: 1, name: "Dirang River Homestay" })).toBeVisible();
    await expect(page.getByTestId("stay-trust")).toHaveText("Checked by Ridgeloom");
    const features = page.getByTestId("stay-features");
    await expect(features).toContainText("Bike parking");
    await expect(features).toContainText("Hot water");
    await expect(screen).toContainText("Not reported yet: fireplace");
    await expect(screen.getByRole("heading", { name: "Your host" })).toBeVisible();
    await expect(screen).toContainText("Pema Tsering");

    const bar = page.locator("header").first();
    await expect(bar).toHaveAttribute("data-over-photo", "true");
    await expect(bar.getByRole("button", { name: "Save Dirang River Homestay" })).toBeVisible();
    await expect(bar.getByRole("button", { name: "Share" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);

    const actions = page.getByTestId("stay-actions");
    await expect(actions).toContainText("₹1,800");
    await expect(actions).toContainText("You pay the host directly");
    await expect(actions.getByRole("link", { name: "Call Pema Tsering" })).toHaveAttribute("href", "tel:+919876543210");
    await actions.getByRole("button", { name: "WhatsApp host" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("a host's own listing says Listed by host", async ({ page, api, context }) => {
    api.rest("GET", "stays", () => [{ ...STAY, owner_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee" }]);
    api.rpc("record_listing_view", () => null);
    await asApp(page);
    await signIn(context, api);
    await page.goto(PATH);
    await expect(page.getByTestId("stay-trust")).toHaveText("Listed by host");
  });

  test("the website's stay page is unchanged", async ({ page, api }) => {
    api.rest("GET", "stays", () => [STAY]);
    api.rpc("record_listing_view", () => null);
    await page.goto(PATH);
    await expect(page.getByRole("heading", { level: 1, name: "Dirang River Homestay" })).toBeVisible();
    await expect(page.getByTestId("app-stay")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Biker truth" })).toBeVisible();
  });
});
