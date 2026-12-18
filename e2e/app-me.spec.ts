import { test, expect, asApp, signIn, RIDER } from "./fixtures";

/** P11.8 B7: Me in the app (mockup 18-me); the website keeps its tabbed /me. */

const count = (n: number) => () => ({ status: 200, json: [], headers: { "content-range": `*/${n}` } });

test.describe("App Me", () => {
  test.beforeEach(async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    api.rest("GET", "profiles", () => [
      { user_id: RIDER.id, full_name: "Rahul Das", avatar_url: null, banner_url: null, location: "Guwahati" },
    ]);
    api.rest("HEAD", "trips", count(3));
    api.rest("HEAD", "saved_items", count(14));
    api.rest("GET", "trips", () => [
      { id: "t1", title: null, start_location: "Guwahati", end_location: "Tawang", start_date: null, end_date: null, status: "planning", total_distance: 510 },
    ]);
    api.rest("GET", "community_members", () => [
      { club: { id: "c1", name: "Shillong Riders", cover_image_url: null, city: "Shillong", member_count: 40 } },
      { club: { id: "c2", name: "Zero Valley MC", cover_image_url: null, city: "Ziro", member_count: 12 } },
    ]);
    api.rest("GET", "permit_status", () => [
      { id: "p1", state: "Arunachal Pradesh", status: "not_applied", applied_date: null, received_date: null, expiry_date: null, trip_date: null },
    ]);
  });

  test("the hub: name, where you ride from, real counts, rows to each part", async ({ page }) => {
    await page.goto("/me");
    const me = page.getByTestId("app-me");
    await expect(me.getByRole("heading", { level: 1, name: "Rahul Das" })).toBeVisible();
    await expect(me.getByText("Guwahati · Shillong Riders")).toBeVisible();
    await expect(me.getByTestId("me-stat")).toHaveText(["3Trips", "14Saved", "2Clubs"]);
    await expect(me.getByRole("link", { name: /My trips/ })).toContainText("Next:");
    await expect(me.getByRole("link", { name: /Permits & documents/ })).toContainText("1 to apply");
    // No made-up emergency contacts: the row says what SOS really does.
    await expect(me.getByRole("link", { name: /SOS and emergency/ })).toContainText("Alerts riders near you");
    // The gear is on the bar.
    await expect(page.locator("header").first().getByRole("button", { name: "Settings and more" })).toBeVisible();
  });

  test("a row opens its own screen with a back button, and back returns to the hub", async ({ page }) => {
    await page.goto("/me");
    await page.getByTestId("app-me").getByRole("link", { name: /Garage/ }).click();
    await expect(page).toHaveURL(/\/me\/garage$/);
    const bar = page.locator("header").first();
    await expect(bar.getByText("Garage")).toBeVisible();
    await expect(page.getByTestId("me-sections")).toHaveCount(0);
    await bar.getByRole("button", { name: "Back" }).click();
    await expect(page.getByTestId("app-me")).toBeVisible();
  });

  test("old ?tab= links open the right screen", async ({ page }) => {
    await page.goto("/me?tab=friends");
    await expect(page).toHaveURL(/\/me\/friends$/);
    await expect(page.locator("header").first().getByText("Friends")).toBeVisible();
  });
});

test("the website's /me keeps its section tabs", async ({ page, context, api }) => {
  await signIn(context, api);
  await page.goto("/me");
  await expect(page.getByTestId("me-sections")).toBeVisible();
  await expect(page.getByTestId("app-me")).toHaveCount(0);
});
