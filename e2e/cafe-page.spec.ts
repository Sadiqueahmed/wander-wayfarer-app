import { test, expect, signIn, asApp, RIDER } from "./fixtures";

/**
 * Cafe page (R1.45g, redesigned R1.45j): the ride, open-on-arrival, the facts,
 * and Add as stop into a saved trip in route order.
 */

const CAFE = {
  id: "00000000-0000-4000-8000-000000000401",
  slug: "pine-window-cafe",
  name: "Pine Window Cafe",
  location: "Near Sohra, East Khasi Hills",
  state: "Meghalaya",
  category: "cafe",
  description: "Big windows over the valley.",
  best_time: "Year-round",
  biker_friendly: true,
  is_featured: false,
  images: ["/images/places/cherrapunji.webp"],
  image_credits: [],
  // On the mocked route line (92.79,26.63 → 92.3,27.1 → 91.86,27.59).
  coordinates: "(92.545,26.865)",
  verification: "verified",
  added_by: null,
  confirmations: 0,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  discovery_status: "popular",
  duration: null,
  entry_fee: null,
  highlights: null,
  rating: null,
  review_count: 0,
  verified_at: null,
};

const DETAILS = {
  destination_id: CAFE.id,
  opens_at: "07:00:00",
  closes_at: "18:00:00",
  closed_day: "tue",
  bike_parking: "plenty",
  road_note: "Last 3 km narrow",
  status: "open",
  last_confirmed_at: new Date(Date.now() - 21 * 86_400_000).toISOString(),
  updated_at: new Date().toISOString(),
};

const TRIP = {
  id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  user_id: RIDER.id,
  title: "Tezpur to Tawang",
  description: null,
  start_location: "Tezpur",
  end_location: "Tawang",
  travelers: 1,
  status: "draft",
  is_public: false,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  waypoints: [],
  trip_data: {
    waypoints: [
      { id: "start", name: "Tezpur", address: "Tezpur", lat: 26.63, lng: 92.79, type: "start" },
      { id: "end", name: "Tawang", address: "Tawang", lat: 27.59, lng: 91.86, type: "end" },
    ],
  },
};

const mockCafe = (api: import("./fixtures").Api, cafe: typeof CAFE = CAFE, details: typeof DETAILS & { confirmed_by?: string } = DETAILS) => {
  // Rows go in { json } so a row's own "status" isn't read as the HTTP status.
  api.rest("GET", "destinations", ({ url }) => ({
    json: url.searchParams.get("slug") || url.searchParams.get("id")?.startsWith("eq.") ? cafe : [cafe],
  }));
  api.rest("GET", "cafe_details", ({ url }) => ({ json: url.searchParams.get("status") ? [] : details }));
};

const stopNames = (page: import("@playwright/test").Page) =>
  page
    .getByRole("button", { name: /\. tap to change this stop$/i })
    .filter({ visible: true })
    .evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") ?? "").split(".")[0]));

test.describe("Cafe page", () => {
  test("shows the cafe, the ride, the facts and a new-trip button when signed out", async ({ page, api }) => {
    mockCafe(api);
    await page.goto(`/explore/${CAFE.slug}`);
    const shown = (l: import("@playwright/test").Locator) => l.filter({ visible: true }).first();
    await expect(shown(page.getByRole("heading", { level: 1, name: "Pine Window Cafe" }))).toBeVisible();
    await expect(shown(page.getByText("Cafe stop · Near Sohra, Meghalaya"))).toBeVisible();
    await expect(shown(page.getByText(/^\d+ km from (Guwahati|Tezpur|Itanagar|you)$/))).toBeVisible();
    await expect(shown(page.getByText(/^\d+(h|m)( \d+m)? ride$/))).toBeVisible();
    await expect(shown(page.getByText(/Last 3 km narrow\./))).toBeVisible();
    await expect(shown(page.getByText("7 am – 6 pm"))).toBeVisible();
    await expect(shown(page.getByText("Tuesdays", { exact: true }))).toBeVisible();
    await expect(shown(page.getByText("Confirmed open by riders"))).toBeVisible();
    await expect(shown(page.getByRole("link", { name: "Sign in to say if it's open" }))).toBeVisible();
    await expect(shown(page.getByRole("link", { name: /^Plan a ride( here)?$/ }))).toHaveAttribute("href", /\/plan\?to=Pine\+Window\+Cafe/);
    // When you leave changes when you arrive; the choice is kept in the URL.
    await shown(page.getByRole("radio", { name: /7 am$/ })).click();
    await expect(page).toHaveURL(/leave=(tomorrow|sat|sun)/);
    await expect(shown(page.getByText(/^Open on arrival$|^Opens 7 am$|^Closed Tuesdays$/))).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("a cafe our team checked, shown with an area photo, says so", async ({ page, api }) => {
    const areaCredit = {
      author: "Kingshuk Mondal",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg",
      caption: "Zemithang valley",
    };
    mockCafe(api, { ...CAFE, image_credits: [areaCredit] as never[] }, { ...DETAILS, confirmed_by: "team", last_confirmed_at: "2026-12-18T06:30:00Z" });
    await page.goto(`/explore/${CAFE.slug}`);
    const shown = (l: import("@playwright/test").Locator) => l.filter({ visible: true }).first();
    await expect(shown(page.getByText("Checked by Ridgeloom", { exact: true }))).toBeVisible();
    await expect(shown(page.getByText(/^Checked Dec 2026/))).toBeVisible();
    await expect(shown(page.getByText("Area photo", { exact: true }))).toBeVisible();
    await expect(shown(page.getByText(/Zemithang valley · Photo:/))).toBeVisible();
    await expect(page.getByText("Confirmed open by riders")).toHaveCount(0);
  });

  test("Add as stop puts the cafe into a saved trip, in route order", async ({ page, context, api }) => {
    await signIn(context, api);
    mockCafe(api);
    api.rest("GET", "trips", () => ({ json: [TRIP] }));
    await page.goto(`/explore/${CAFE.slug}`);

    await page.getByRole("button", { name: /^Add as stop/ }).filter({ visible: true }).first().click();
    await page.getByRole("menuitem", { name: "Tezpur to Tawang" }).click();
    await expect(page).toHaveURL(/\/plan/);
    await expect.poll(() => stopNames(page)).toEqual(["Tezpur", "Pine Window Cafe", "Tawang"]);
  });
});

test.describe("Cafe page in the app", () => {
  test("one back, one share, no tabs, Add as stop in a solid bar at the bottom (R1.61a)", async ({ page, context, api }) => {
    await page.setViewportSize({ width: 390, height: 844 }); // a phone, as the app always is
    await asApp(page);
    await signIn(context, api);
    mockCafe(api);
    await page.goto(`/explore/${CAFE.slug}`);
    await expect(page.getByRole("heading", { level: 1, name: "Pine Window Cafe" }).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Back" }).filter({ visible: true })).toHaveCount(1);
    await expect(page.getByRole("link", { name: "All coffee rides" }).filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Share/ }).filter({ visible: true })).toHaveCount(2); // bar + the action row's tile
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    const bar = page.getByTestId("cafe-actions").filter({ visible: true });
    await expect(bar).toBeVisible();
    const box = (await bar.boundingBox())!;
    expect(box.y + box.height).toBeGreaterThan(page.viewportSize()!.height - 2);
    expect(await bar.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toMatch(/rgba\(.*, 0\.\d+\)$/);
  });
});
