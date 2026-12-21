import { test, expect, asApp, signIn } from "./fixtures";

/**
 * P11.8 B4b: stays in the app's lists (07-stays): a big photo with the v2.1
 * trust tag and Save, the name with the price on the right, and the amenities
 * the stay really has. The website keeps its listing cards.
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
const HOSTED = { ...STAY, id: "dddddddd-dddd-4ddd-8ddd-0000000000b4", name: "Ziro Pine Homestay", village: "Ziro", owner_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", price_min: null, price_max: null, has_hot_water: false };

test.describe("App stays list", () => {
  test.beforeEach(async ({ api }) => {
    api.rest("GET", "stays", () => [STAY, HOSTED]);
  });

  test("cards: trust tag, Save, name, price, and the amenities it has", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    // A filtered list shows cards; with no filters the road layout shows host rows (stays-road.spec.ts).
    await page.goto("/stays?state=Arunachal+Pradesh");
    const dirang = page.getByTestId("app-stay-card").filter({ hasText: "Dirang River Homestay" }).first();
    await expect(dirang).toContainText("Checked");
    await expect(dirang).not.toContainText("Checked by Ridgeloom");
    await expect(dirang).toContainText("₹1,800");
    await expect(dirang).toContainText("a night");
    await expect(dirang).toContainText("Bike parking · Hot water");
    await expect(dirang.getByRole("button", { name: "Save Dirang River Homestay" })).toBeVisible();
    await expect(dirang.getByRole("link", { name: "Dirang River Homestay" })).toHaveAttribute("href", /\/stays\/dirang-river-homestay-/);

    const ziro = page.getByTestId("app-stay-card").filter({ hasText: "Ziro Pine Homestay" }).first();
    await expect(ziro).toContainText("Listed by host");
    await expect(ziro).toContainText("Ask for prices");
    await expect(ziro).not.toContainText("Hot water");
  });

  test("the website keeps its listing cards", async ({ page }) => {
    await page.goto("/stays");
    await expect(page.getByText("Dirang River Homestay").first()).toBeVisible();
    await expect(page.getByTestId("app-stay-card")).toHaveCount(0);
  });
});
