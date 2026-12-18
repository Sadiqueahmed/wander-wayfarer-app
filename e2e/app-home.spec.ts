import { test, expect, asApp, signIn, RIDER } from "./fixtures";

/**
 * P11.8 B2: Home in the app (02-home, 03-home-guest, v2.1). A photo hero with
 * the next trip (or a nudge to plan one), a road alert line only when a report
 * is on the route, no quick tiles, the bar floating over the photo until you
 * scroll. Guests get the intro, a sign-in card and places by state.
 */

const TRIP = {
  id: "t0000000-0000-4000-8000-0000000000b2",
  title: "Over Sela Pass to Tawang",
  start_location: "Guwahati, Assam",
  end_location: "Tawang, Arunachal Pradesh",
  start_date: "2099-12-20",
  end_date: "2099-12-25",
  status: "planning",
  total_distance: 1010,
};

const PLACES = [
  { id: "p1", slug: "khonoma", name: "Khonoma", state: "Nagaland", category: "village", best_time: null, description: null, images: ["/images/destinations/khonoma.webp"], image_credits: [] },
  { id: "p2", slug: "mechuka", name: "Mechuka", state: "Arunachal Pradesh", category: "valley", best_time: null, description: null, images: ["/images/destinations/mechuka.webp"], image_credits: [] },
  { id: "p3", slug: "tsomgo", name: "Tsomgo Lake", state: "Sikkim", category: "lake", best_time: null, description: null, images: ["/images/destinations/tsomgo.webp"], image_credits: [] },
];

test.describe("App Home", () => {
  test("signed in with a trip: greeting, trip on the photo, Open trip, no quick tiles or alert", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "profiles", () => [{ user_id: RIDER.id, full_name: "Test Rider", avatar_url: null }]);
    api.rest("GET", "trips", () => [TRIP]);
    await asApp(page);
    await page.goto("/");

    await expect(page.getByTestId("home-greeting")).toContainText("Test");
    const trip = page.getByTestId("home-trip");
    await expect(trip.getByRole("heading", { level: 1, name: "Over Sela Pass to Tawang" })).toBeVisible();
    await expect(trip).toContainText("Guwahati to Tawang");
    await expect(trip).toContainText("1,010 km");
    await expect(trip).toContainText(/Next trip · in \d+ days/);
    await expect(trip.getByRole("link", { name: "Open trip" })).toHaveAttribute("href", `/plan?trip=${TRIP.id}`);
    // v2.1: no quick tiles, no SOS tile, and no alert line when nothing is reported.
    await expect(page.getByRole("navigation", { name: "Quick links" })).toHaveCount(0);
    await expect(page.getByTestId("home-trip-alert")).toHaveCount(0);
  });

  test("a road report on the route shows as one line in the trip block", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "trips", () => [TRIP]);
    api.rest("GET", "road_reports", () => [
      { id: "r1", route_name: "Landslide near Sela Pass", location: "Tawang road", description: null, severity: "high", report_type: "landslide", created_at: new Date().toISOString() },
    ]);
    await asApp(page);
    await page.goto("/");
    const alert = page.getByTestId("home-trip-alert");
    await expect(alert).toContainText("Landslide near Sela Pass");
    await expect(alert).toContainText("High");
    await expect(alert).toHaveAttribute("href", "/road");
  });

  test("signed in with no trip: a nudge to plan one", async ({ page, context, api }) => {
    await signIn(context, api);
    await asApp(page);
    await page.goto("/");
    const none = page.getByTestId("home-no-trip");
    await expect(none.getByRole("heading", { level: 1, name: "Where are you riding next?" })).toBeVisible();
    await expect(none.getByRole("link", { name: "Plan a trip" })).toHaveAttribute("href", "/plan");
  });

  test("the bar floats over the photo, then turns solid when you scroll", async ({ page, context, api }) => {
    await signIn(context, api);
    await asApp(page);
    await page.goto("/");
    const bar = page.locator("header").first();
    await expect(bar).toHaveAttribute("data-over-photo", "true");
    await expect(page.getByTestId("app-home-hero")).toBeVisible();
    await page.mouse.wheel(0, 600);
    await expect(bar).not.toHaveAttribute("data-over-photo", "true");
  });

  test("guest: intro on the photo, Sign in, the sign-in card, places by state", async ({ page, api }) => {
    api.rest("GET", "destinations", () => PLACES);
    await asApp(page);
    await page.addInitScript(() => localStorage.setItem("rl_welcome_seen", "1"));
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: "Ride the Northeast" })).toBeVisible();
    await expect(page.locator("header").first().getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(page.getByTestId("home-guest-signin")).toHaveAttribute("href", "/auth?redirect=%2F");

    const love = page.getByTestId("places-riders-love");
    await expect(love.getByTestId("app-photo-card")).toHaveCount(3);
    await love.getByRole("button", { name: "Nagaland" }).click();
    await expect(love.getByTestId("app-photo-card")).toHaveCount(1);
    await expect(love.getByTestId("app-photo-card")).toContainText("Khonoma");
  });

  test("the website's Home is unchanged", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("app-home-hero")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "The roads most people never take." })).toBeVisible();
  });
});
