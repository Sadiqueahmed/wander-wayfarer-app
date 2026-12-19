import { test, expect, asApp, signIn } from "./fixtures";

/**
 * Explore in the app. Since Explore step 2 (trial B) it opens on the list, like
 * the website: a map strip on top, the ride rings in a sheet over it, and
 * "Full map" for the full-screen map (P11.8 B4a: search and chips over the map,
 * a sheet of the places in view, List back to the list).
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

  test("Full map opens the map with search, chips and a sheet of places; List comes back", async ({ page, context, api, isMobile }) => {
    test.skip(!isMobile, "The app is a phone.");
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore");
    await page.getByRole("button", { name: "Full map" }).click();
    await expect(page).toHaveURL(/view=map/);
    await expect(page.getByTestId("app-explore-map")).toBeVisible();
    const sheet = page.getByTestId("explore-sheet");
    await expect(sheet.getByRole("heading", { level: 2 })).toHaveText(/3 places/);
    await expect(sheet.getByTestId("in-view-card").filter({ hasText: "Mechuka" })).toContainText("ILP needed");
    await sheet.getByRole("button", { name: "List" }).click();
    await expect(page).not.toHaveURL(/view=map/);
    await expect(page.getByTestId("app-explore-map")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Khonoma" }).first()).toBeVisible();
  });

  test("a state chip filters the full map's sheet", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore?view=map");
    await page.getByRole("button", { name: /^Nagaland/ }).click();
    await expect(page.getByTestId("in-view-card")).toHaveCount(1);
    await expect(page.getByTestId("in-view-card")).toContainText("Khonoma");
  });

  test("the website opens on the list too", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByTestId("app-explore-map")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "How far do you want to ride?" })).toBeVisible();
  });
});
