import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/** "Cafe rides" on Home (R1.45c): shows only with 8+ real, open, recently confirmed cafes. */

const SAMPLE_PHOTOS = ["shillong", "cherrapunji", "mawlynnong", "kohima", "ziro", "dirang", "bomdila", "majuli", "tawang", "mokokchung"];
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

const cafe = (n: number, name: string, lngLat: [number, number], state = "Meghalaya") => ({
  id: `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`,
  slug: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  location: null,
  state,
  category: "cafe",
  description: null,
  best_time: "Year-round",
  biker_friendly: true,
  is_featured: false,
  images: [`/images/places/${SAMPLE_PHOTOS[n % SAMPLE_PHOTOS.length]}.webp`],
  image_credits: [],
  coordinates: `(${lngLat[0]},${lngLat[1]})`,
  verification: "verified",
});

const CAFES = [
  cafe(1, "Pine Window Cafe", [91.73, 25.27]),
  cafe(2, "Cloud Nine Brews", [91.88, 25.6]),
  cafe(3, "Umiam Lakeside Coffee", [91.89, 25.66]),
  cafe(4, "Sohra Steps Cafe", [91.72, 25.3]),
  cafe(5, "Laitlum Edge", [91.98, 25.47]),
  cafe(6, "Dzukou Base Brew", [94.06, 25.6], "Nagaland"),
  cafe(7, "Kohima Hilltop Roasters", [94.1, 25.67], "Nagaland"),
  cafe(8, "Dawki River Cafe", [92.02, 25.18]),
  cafe(9, "Mawphlang Grove Tea", [91.76, 25.45]),
];

const details = (c: { id: string }, over: Record<string, unknown> = {}) => ({
  destination_id: c.id,
  opens_at: "07:00:00",
  closes_at: "18:00:00",
  closed_day: "mon",
  bike_parking: "plenty",
  road_note: null,
  status: "open",
  last_confirmed_at: daysAgo(10),
  updated_at: daysAgo(10),
  ...over,
});

/** cafe_details answers two queries: the closed-for-good ids (Explore) and the row's details. */
const mockCafes = (api: { rest: (m: string, t: string, fn: (c: { url: URL }) => unknown) => void }, rows: ReturnType<typeof details>[]) => {
  api.rest("GET", "destinations", () => CAFES);
  api.rest("GET", "cafe_details", ({ url }) =>
    url.searchParams.get("status") === "eq.closed_for_good" ? rows.filter((r) => r.status === "closed_for_good") : rows,
  );
};

const noSideScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test.describe("Cafe rides", () => {
  test("nine good cafes make a row with ride times, hours and when a rider confirmed them", async ({ page, api }) => {
    mockCafes(api, CAFES.map((c) => details(c)));
    await page.goto("/");

    const heading = page.getByRole("heading", { name: /Cafe rides this weekend|Worth the ride for a coffee/ });
    await expect(heading).toBeVisible();
    const cards = page.getByTestId("cafe-card");
    await expect(cards).toHaveCount(9);

    const pine = cards.filter({ has: page.getByRole("link", { name: "Pine Window Cafe" }) });
    await expect(pine.getByTestId("ride-time")).toHaveText(/^~.+ ride$/);
    await expect(pine.getByText(/^\d+ km from Shillong$/)).toBeVisible();
    await expect(pine.getByText("Opens 7 am · bike parking")).toBeVisible();
    await expect(pine.getByText("Rider confirmed · 10 days ago")).toBeVisible();
    await expect(pine.getByRole("link", { name: "Pine Window Cafe" })).toHaveAttribute("href", "/explore/pine-window-cafe");
    // A Nagaland cafe is measured from Kohima, not Shillong.
    const kohima = cards.filter({ has: page.getByRole("link", { name: "Kohima Hilltop Roasters" }) });
    await expect(kohima.getByText(/km from Kohima/)).toBeVisible();

    await expect(page.getByRole("link", { name: "See all cafes" })).toHaveAttribute("href", "/explore?type=cafe");
    await noSideScroll(page);
  });

  test("closed, stale and unconfirmed cafes stay off Home, and fewer than eight hide the row", async ({ page, api }) => {
    mockCafes(api, [
      ...CAFES.slice(0, 7).map((c) => details(c)),
      details(CAFES[7], { status: "closed_for_now" }),
      details(CAFES[8], { last_confirmed_at: daysAgo(400) }),
    ]);
    await page.goto("/");
    // Nine cafes, so the row asks for their details; only seven qualify, so it stays hidden.
    await expect
      .poll(() => api.calls.some((c) => c.url.pathname === "/rest/v1/cafe_details" && !c.url.searchParams.has("status")))
      .toBe(true);
    await expect(page.getByTestId("cafe-card")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: /Cafe rides this weekend|Worth the ride for a coffee/ })).toHaveCount(0);
  });

  test("a cafe an admin closed for good disappears from Home", async ({ page, api }) => {
    mockCafes(api, [...CAFES.slice(0, 8).map((c) => details(c)), details(CAFES[8], { status: "closed_for_good" })]);
    await page.goto("/");
    await expect(page.getByTestId("cafe-card")).toHaveCount(8);
    await expect(page.getByRole("link", { name: "Mawphlang Grove Tea" })).toHaveCount(0);
  });
});
