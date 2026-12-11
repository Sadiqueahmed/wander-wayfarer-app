import { test, expect } from "./fixtures";

/** /cafes, Coffee rides (R1.45i): cards with the ride strip, guides, and where/when you ride from. */

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

const cafe = (n: number, name: string, lngLat: [number, number]) => ({
  id: `00000000-0000-4000-8000-0000000002${String(n).padStart(2, "0")}`,
  slug: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  location: "Near Shillong, East Khasi Hills",
  state: "Meghalaya",
  category: "cafe",
  description: "A good stop.",
  best_time: "Year-round",
  biker_friendly: true,
  is_featured: false,
  images: ["/images/places/shillong.webp", "/images/places/cherrapunji.webp"],
  image_credits: [],
  coordinates: `(${lngLat[0]},${lngLat[1]})`,
  verification: "verified",
});

const CAFES = [
  cafe(1, "Umiam Lakeside Coffee", [91.89, 25.66]),
  cafe(2, "Cloud Nine Brews", [91.88, 25.6]),
  cafe(3, "Pine Window Cafe", [91.73, 25.27]),
  cafe(4, "Kohima Hilltop Roasters", [94.1, 25.67]),
];

const details = (c: { id: string }, over: Record<string, unknown> = {}) => ({
  destination_id: c.id,
  opens_at: "07:00:00",
  closes_at: "18:00:00",
  closed_day: null,
  bike_parking: "plenty",
  road_note: null,
  status: "open",
  last_confirmed_at: daysAgo(5),
  updated_at: daysAgo(5),
  ...over,
});

test.describe("Coffee rides page", () => {
  test.beforeEach(({ api }) => {
    const rows = [details(CAFES[0], { opens_at: "09:00:00" }), details(CAFES[1]), details(CAFES[2], { closed_day: "sun" }), details(CAFES[3])];
    api.rest("GET", "destinations", () => CAFES);
    api.rest("GET", "cafe_details", ({ url }) => (url.searchParams.get("status") === "eq.closed_for_good" ? [] : rows));
  });

  test("lists cafes nearest first with the ride and whether they're open when you arrive", async ({ page }) => {
    await page.goto("/cafes?from=shillong&leave=sun");
    await expect(page.getByRole("heading", { level: 1, name: "Coffee rides from Shillong" })).toBeVisible();

    const cards = page.getByTestId("cafe-ride-card");
    await expect(cards).toHaveCount(4);
    await expect(cards.first()).toContainText("Cloud Nine Brews");
    await expect(cards.last()).toContainText("Kohima Hilltop Roasters");
    // Leaving Sunday 7 am: the lake cafe opens at 9, so you'd be early.
    await expect(cards.filter({ hasText: "Umiam Lakeside Coffee" })).toContainText("Opens 9 am");
    await expect(cards.filter({ hasText: "Cloud Nine Brews" })).toContainText("Open on arrival");
    await expect(cards.filter({ hasText: "Pine Window Cafe" })).toContainText("Closed Sundays");
    // Kohima is a long way from Shillong.
    await expect(page.getByRole("heading", { name: /Farther away/ })).toBeVisible();
    await expect(cards.filter({ hasText: "Cloud Nine Brews" }).getByRole("link", { name: "Cloud Nine Brews" })).toHaveAttribute(
      "href",
      "/explore/cloud-nine-brews?from=shillong&leave=sun",
    );
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("a guide narrows the list and Show all brings everything back", async ({ page }) => {
    await page.goto("/cafes?from=shillong");
    await page.getByRole("button", { name: /Under an hour away/ }).click();
    await expect(page).toHaveURL(/guide=near/);
    await expect(page.getByTestId("cafe-ride-card")).toHaveCount(2);
    await page.getByRole("button", { name: "Show all" }).click();
    await expect(page.getByTestId("cafe-ride-card")).toHaveCount(4);
  });

  test("changing the town and leaving time updates the page", async ({ page }) => {
    await page.goto("/cafes?from=shillong");
    await page.getByRole("button", { name: /Riding from Shillong/ }).click();
    await page.getByRole("button", { name: "Kohima", exact: true }).click();
    await expect(page).toHaveURL(/from=kohima/);
    await page.getByRole("button", { name: /7 am$/ }).last().click();
    await expect(page).toHaveURL(/leave=(tomorrow|sat|sun)/);
    await page.getByRole("button", { name: /^Show 4 cafes$/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Coffee rides from Kohima" })).toBeVisible();
    await expect(page.getByTestId("cafe-ride-card").first()).toContainText("Kohima Hilltop Roasters");
  });
});
