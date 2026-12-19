import { test, expect } from "./fixtures";

/**
 * Explore step 1 (trial B): every place is a photo card with the road ride
 * time from the busiest town, nearest by road first, and places with no
 * photo after the ones with photos. No "Plan a trip" button on the cards
 * (the place page has it).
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

test("Explore lists photo cards nearest by road, with ride time and season", async ({ page, api }) => {
  api.rest("GET", "destinations", () => PLACES);
  await page.goto("/explore");

  const cards = page.getByTestId("explore-ride-card");
  await expect(cards).toHaveCount(4);
  await expect(page.getByRole("heading", { level: 2, name: /4 places · nearest first, ride times from Shillong/ })).toBeVisible();
  // Road order from Shillong; the place with no photo after the ones with photos.
  await expect(cards.locator("h3")).toHaveText(["Shillong Peak", "Kaziranga National Park", "Tawang Monastery", "Mawryngkhang Trek"]);

  const kaziranga = cards.nth(1);
  await expect(kaziranga).toContainText("Verified");
  await expect(kaziranga).toContainText("6h 10m"); // 370 min by road from Shillong
  await expect(kaziranga).toContainText("Good now");
  await expect(kaziranga).toContainText("Rider-friendly");
  await expect(cards.nth(3)).toContainText("No photo yet");

  await expect(cards.getByRole("link", { name: /Plan a trip/ })).toHaveCount(0);
  await kaziranga.getByRole("link", { name: "Kaziranga National Park" }).click();
  await expect(page).toHaveURL(/\/explore\/kaziranga-national-park$/);
});

test("no sideways scroll on a phone", async ({ page, api }) => {
  api.rest("GET", "destinations", () => PLACES);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/explore");
  await expect(page.getByTestId("explore-ride-card")).toHaveCount(4);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
