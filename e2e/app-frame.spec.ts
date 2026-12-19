import { test, expect, asApp, signIn } from "./fixtures";

/**
 * P11.8 A2a: the app's own frame. The v2 tab bar (amber pill, Ride with a long
 * press for SOS), a large title on tab screens, no hamburger, SOS on the Ride
 * screen. The website keeps its header and tabs.
 */

const tabBar = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Main" });

test.describe("App frame", () => {
  test("tab screens: v2 tabs with the active one marked, a large title, no hamburger or SOS on the bar", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore");
    const tabs = tabBar(page);
    // Every tab keeps its name for screen readers; only the active one shows it (R1.60).
    for (const name of ["Home", "Explore", "Ride", "Community", "Me"]) await expect(tabs.getByRole("link", { name, exact: true })).toHaveCount(1);
    await expect(tabs.getByRole("link", { name: "Explore" })).toHaveAttribute("aria-current", "page");
    await expect(tabs.getByTestId("tab-label")).toHaveText(["", "Explore", "", "", ""]);
    const bar = page.locator("header").first();
    await expect(bar.getByRole("heading", { level: 1, name: "Explore" })).toBeVisible();
    await expect(page.getByRole("button", { name: "More" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /SOS/ })).toHaveCount(0);
    await expect(bar.getByRole("button", { name: "Search" })).toBeVisible();
    const height = await tabs.boundingBox().then((b) => b!.height);
    await tabs.getByRole("link", { name: "Community" }).click();
    await expect(tabs.getByTestId("tab-label")).toHaveText(["", "", "", "Community", ""]);
    // The name's line is always there, so the bar never changes height.
    expect(await tabs.boundingBox().then((b) => b!.height)).toBe(height);
  });

  test("the guide opens from the top bar on Home and Ride, and never floats over screens (R1.61a)", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    for (const path of ["/explore", "/community", "/road/conditions"]) {
      await page.goto(path);
      await expect(tabBar(page).or(page.getByTestId("ride-action-bar")).first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Open the Ridgeloom guide" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Ask the guide" })).toHaveCount(0);
    }
    for (const path of ["/", "/road"]) {
      await page.goto(path);
      await page.locator("header").first().getByRole("button", { name: "Ask the guide" }).click();
      await expect(page.getByText("Ridgeloom Guide")).toBeVisible();
      await page.getByRole("button", { name: "Close the guide" }).click();
    }
  });

  test("the large title settles into the bar when the screen scrolls", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    // Explore's list scrolls; its map screen (P11.8 B4a) doesn't.
    await page.goto("/explore?view=list");
    const title = page.locator("header").first().getByRole("heading", { level: 1 });
    const size = () => title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    await expect.poll(size).toBeGreaterThan(26);
    await page.mouse.wheel(0, 600);
    await expect.poll(size).toBeLessThan(21);
  });

  test("the Ride screen opens SOS from its big Get help now", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/road");
    await expect(page.locator("header").first().getByRole("button", { name: "SOS: get emergency help" })).toHaveCount(0);
    await page.getByTestId("ride-get-help").click();
    await expect(page.getByRole("dialog", { name: "Get help now" })).toBeVisible();
  });

  test("a long press on the Ride tab opens SOS from any screen, and stays on that screen", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore");
    const ride = tabBar(page).getByRole("link", { name: "Ride" });
    await ride.hover();
    await page.mouse.down();
    await page.waitForTimeout(800);
    await page.mouse.up();
    await expect(page.getByRole("dialog", { name: "Get help now" })).toBeVisible();
    await expect(page).toHaveURL(/\/explore$/);
  });

  test("a short tap on Ride just opens the Ride screen", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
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

  test("the website keeps its header SOS and its own tabs", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByRole("button", { name: "SOS: get emergency help" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Settings and more" })).toHaveCount(0);
  });
});
