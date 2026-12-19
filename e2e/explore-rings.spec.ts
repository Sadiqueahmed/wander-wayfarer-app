import { test, expect } from "./fixtures";

/**
 * Explore steps 1–2 (trial B), polished in R1.52: photo cards with the road
 * ride time from Guwahati (or the town the rider picks), grouped into ride rings, nearest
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
  await expect(page.getByText("4 places across the Northeast, grouped by ride time.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Riding from Guwahati/ })).toBeVisible();
  // By road from Guwahati: Shillong Peak ~3 h, Kaziranga ~5 h (a day's ride), Tawang ~14 h (a long trip).
  // The no-photo place goes last in its ring.
  const day = page.getByTestId("ring-day");
  await expect(day.getByTestId("explore-ride-card").locator("h3")).toHaveText(["Shillong Peak", "Kaziranga National Park", "Mawryngkhang Trek"]);
  await expect(day).toContainText("Under 6 h");
  await expect(day).toContainText("3 places · 3 good now");
  await expect(page.getByTestId("ring-weekend")).toHaveCount(0);
  await expect(page.getByTestId("ring-long").getByTestId("explore-ride-card").locator("h3")).toHaveText(["Tawang Monastery"]);

  const kaziranga = page.getByTestId("explore-ride-card").filter({ hasText: "Kaziranga" });
  await expect(kaziranga).toContainText("Verified");
  await expect(kaziranga).toContainText(/4h 4[05]m/); // 282 min by road from Guwahati
  await expect(kaziranga).toContainText("Good now");
  await expect(kaziranga).toContainText("Rider-friendly");
  await expect(day.getByTestId("explore-ride-card").nth(2)).toContainText("No photo yet");
  await expect(page.getByTestId("explore-ride-card").getByRole("link", { name: /Plan a trip/ })).toHaveCount(0);

  await kaziranga.getByRole("link", { name: "Kaziranga National Park" }).click();
  await expect(page).toHaveURL(/\/explore\/kaziranga-national-park$/);
});

test("See all opens a ring as a list, and back returns to the rings", async ({ page, api }) => {
  api.rest("GET", "destinations", () => PLACES);
  await page.goto("/explore");
  await page.getByTestId("ring-day").getByRole("button", { name: "See all 3", exact: true }).click();
  await expect(page).toHaveURL(/ring=day/);
  await expect(page.getByRole("heading", { level: 2, name: "A day's ride" })).toBeVisible();
  await expect(page.getByTestId("explore-ride-card")).toHaveCount(3);
  await expect(page.getByTestId("ring-long")).toHaveCount(0);
  await page.getByRole("button", { name: "All ride times" }).click();
  await expect(page).not.toHaveURL(/ring=/);
  await expect(page.getByTestId("ring-long")).toBeVisible();
  // The tile at the end of the row does the same.
  await page.getByRole("button", { name: "See all 3 in A day's ride" }).click();
  await expect(page).toHaveURL(/ring=day/);
});

test("Riding from another town regroups the rings and goes in the URL", async ({ page, api }) => {
  api.rest("GET", "destinations", () => PLACES);
  await page.goto("/explore");
  await page.getByRole("button", { name: /Riding from Guwahati/ }).click();
  await page.getByRole("button", { name: "Shillong", exact: true }).click();
  await expect(page).toHaveURL(/from=shillong/);
  await page.getByRole("button", { name: /^Show 4 places/ }).click();
  await expect(page.getByRole("button", { name: /Riding from Shillong/ })).toBeVisible();
  // From Shillong, Kaziranga is ~6 h by road: a weekend.
  await expect(page.getByTestId("ring-weekend").getByTestId("explore-ride-card").filter({ hasText: "Kaziranga" })).toHaveCount(1);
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

test("desktop rows have arrows that move one card, and hide at the ends", async ({ page, api, isMobile }) => {
  test.skip(isMobile, "Phones swipe.");
  const near = (n: number, name: string) => place(n, name, `near-${n}`, `(91.7${n},26.1${n})`);
  api.rest("GET", "destinations", () => [near(11, "Place One"), near(12, "Place Two"), near(13, "Place Three"), near(14, "Place Four"), near(15, "Place Five")]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/explore");
  const day = page.getByTestId("ring-day");
  const row = day.getByRole("list");
  await expect(day.getByTestId("explore-ride-card")).toHaveCount(5);
  await expect(day.getByRole("button", { name: "Back in A day's ride" })).toBeHidden();
  await day.getByRole("button", { name: "More in A day's ride" }).click();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
  await expect(day.getByRole("button", { name: "Back in A day's ride" })).toBeVisible();
});

test.describe("phones: the list is a sheet over the map", () => {
  test.beforeEach(({ isMobile }) => test.skip(!isMobile, "Phones only."));

  const stripHeight = (page: import("@playwright/test").Page) =>
    page.getByTestId("explore-map-strip").evaluate((el) => el.getBoundingClientRect().height);

  test("dragging the title down opens the map, dragging up brings the list back", async ({ page, api }) => {
    api.rest("GET", "destinations", () => PLACES);
    await page.goto("/explore");
    await expect(page.getByTestId("explore-ride-card")).toHaveCount(4);
    const start = await stripHeight(page);
    const h1 = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    const x = h1.x + 40;
    let y = h1.y + 10;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 0; i < 12; i++) await page.mouse.move(x, (y += 30));
    await page.mouse.up();
    const strip = page.getByTestId("explore-map-strip");
    await expect(strip).toHaveAttribute("data-snap", "down");
    await expect.poll(() => stripHeight(page)).toBeGreaterThan(start + 250);
    // The title still peeks above the bottom nav, so the list can come back.
    const vh = page.viewportSize()!.height;
    await expect.poll(async () => (await page.getByRole("heading", { level: 1 }).boundingBox())!.y).toBeLessThan(vh - 80);

    const back = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    y = back.y + 10;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 0; i < 12; i++) await page.mouse.move(x, (y -= 30));
    await page.mouse.up();
    await expect(strip).toHaveAttribute("data-snap", "up");
    await expect.poll(() => stripHeight(page)).toBeLessThan(start + 4);
  });

  test("the handle is a button: tap for more map, tap for the list", async ({ page, api }) => {
    api.rest("GET", "destinations", () => PLACES);
    await page.goto("/explore");
    const strip = page.getByTestId("explore-map-strip");
    // Under load a tap can land during the opening map glide and be dropped: tap again until the sheet moves.
    await expect(async () => {
      await page.getByRole("button", { name: "Show more map" }).click({ timeout: 2000 });
      await expect(strip).toHaveAttribute("data-snap", "down", { timeout: 1500 });
    }).toPass({ timeout: 10_000 });
    await expect(async () => {
      await page.getByRole("button", { name: "Show the list" }).click({ timeout: 2000 });
      await expect(strip).toHaveAttribute("data-snap", "up", { timeout: 1500 });
    }).toPass({ timeout: 10_000 });
  });

  test("the ride time stays on one line beside Verified and Area photo", async ({ page, api }) => {
    api.rest("GET", "destinations", () => [
      { ...PLACES[1], images: ["/images/places/shillong.webp"], image_credits: [{ author: "Someone", license: "CC BY-SA 4.0", subject: "Shillong", area: true }] },
    ]);
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/explore");
    const chip = page.getByTestId("explore-ride-card").getByText(/\dh \d+m/).first();
    await expect(chip).toBeVisible();
    expect((await chip.boundingBox())!.height).toBeLessThanOrEqual(36);
  });
});
