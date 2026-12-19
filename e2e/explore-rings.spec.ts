import { test, expect } from "./fixtures";

/**
 * Explore steps 1–2 (trial B): photo cards with the road ride time from the
 * busiest town (or the one the rider picks), grouped into ride rings, nearest
 * by road first, places with no photo after the ones with photos. No "Plan a
 * trip" button on the cards (the place page has it).
 */

const place = (n: number, name: string, slug: string, coordinates: string, images: string[] = ["/images/places/shillong.webp"]) => ({
  id: `00000000-0000-4000-8000-0000000003${String(n).padStart(2, "0")}`,
  slug,
  name,
  location: "Somewhere, Northeast",
  state: "Meghalaya",
  category: "viewpoint",
  description: "A place riders like. More text here.",
  best_time: "Year-round",
  biker_friendly: n === 2,
  is_featured: false,
  images,
  image_credits: [],
  coordinates,
  verification: "verified",
});

// Straight-line, Tawang is nearer to Guwahati than Kaziranga; by road it's ~14 h against ~5 h.
const PLACES = [
  place(1, "Tawang Monastery", "tawang-monastery", "(91.8594,27.5861)"),
  place(2, "Kaziranga National Park", "kaziranga-national-park", "(93.3712,26.5775)"),
  place(3, "Mawryngkhang Trek", "mawryngkhang-trek", "(91.65,25.40)", []),
  place(4, "Shillong Peak", "shillong-peak", "(91.88,25.55)"),
];

test("Explore groups photo cards into ride rings by road time, with ride time and season", async ({ page, api }) => {
  api.rest("GET", "destinations", () => PLACES);
  await page.goto("/explore");

  await expect(page.getByRole("heading", { level: 1, name: "How far do you want to ride?" })).toBeVisible();
  await expect(page.getByText("4 places, grouped by road time from Shillong.")).toBeVisible();
  // By road from Shillong: Kaziranga ~6 h (a weekend), Tawang ~15 h (a long trip). The no-photo place goes last in its ring.
  const day = page.getByTestId("ring-day");
  await expect(day.getByTestId("explore-ride-card").locator("h3")).toHaveText(["Shillong Peak", "Mawryngkhang Trek"]);
  await expect(day).toContainText("2 places");
  await expect(day).toContainText("2 good now");
  await expect(page.getByTestId("ring-weekend").getByTestId("explore-ride-card").locator("h3")).toHaveText(["Kaziranga National Park"]);
  await expect(page.getByTestId("ring-long").getByTestId("explore-ride-card").locator("h3")).toHaveText(["Tawang Monastery"]);

  const kaziranga = page.getByTestId("explore-ride-card").filter({ hasText: "Kaziranga" });
  await expect(kaziranga).toContainText("Verified");
  await expect(kaziranga).toContainText("6h 10m"); // 370 min by road from Shillong
  await expect(kaziranga).toContainText("Good now");
  await expect(kaziranga).toContainText("Rider-friendly");
  await expect(day.getByTestId("explore-ride-card").nth(1)).toContainText("No photo yet");
  await expect(page.getByTestId("explore-ride-card").getByRole("link", { name: /Plan a trip/ })).toHaveCount(0);

  await kaziranga.getByRole("link", { name: "Kaziranga National Park" }).click();
  await expect(page).toHaveURL(/\/explore\/kaziranga-national-park$/);
});

test("See all opens a ring as a list, and back returns to the rings", async ({ page, api }) => {
  api.rest("GET", "destinations", () => PLACES);
  await page.goto("/explore");
  await page.getByTestId("ring-day").getByRole("button", { name: "See all 2" }).click();
  await expect(page).toHaveURL(/ring=day/);
  await expect(page.getByRole("heading", { level: 2, name: "A day's ride" })).toBeVisible();
  await expect(page.getByTestId("explore-ride-card")).toHaveCount(2);
  await expect(page.getByTestId("ring-weekend")).toHaveCount(0);
  await page.getByRole("button", { name: "All ride times" }).click();
  await expect(page).not.toHaveURL(/ring=/);
  await expect(page.getByTestId("ring-weekend")).toBeVisible();
});

test("Riding from another town regroups the rings and goes in the URL", async ({ page, api }) => {
  api.rest("GET", "destinations", () => PLACES);
  await page.goto("/explore");
  await page.getByRole("button", { name: /Riding from Shillong/ }).click();
  await page.getByRole("button", { name: "Tezpur", exact: true }).click();
  await expect(page).toHaveURL(/from=tezpur/);
  await page.getByRole("button", { name: /^Show 4 places/ }).click();
  await expect(page.getByRole("button", { name: /Riding from Tezpur/ })).toBeVisible();
  // From Tezpur, Kaziranga is a day's ride.
  await expect(page.getByTestId("ring-day").getByTestId("explore-ride-card").filter({ hasText: "Kaziranga" })).toHaveCount(1);
});

test("Filters holds the state, and filtering keeps the rings", async ({ page, api }) => {
  api.rest("GET", "destinations", () => [...PLACES.slice(0, 3), { ...PLACES[3], state: "Assam" }]);
  await page.goto("/explore");
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByRole("button", { name: /^Assam/ }).click();
  await page.getByRole("button", { name: /^Show 1 place/ }).click();
  await expect(page).toHaveURL(/state=Assam/);
  await expect(page.getByTestId("explore-ride-card")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Filters, 1 on" })).toBeVisible();
});

test("no sideways scroll on a phone", async ({ page, api }) => {
  api.rest("GET", "destinations", () => PLACES);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/explore");
  await expect(page.getByTestId("explore-ride-card")).toHaveCount(4);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
