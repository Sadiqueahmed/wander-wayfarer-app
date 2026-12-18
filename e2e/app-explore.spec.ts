import { test, expect, asApp, signIn } from "./fixtures";

/**
 * P11.8 B4a: Explore in the app opens on the map (05-explore): search and chips
 * over it, a sheet with the places, and List for the list. The website still
 * opens on the list.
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

  test("opens on the map with search, chips and a sheet of places", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore");
    await expect(page.getByTestId("app-explore-map")).toBeVisible();
    await expect(page.getByRole("searchbox", { name: /search places/i }).or(page.getByPlaceholder("Search places"))).toBeVisible();
    const sheet = page.getByTestId("explore-sheet");
    await expect(sheet.getByRole("heading", { level: 2 })).toHaveText(/3 places/);
    await expect(sheet.getByTestId("in-view-card")).toHaveCount(3);
    await expect(sheet.getByTestId("in-view-card").filter({ hasText: "Mechuka" })).toContainText("ILP needed");
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });

  test("a state chip filters the sheet", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore");
    await page.getByRole("button", { name: /^Nagaland/ }).click();
    await expect(page.getByTestId("in-view-card")).toHaveCount(1);
    await expect(page.getByTestId("in-view-card")).toContainText("Khonoma");
  });

  test("List opens the list, and the Map pill comes back to the map", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore");
    await page.getByTestId("explore-sheet").getByRole("button", { name: "List" }).click();
    await expect(page).toHaveURL(/view=list/);
    await expect(page.getByTestId("app-explore-map")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Khonoma" }).first()).toBeVisible();
    await page.getByRole("button", { name: /map/i }).last().click();
    await expect(page.getByTestId("app-explore-map")).toBeVisible();
  });

  test("the website still opens on the list", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByTestId("app-explore-map")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: /Places across the Northeast|Explore/ })).toBeVisible();
  });
});
