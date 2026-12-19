import { test, expect, asApp, signIn } from "./fixtures";

/**
 * Explore in the app. Since Explore step 2 (trial B) it opens on the list, like
 * the website: a map strip on top, the ride rings in a sheet over it. Since
 * R1.53 there's one map: the Map pill pulls the sheet down, List brings it back.
 */

const place = (slug: string, name: string, state: string, category = "village") => ({
  id: `id-${slug}`,
  slug,
  name,
  location: name,
  state,
  category,
  description: null,
  best_time: null,
  biker_friendly: false,
  is_featured: true,
  images: [`/images/destinations/${slug}.webp`],
  image_credits: [],
  coordinates: null,
  verification: "verified",
});

const PLACES = [place("khonoma", "Khonoma", "Nagaland"), place("mechuka", "Mechuka", "Arunachal Pradesh", "valley"), place("loktak", "Loktak Lake", "Manipur", "lake")];

test.describe("App Explore", () => {
  test.beforeEach(async ({ api }) => {
    api.rest("GET", "destinations", () => PLACES);
  });

  test("opens on the list: map strip, How far do you want to ride, the rings", async ({ page, context, api, isMobile }) => {
    test.skip(!isMobile, "The app is a phone.");
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore");
    await expect(page.getByTestId("app-explore-map")).toHaveCount(0);
    await expect(page.getByTestId("explore-map-strip")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "How far do you want to ride?" })).toBeVisible();
    // These test places have no map location yet, so they sit in their own ring.
    await expect(page.getByTestId("ring-unmapped").getByTestId("explore-ride-card")).toHaveCount(3);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });

  test("one map: Map pulls the list down, List brings it back", async ({ page, context, api, isMobile }) => {
    test.skip(!isMobile, "The app is a phone.");
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore");
    const strip = page.getByTestId("explore-map-strip");
    await expect(strip).toHaveAttribute("data-snap", "up");
    await expect(page.getByRole("button", { name: "Full map" })).toHaveCount(0);
    await page.getByTestId("explore-map-toggle").click();
    await expect(strip).toHaveAttribute("data-snap", "down");
    await expect(page.getByTestId("explore-map-toggle")).toHaveText("List");
    await page.getByTestId("explore-map-toggle").click();
    await expect(strip).toHaveAttribute("data-snap", "up");
    await expect(page.getByTestId("explore-map-toggle")).toHaveText("Map");
  });

  test("an old ?view=map link opens with the map down", async ({ page, isMobile }) => {
    test.skip(!isMobile, "The map strip is a phone thing.");
    await page.goto("/explore?view=map");
    await expect(page.getByTestId("explore-map-strip")).toHaveAttribute("data-snap", "down");
    await expect(page).not.toHaveURL(/view=map/);
  });

  test("the website opens on the list too", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByTestId("app-explore-map")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "How far do you want to ride?" })).toBeVisible();
  });
});
