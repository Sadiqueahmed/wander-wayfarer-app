import { test, expect, asApp, signIn } from "./fixtures";

/**
 * P11.8 A2a: the app's own frame. The v2 tab bar (amber pill, Ride with a long
 * press for SOS), a large title on tab screens, no hamburger, SOS on the Ride
 * screen. The website keeps its header and tabs.
 */

const tabBar = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Main" });

test.describe("App frame", () => {
  test("tab screens: v2 tabs with the active one marked, a large title, no hamburger or SOS on the bar", async ({ page }) => {
    await asApp(page);
    await page.goto("/explore");
    const tabs = tabBar(page);
    await expect(tabs.getByRole("link")).toHaveText(["Home", "Explore", "Ride", "Community", "Me"]);
    await expect(tabs.getByRole("link", { name: "Explore" })).toHaveAttribute("aria-current", "page");
    const bar = page.locator("header").first();
    await expect(bar.getByRole("heading", { level: 1, name: "Explore" })).toBeVisible();
    await expect(page.getByRole("button", { name: "More" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /SOS/ })).toHaveCount(0);
    await expect(bar.getByRole("button", { name: "Search" })).toBeVisible();
  });

  test("the large title settles into the bar when the screen scrolls", async ({ page }) => {
    await asApp(page);
    // Explore's list scrolls; its map screen (P11.8 B4a) doesn't.
    await page.goto("/explore?view=list");
    const title = page.locator("header").first().getByRole("heading", { level: 1 });
    const size = () => title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    await expect.poll(size).toBeGreaterThan(26);
    await page.mouse.wheel(0, 600);
    await expect.poll(size).toBeLessThan(21);
  });

  test("the Ride screen has SOS on its bar", async ({ page }) => {
    await asApp(page);
    await page.goto("/road");
    await page.locator("header").first().getByRole("button", { name: "SOS: get emergency help" }).click();
    await expect(page.getByRole("dialog", { name: "Get help now" })).toBeVisible();
  });

  test("a long press on the Ride tab opens SOS from any screen, and stays on that screen", async ({ page }) => {
    await asApp(page);
    await page.goto("/explore");
    const ride = tabBar(page).getByRole("link", { name: "Ride" });
    await ride.hover();
    await page.mouse.down();
    await page.waitForTimeout(800);
    await page.mouse.up();
    await expect(page.getByRole("dialog", { name: "Get help now" })).toBeVisible();
    await expect(page).toHaveURL(/\/explore$/);
  });

  test("a short tap on Ride just opens the Ride screen", async ({ page }) => {
    await asApp(page);
    await page.goto("/explore");
    await tabBar(page).getByRole("link", { name: "Ride" }).click();
    await expect(page).toHaveURL(/\/road$/);
    await expect(page.getByRole("dialog", { name: "Get help now" })).toHaveCount(0);
  });

  test("settings and legal live behind the gear on Me", async ({ page, context, api }) => {
    await signIn(context, api);
    await asApp(page);
    await page.goto("/me");
    await page.getByRole("button", { name: "Settings and more" }).click();
    const sheet = page.getByRole("dialog", { name: "Settings and more" });
    await expect(sheet.getByRole("link", { name: "About Ridgeloom" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Permits" })).toBeVisible();
  });

  test("guests find the gear on Home", async ({ page }) => {
    await asApp(page);
    await page.addInitScript(() => localStorage.setItem("rl_welcome_seen", "1"));
    await page.goto("/");
    await page.getByRole("button", { name: "Settings and more" }).click();
    await expect(page.getByRole("dialog", { name: "Settings and more" }).getByRole("link", { name: "Privacy" })).toBeVisible();
  });

  test("the website keeps its header SOS and its own tabs", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByRole("button", { name: "SOS: get emergency help" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Settings and more" })).toHaveCount(0);
  });
});
