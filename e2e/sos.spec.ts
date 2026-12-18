import { test, expect, toast, signIn, RIDER } from "./fixtures";
import type { Page } from "@playwright/test";

const SOS_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";

async function openSos(page: Page) {
  await page.goto("/road");
  await page.getByRole("button", { name: "SOS: get emergency help" }).filter({ visible: true }).first().click();
  const sheet = page.getByRole("dialog", { name: "Get help now" });
  await expect(sheet).toBeVisible();
  return sheet;
}

test.describe("SOS", () => {
  test("a signed-in rider sends an SOS with their location and it goes live", async ({ page, context, api }) => {
    await signIn(context, api);
    let active: Record<string, unknown> | null = null;
    api.rest("GET", "sos_requests", () => (active ? [active] : []));
    api.rest("POST", "sos_requests", ({ body }) => {
      active = {
        ...(body as object),
        id: SOS_ID,
        is_active: true,
        responder_id: null,
        created_at: new Date().toISOString(),
        resolved_at: null,
      };
      return { status: 201, json: { id: SOS_ID } };
    });
    api.fn("send-sos-push", () => ({ sent: 0 }));

    const sheet = await openSos(page);
    await sheet.getByRole("button", { name: "Breakdown" }).click();
    await expect(sheet.getByRole("button", { name: "Breakdown" })).toHaveAttribute("aria-pressed", "true");
    await sheet.getByLabel("Details for responders (optional)").fill("Chain snapped below Sela, 2 km after the lake.");
    await sheet.getByRole("button", { name: "Send SOS" }).click();

    await expect(sheet.getByText("Your SOS is live")).toBeVisible();
    const [insert] = api.sent("POST", "/rest/v1/sos_requests");
    expect(insert.body).toMatchObject({
      user_id: RIDER.id,
      sos_type: "breakdown",
      message: "Chain snapped below Sela, 2 km after the lake.",
    });
    // The location from the device, not a default.
    const { lat, lng } = insert.body as { lat: number; lng: number };
    expect(lat).toBeCloseTo(27.586, 3);
    expect(lng).toBeCloseTo(91.859, 3);
    await expect.poll(() => api.sent("POST", "/functions/v1/send-sos-push").length).toBe(1);
    expect(api.sent("POST", "/functions/v1/send-sos-push")[0].body).toEqual({ sos_id: SOS_ID });
  });

  test("when the SOS can't be saved, the rider is told to call 112", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "sos_requests", () => []);
    api.rest("POST", "sos_requests", () => ({ status: 500, json: { code: "XX000", message: "database unavailable" } }));

    const sheet = await openSos(page);
    await sheet.getByRole("button", { name: "Send SOS" }).click();

    await expect(toast(page, "Your SOS didn't send. Call 112, or text your location.")).toBeVisible();
    await expect(sheet.getByText("Your SOS is live")).toBeHidden();
    expect(api.sent("POST", "/functions/v1/send-sos-push")).toHaveLength(0);
  });

  test("signed out, the rider can still call 112 and is asked to sign in for alerts", async ({ page }) => {
    const sheet = await openSos(page);
    await expect(sheet.getByRole("link", { name: "Sign in to use SOS alerts" })).toBeVisible();
    await expect(sheet.locator('a[href="tel:112"]').first()).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Send SOS" })).toHaveCount(0);
  });
});

test.describe("Where you are, for the 112 operator (P11.8 B5c)", () => {
  test("SOS opened from the button shows your coordinates and how accurate they are; Copy copies them", async ({ page, context }) => {
    await context.grantPermissions(["geolocation", "clipboard-read", "clipboard-write"]);
    const sheet = await openSos(page);
    const where = sheet.getByTestId("sos-where");
    await expect(where).toContainText("27.58600, 91.85900");
    await expect(where).toContainText(/accurate to \d+ m|rough, within about/);
    await where.getByRole("button", { name: "Copy location" }).click();
    await expect(toast(page, "Location copied.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("27.58600, 91.85900");
  });

  test("the panel on /road waits for a tap before asking for your location", async ({ page }) => {
    await page.goto("/road");
    const where = page.getByTestId("sos-where").first();
    await expect(where.getByRole("button", { name: "Show my location" })).toBeVisible();
    await where.getByRole("button", { name: "Show my location" }).click();
    await expect(where).toContainText("27.58600, 91.85900");
  });
});

test("Ride Mode on a phone keeps SOS and Call 112 pinned at the bottom", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Pinned on phones only.");
  await page.goto("/road/ride");
  const bar = page.getByTestId("ride-emergency");
  await expect(bar.getByRole("link", { name: "Call 112" })).toHaveAttribute("href", "tel:112");
  await page.mouse.wheel(0, 3000);
  await expect(bar.getByRole("button", { name: "SOS" })).toBeInViewport();
  const box = await bar.boundingBox();
  const vh = page.viewportSize()!.height;
  expect(box!.y + box!.height).toBeGreaterThan(vh - 2);
});

test("SOS from Ride Mode uses the location Ride Mode already has (no second watch to wait on)", async ({ page }) => {
  await page.goto("/road/ride");
  await expect(page.getByText(/Following you/)).toBeVisible();
  await page.getByTestId("ride-emergency").getByRole("button", { name: "SOS" }).click();
  const sheet = page.getByRole("dialog", { name: "Get help now" });
  await expect(sheet.getByTestId("sos-where")).toContainText("27.58600, 91.85900");
});
