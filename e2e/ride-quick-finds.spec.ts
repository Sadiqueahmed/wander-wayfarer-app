import { test, expect } from "./fixtures";

/** R2.2: Ride Mode's Fuel and Dhaba buttons open Google Maps searching around the rider. */
test("Fuel and Dhaba open Google Maps around the rider's GPS", async ({ page }) => {
  await page.goto("/road/ride");
  // The test GPS is Tawang (playwright.config.ts).
  await expect(page.getByText(/^Following you/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Fuel near me, in Google Maps" })).toHaveAttribute(
    "href",
    "https://www.google.com/maps/search/petrol+pump/@27.58600,91.85900,14z",
  );
  const dhaba = page.getByRole("link", { name: "Dhabas near me, in Google Maps" });
  await expect(dhaba).toHaveAttribute("href", "https://www.google.com/maps/search/dhaba/@27.58600,91.85900,14z");
  await expect(dhaba).toHaveAttribute("target", "_blank");
});
