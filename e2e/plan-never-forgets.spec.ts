import { test, expect, signIn, RIDER } from "./fixtures";

/**
 * Plan never forgets (2026-12-21). The owner planned a trip, opened the permit
 * link, came back, and Plan was empty. Now the plan is a Draft trip in the
 * account (and a copy on the phone), the address names it, and pages opened
 * from Plan have "Back to your trip".
 */

const TRIP_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const TITLE = "Over Sela Pass to Tawang";

const heading = (page: import("@playwright/test").Page) =>
  page.getByRole("heading", { level: 1, name: TITLE }).filter({ visible: true }).first();

/** A route-named trip: "Guwahati to Kohima" (the title comes from the ends). */
const routeHeading = (page: import("@playwright/test").Page) =>
  page.getByRole("heading", { level: 1, name: /Guwahati to Kohima/ }).filter({ visible: true }).first();

test.describe("Plan never forgets", () => {
  // The owner's own test: Guwahati to Kohima needs Nagaland's ILP.
  const KOHIMA = "/plan?from=Guwahati&fromLat=26.14450&fromLng=91.73620&to=Kohima%2C%20Nagaland&toLat=25.67470&toLng=94.11000&start=2027-01-10&end=2027-01-14";

  test("signed in: the plan saves itself, and Back from Permits opens it again", async ({ page, context, api }) => {
    await signIn(context, api);
    let saved: Record<string, unknown> | null = null;
    api.rest("GET", "trips", () => (saved ? [saved] : []));
    api.rest("POST", "trips", ({ body }) => {
      saved = { ...(body as object), id: TRIP_ID, user_id: RIDER.id, created_at: "2026-12-21T00:00:00Z", updated_at: "2026-12-21T00:00:00Z" };
      return { status: 201, json: saved };
    });
    api.rest("PATCH", "trips", ({ body }) => {
      saved = { ...saved, ...(body as object) };
      return { json: saved };
    });

    await page.goto(KOHIMA);
    await expect(routeHeading(page)).toBeVisible();
    // Both ends are on the map: it becomes a Draft trip without pressing Save.
    await expect.poll(() => api.sent("POST", "/rest/v1/trips").length, { timeout: 10_000 }).toBe(1);
    expect((api.sent("POST", "/rest/v1/trips")[0].body as { status: string }).status).toBe("planned"); // T0.2: both ends, a route and dates make it planned
    await expect(page).toHaveURL(new RegExp(`/plan\\?trip=${TRIP_ID}$`));

    // Trip tools → the permit link → Permits, with the way back.
    await page.getByRole("button", { name: "Trip tools" }).filter({ visible: true }).first().click();
    await page.getByRole("link", { name: "What to apply for and how" }).click();
    await expect(page).toHaveURL(/\/permits/);
    await page.getByTestId("back-to-trip").getByRole("button", { name: "Back to your trip" }).click();

    await expect(page).toHaveURL(new RegExp(`/plan\\?trip=${TRIP_ID}$`));
    await expect(routeHeading(page)).toBeVisible();
    // Dates came back too.
    expect((saved as unknown as { start_date: string }).start_date).toBe("2027-01-10");
    // Reopened, not saved again as a second trip.
    expect(api.sent("POST", "/rest/v1/trips")).toHaveLength(1);
  });

  test("signed in: plain Plan reopens the trip you were on", async ({ page, context, api }) => {
    await signIn(context, api);
    let saved: Record<string, unknown> | null = null;
    api.rest("GET", "trips", () => (saved ? [saved] : []));
    api.rest("POST", "trips", ({ body }) => {
      saved = { ...(body as object), id: TRIP_ID, user_id: RIDER.id, created_at: "2026-12-21T00:00:00Z", updated_at: "2026-12-21T00:00:00Z" };
      return { status: 201, json: saved };
    });
    api.rest("PATCH", "trips", ({ body }) => ({ json: { ...saved, ...(body as object) } }));

    await page.goto("/plan?template=tawang-sela");
    await expect(page).toHaveURL(new RegExp(`trip=${TRIP_ID}`), { timeout: 10_000 });

    await page.goto("/explore");
    await page.goto("/plan");
    await expect(page).toHaveURL(new RegExp(`/plan\\?trip=${TRIP_ID}$`));
    await expect(heading(page)).toBeVisible();
  });

  test("signed in: reopening a saved trip reuses its route: no directions call, no save", async ({ page, context, api }) => {
    await signIn(context, api);
    let saved: Record<string, unknown> | null = null;
    api.rest("GET", "trips", () => (saved ? [saved] : []));
    api.rest("POST", "trips", ({ body }) => {
      saved = { ...(body as object), id: TRIP_ID, user_id: RIDER.id, created_at: "2026-12-21T00:00:00Z", updated_at: "2026-12-21T00:00:00Z" };
      return { status: 201, json: saved };
    });
    api.rest("PATCH", "trips", ({ body }) => {
      saved = { ...saved, ...(body as object) };
      return { json: saved };
    });
    let directions = 0;
    page.on("request", (r) => {
      if (r.url().includes("api.mapbox.com/directions/")) directions++;
    });

    await page.goto(KOHIMA);
    await expect(page).toHaveURL(new RegExp(`/plan\\?trip=${TRIP_ID}$`), { timeout: 10_000 });
    await expect.poll(() => (saved?.trip_data as { routeData?: { stopsKey?: string } } | undefined)?.routeData?.stopsKey ?? "").not.toBe("");
    expect(directions).toBeGreaterThan(0);

    // Away and back, as from the trip page's Edit route.
    await page.goto("/explore");
    directions = 0;
    const patches = api.sent("PATCH", "/rest/v1/trips").length;
    await page.goto(`/plan?trip=${TRIP_ID}`);
    await expect(routeHeading(page)).toBeVisible();
    await page.waitForTimeout(4_500); // past the 600 ms route debounce and the 3 s auto-save
    expect(directions).toBe(0);
    expect(api.sent("PATCH", "/rest/v1/trips")).toHaveLength(patches);
  });

  test("signed in: New trip keeps the old one, and Open brings it back", async ({ page, context, api }) => {
    await signIn(context, api);
    let saved: Record<string, unknown> | null = null;
    api.rest("GET", "trips", () => (saved ? [saved] : []));
    api.rest("POST", "trips", ({ body }) => {
      saved = { ...(body as object), id: TRIP_ID, user_id: RIDER.id, created_at: "2026-12-21T00:00:00Z", updated_at: "2026-12-21T00:00:00Z" };
      return { status: 201, json: saved };
    });
    api.rest("PATCH", "trips", ({ body }) => {
      saved = { ...saved, ...(body as object) };
      return { json: saved };
    });

    await page.goto(KOHIMA);
    await expect(page).toHaveURL(new RegExp(`/plan\\?trip=${TRIP_ID}$`), { timeout: 10_000 });

    // New trip lives in Trip tools; the sheet closes so the empty Plan shows.
    await page.getByRole("button", { name: "Trip tools" }).filter({ visible: true }).first().click();
    await page.getByTestId("plan-new-trip").click();
    await expect(page.getByTestId("plan-new-trip")).toBeHidden();
    await expect(page).toHaveURL(/\/plan$/);
    await expect(page.getByRole("heading", { level: 1, name: "Untitled trip" }).filter({ visible: true }).first()).toBeVisible();
    // The route list is empty too, not the old stops.
    await expect(page.getByText("Guwahati", { exact: true }).filter({ visible: true })).toHaveCount(0);
    // Kept, not deleted.
    expect(api.sent("DELETE", "/rest/v1/trips")).toHaveLength(0);

    const toast = page.getByText("Guwahati to Kohima is kept in your trips");
    await expect(toast).toBeVisible();
    await page.getByRole("button", { name: "Open", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/plan\\?trip=${TRIP_ID}$`));
    await expect(routeHeading(page)).toBeVisible();
    expect(api.sent("POST", "/rest/v1/trips")).toHaveLength(1);
  });

  test("signed out: the plan waits on this device", async ({ page }) => {
    await page.goto("/plan?template=tawang-sela");
    await expect(heading(page)).toBeVisible();
    await page.goto("/permits");
    // Opened without the planner's link: no bar.
    await expect(page.getByTestId("back-to-trip")).toHaveCount(0);
    await page.goto("/plan");
    await expect(heading(page)).toBeVisible();
  });
});
