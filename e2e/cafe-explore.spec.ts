import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/** Explore (R1.45d): a "Cafes" chip beside the search, only once cafes exist. */

const place = (n: number, name: string, category: string) => ({
  id: `00000000-0000-4000-8000-0000000002${String(n).padStart(2, "0")}`,
  slug: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  location: "East Khasi Hills",
  state: "Meghalaya",
  category,
  description: null,
  best_time: "Year-round",
  biker_friendly: true,
  is_featured: false,
  images: ["/images/places/shillong.webp"],
  image_credits: [],
  coordinates: "(91.88,25.57)",
  verification: "verified",
});

const LAKE = place(1, "Umiam Lake", "lake");
const CAFES = [place(2, "Pine Window Cafe", "cafe"), place(3, "Cloud Nine Brews", "cafe")];

const results = (page: Page) => page.locator("main");

test.describe("Explore cafes", () => {
  test("the Cafes chip shows only cafes, and a second tap shows everything again", async ({ page, api }) => {
    api.rest("GET", "destinations", () => [LAKE, ...CAFES]);
    await page.goto("/explore");

    const chip = page.getByRole("button", { name: "Cafes", exact: true });
    await expect(chip).toHaveAttribute("aria-pressed", "false");
    await expect(results(page).getByRole("link", { name: "Umiam Lake" }).first()).toBeVisible();

    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/type=cafe/);
    await expect(results(page).getByRole("link", { name: "Pine Window Cafe" }).first()).toBeVisible();
    await expect(results(page).getByRole("link", { name: "Cloud Nine Brews" }).first()).toBeVisible();
    await expect(results(page).getByRole("link", { name: "Umiam Lake" })).toHaveCount(0);

    await chip.click();
    await expect(page).not.toHaveURL(/type=cafe/);
    await expect(results(page).getByRole("link", { name: "Umiam Lake" }).first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("with no cafes yet there's no Cafes chip", async ({ page, api }) => {
    api.rest("GET", "destinations", () => [LAKE]);
    await page.goto("/explore");
    await expect(results(page).getByRole("link", { name: "Umiam Lake" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Cafes", exact: true })).toHaveCount(0);
  });
});
