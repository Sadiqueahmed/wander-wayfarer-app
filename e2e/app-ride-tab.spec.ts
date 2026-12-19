import { test, expect, asApp, signIn, RIDER } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * R1.58: the app's Ride tab is one glance (Start my ride, Get help now,
 * Roads today, three tool rows), each tool on its own screen with a back
 * arrow. The website keeps its long /road page. R1.59: Chai & Maggi stops
 * left the tab for Cafes.
 */

const report = (i: number) => ({
  id: `r${i}`,
  user_id: "someone",
  report_type: "landslide",
  route_name: `NH-${10 + i}`,
  location: `Near Sela Pass, km ${i}`,
  description: null,
  severity: "high",
  lat: null,
  lng: null,
  is_active: true,
  created_at: new Date(Date.now() - i * 60_000).toISOString(),
  expires_at: new Date(Date.now() + 86_400_000).toISOString(),
  still_there_count: 0,
  cleared_count: 0,
  last_confirmed_at: null,
});

const noSideScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test.describe("App Ride tab", () => {
  test.beforeEach(async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
  });

  test("one glance: ride, help, roads today and three tools; no website furniture", async ({ page, api }) => {
    api.rest("GET", "road_reports", () => [1, 2, 3, 4, 5].map(report));
    await page.goto("/road");
    const tab = page.getByTestId("ride-tab-app");
    await expect(tab.getByTestId("start-ride-hero")).toBeVisible();
    await expect(tab.getByTestId("ride-get-help")).toBeVisible();
    await expect(tab.getByRole("link", { name: /Call 112/ })).toHaveAttribute("href", "tel:112");

    const roads = tab.getByTestId("roads-today");
    await expect(roads.getByRole("listitem")).toHaveCount(2);
    await expect(roads).toContainText("3 more on Road conditions");
    await expect(roads.getByRole("button", { name: "Report a problem on the road" })).toBeVisible();

    await expect(tab.getByTestId("ride-tool")).toHaveCount(3);
    await expect(tab.getByText("Chai & Maggi")).toHaveCount(0);
    // The website's jump chips, section paragraphs and footer aren't in the app.
    await expect(page.getByRole("navigation", { name: "On this page" })).toHaveCount(0);
    await expect(page.getByText("Ride safe in the Northeast")).toHaveCount(0);
    await expect(page.locator("footer")).toHaveCount(0);
    await noSideScroll(page);
  });

  test("Get help now opens the SOS sheet", async ({ page }) => {
    await page.goto("/road");
    await page.getByTestId("ride-get-help").click();
    await expect(page.getByRole("dialog", { name: "Get help now" })).toBeVisible();
  });

  test("Riders who need help only shows while someone does", async ({ page, api }) => {
    let list: object[] = [];
    api.rest("GET", "sos_requests", () => list);
    await page.goto("/road");
    await expect(page.getByTestId("start-ride-hero")).toBeVisible();
    await expect(page.getByTestId("ride-need-help")).toHaveCount(0);

    // My own SOS doesn't count.
    list = [{ id: "s0", user_id: RIDER.id, is_active: true, sos_type: "breakdown", lat: 27.5, lng: 92.1, created_at: new Date().toISOString() }];
    await page.reload();
    await expect(page.getByTestId("start-ride-hero")).toBeVisible();
    await expect(page.getByTestId("ride-need-help")).toHaveCount(0);

    list = [{ id: "s1", user_id: "other", is_active: true, sos_type: "breakdown", lat: 27.5, lng: 92.1, created_at: new Date().toISOString() }];
    await page.reload();
    const card = page.getByTestId("ride-need-help");
    await expect(card).toContainText("A rider needs help");
    await card.click();
    await expect(page).toHaveURL(/\/road\/help-nearby$/);
  });

  for (const [label, path, title] of [
    ["Fuel, cash & help", "fuel-help", "Fuel, cash & help"],
    ["Road conditions", "conditions", "Road conditions"],
    ["Before you ride", "before", "Before you ride"],
  ] as const) {
    test(`${label} opens its own screen, and back returns to the tab`, async ({ page }) => {
      await page.goto("/road");
      await page.getByTestId("ride-tool").filter({ hasText: label }).click();
      await expect(page).toHaveURL(new RegExp(`/road/${path}$`));
      await expect(page.getByTestId(`ride-tool-${path}`)).toBeVisible();
      const bar = page.locator("header").first();
      await expect(bar).toContainText(title);
      await noSideScroll(page);
      await bar.getByRole("button", { name: "Back" }).click();
      await expect(page).toHaveURL(/\/road$/);
      await expect(page.getByTestId("ride-tab-app")).toBeVisible();
    });
  }

  test("old section links open the screen that holds them now", async ({ page }) => {
    await page.goto("/road#help-nearby");
    await expect(page).toHaveURL(/\/road\/help-nearby$/);
    await page.goto("/road#fuel-cash");
    await expect(page).toHaveURL(/\/road\/fuel-help$/);
    await page.goto("/road#pit-stops");
    await expect(page).toHaveURL(/\/cafes$/);
    await page.goto("/road/stops");
    await expect(page).toHaveURL(/\/cafes$/);
    await page.goto("/road#sos");
    await expect(page.getByRole("dialog", { name: "Get help now" })).toBeVisible();
  });

  test("an unknown tool goes back to the tab", async ({ page }) => {
    await page.goto("/road/nope");
    await expect(page).toHaveURL(/\/road$/);
  });
});

test.describe("Website Ride page", () => {
  test("keeps its long page, and tool paths go to their section", async ({ page }) => {
    await page.goto("/road");
    await expect(page.getByRole("navigation", { name: "On this page" })).toBeVisible();
    await expect(page.getByTestId("ride-tab-app")).toHaveCount(0);
    await page.goto("/road/conditions");
    await expect(page).toHaveURL(/\/road#conditions$/);
    await page.goto("/road/stops");
    await expect(page).toHaveURL(/\/road#pit-stops$/);
  });
});
