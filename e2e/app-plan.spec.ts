import { test, expect, toast, asApp, signIn, RIDER } from "./fixtures";

/** P11.8 B5a: Plan in the app (mockup 10-plan); the website's planner is unchanged. */

const TRIP_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

test.describe("App Plan", () => {
  // The app is sign-in-first (B1b).
  test.beforeEach(async ({ page, context, api, isMobile }) => {
    test.skip(!isMobile, "The app is a phone.");
    await asApp(page);
    await signIn(context, api);
    api.rest("GET", "trips", () => []);
  });

  test("map edge to edge, its own buttons, the trip and its tiles in the sheet", async ({ page }) => {
    await page.goto("/plan?template=tawang-sela");
    const head = page.getByTestId("app-plan-head");
    await expect(head.getByRole("heading", { level: 1, name: "Over Sela Pass to Tawang" })).toBeVisible();
    await expect(head.getByTestId("plan-tile").first()).toContainText("km");
    // No app bar and no tabs: the screen floats its own back, co-pilot and tools.
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Co-pilot" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Trip tools" })).toBeVisible();
    // The website's map toolbar row is gone.
    await expect(page.getByText("Biker", { exact: true })).toBeHidden();
  });

  test("+ Stop adds an empty stop in Route; the trip saves itself as a Draft", async ({ page, api }) => {
    let saved: Record<string, unknown> | null = null;
    api.rest("GET", "trips", () => (saved ? [saved] : []));
    api.rest("POST", "trips", ({ body }) => {
      saved = { ...(body as object), id: TRIP_ID, user_id: RIDER.id, created_at: "2026-11-17T00:00:00Z", updated_at: "2026-11-17T00:00:00Z" };
      return { status: 201, json: saved };
    });
    api.rest("PATCH", "trips", ({ body }) => ({ json: { ...saved, ...(body as object) } }));

    await page.goto("/plan?template=tawang-sela");
    const bar = page.getByTestId("app-plan-bar");
    const before = await page.getByRole("button", { name: "Remove stop" }).count();
    await bar.getByRole("button", { name: "Stop" }).click();
    await expect.poll(() => page.getByRole("button", { name: "Remove stop" }).count()).toBeGreaterThan(before);

    // Plan never forgets: both ends are on the map, so it's already a Draft trip.
    await expect(bar.getByRole("button", { name: "Update trip" })).toBeVisible({ timeout: 10_000 });
    expect((api.sent("POST", "/rest/v1/trips")[0].body as { status: string }).status).toBe("draft");
    await bar.getByRole("button", { name: "Update trip" }).click();
    await expect(toast(page, "Trip Updated!")).toBeVisible();
  });

  test("an empty planner asks for a start and a destination; Save waits for a route", async ({ page }) => {
    await page.goto("/plan");
    await expect(page.getByTestId("app-plan-head")).toContainText("Add a start and a destination");
    await expect(page.getByTestId("plan-tile")).toHaveCount(0);
    await expect(page.getByTestId("app-plan-bar").getByRole("button", { name: "Stop" })).toHaveCount(0);
    await expect(page.getByTestId("app-plan-bar").getByRole("button", { name: "Save trip" })).toBeDisabled();
  });
});

test("the website's phone planner keeps its header buttons", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.goto("/plan?template=tawang-sela");
  await expect(page.getByTestId("app-plan")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Trip tools" })).toBeVisible();
});
