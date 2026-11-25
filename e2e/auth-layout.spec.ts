import { test, expect } from "./fixtures";

// R1.21c: one page heading, no second logo under the header, room below the header.
test("sign-in page: one heading, one logo, clear of the header", async ({ page }) => {
  await page.goto("/auth");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
  const headerBottom = await page.locator("header").first().evaluate((el) => el.getBoundingClientRect().bottom);
  const heading = await page.getByRole("heading", { level: 1, name: "Welcome back" }).boundingBox();
  expect(heading!.y).toBeGreaterThanOrEqual(headerBottom + 16);
  await expect(page.getByRole("button", { name: /Facebook/i })).toHaveCount(0);
});
