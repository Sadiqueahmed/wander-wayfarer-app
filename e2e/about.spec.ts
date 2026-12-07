import { test, expect } from "./fixtures";

// R1.44: the About page tells who built Ridgeloom and what it does, and
// every feature link goes to a real page. (360px overflow is covered by
// phone-layout.spec.ts.)

test("About page shows the founder story and real links", async ({ page }) => {
  await page.goto("/about");

  await expect(page.getByRole("heading", { level: 1, name: "The riding companion for Northeast India" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The story behind Ridgeloom" })).toBeVisible();
  await expect(page.getByText("Sadique Ahmed", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: /Sadique Ahmed on his Royal Enfield/ })).toBeVisible();

  const does = page.locator("section", { has: page.getByRole("heading", { name: "What Ridgeloom does" }) });
  for (const [label, href] of [
    ["Places", "/explore"],
    ["Festivals", "/festivals"],
    ["Stays", "/stays"],
    ["Permits", "/permits"],
    ["Community", "/community"],
    ["Road & SOS", "/road"],
  ] as const) {
    await expect(does.getByRole("link", { name: label })).toHaveAttribute("href", href);
  }

  await expect(page.getByRole("link", { name: "Tell us what's wrong" })).toHaveAttribute("href", /^\/feedback/);
  await page.getByRole("link", { name: "Plan a ride" }).click();
  await expect(page).toHaveURL(/\/plan/);
});
