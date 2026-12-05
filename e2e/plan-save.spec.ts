import { test, expect, toast, signIn, RIDER } from "./fixtures";

const TRIP_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

// Desktop shows a "Save" text button; phones an icon button labelled "Save trip".
const saveButton = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: /^(save|save trip)$/i }).filter({ visible: true }).first();

test.describe("Plan and save a trip", () => {
  test("a signed-in rider saves a trip from a template", async ({ page, context, api }) => {
    await signIn(context, api);
    let saved: Record<string, unknown> | null = null;
    api.rest("GET", "trips", () => (saved ? [saved] : []));
    api.rest("POST", "trips", ({ body }) => {
      saved = { ...(body as object), id: TRIP_ID, user_id: RIDER.id, created_at: "2026-11-17T00:00:00Z", updated_at: "2026-11-17T00:00:00Z" };
      return { status: 201, json: saved };
    });
    api.rest("PATCH", "trips", ({ body }) => ({ json: { ...saved, ...(body as object) } }));

    await page.goto("/plan?template=tawang-sela");
    const save = saveButton(page);
    await expect(save).toBeEnabled();
    await save.click();

    await expect(toast(page, "Trip Saved!")).toBeVisible();
    const [insert] = api.sent("POST", "/rest/v1/trips");
    expect(insert.body).toMatchObject({ title: "Over Sela Pass to Tawang", status: "draft", is_public: false });
    const stops = (insert.body as { trip_data: { waypoints: { name: string }[] } }).trip_data.waypoints.map((w) => w.name);
    expect(stops).toEqual(["Guwahati", "Bhalukpong", "Dirang", "Tawang", "Bomdila", "Guwahati"]);
    // Saved trips update in place from now on.
    await expect(page.getByRole("button", { name: /^(update|update trip)$/i }).filter({ visible: true }).first()).toBeVisible();
  });

  test("desktop: 'Your location' is the first suggestion in the start box", async ({ page, isMobile }) => {
    test.skip(isMobile, "Phones show it in the full-screen search.");
    await page.goto("/plan");
    const from = page.getByPlaceholder("Where from?").filter({ visible: true }).first();
    await from.click();
    const mine = page.getByRole("option", { name: /your location/i });
    await expect(mine).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(mine).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    // Playwright's GPS is Tawang; the start box becomes the filled stop and the list closes.
    await expect(page.getByRole("button", { name: /my location\. tap to change/i })).toBeVisible();
    await expect(mine).toBeHidden();
    // The destination box has no such row.
    await page.getByPlaceholder("Where to?").filter({ visible: true }).first().click();
    await expect(page.getByRole("option", { name: /your location/i })).toHaveCount(0);
  });

  test("a signed-out rider is sent to sign in, then back to the planner", async ({ page, api }) => {
    await page.goto("/plan?template=tawang-sela");
    const save = page.getByRole("button", { name: "Sign in to save" }).filter({ visible: true }).first();
    await expect(save).toBeEnabled();
    await save.click();

    await expect(page).toHaveURL(/\/auth\?redirect=%2Fplan/);
    expect(api.sent("POST", "/rest/v1/trips")).toHaveLength(0);
  });

  test("any place can be dragged, start and end too, and the route reversed", async ({ page }) => {
    await page.goto("/plan?template=tawang-sela");
    // Placed rows read "<name>. Tap to change this stop", top to bottom.
    const names = () =>
      page
        .getByRole("button", { name: /\. tap to change this stop$/i })
        .filter({ visible: true })
        .evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") ?? "").split(".")[0]));
    await expect.poll(names).toEqual(["Guwahati", "Bhalukpong", "Dirang", "Tawang", "Bomdila", "Guwahati"]);

    // Keyboard drag: the start moves down one, so Bhalukpong becomes the start.
    const grip = page.getByLabel("Drag to reorder start").filter({ visible: true }).first();
    await grip.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Space");
    await expect.poll(names).toEqual(["Bhalukpong", "Guwahati", "Dirang", "Tawang", "Bomdila", "Guwahati"]);

    await page.getByRole("button", { name: "Reverse route" }).filter({ visible: true }).first().click();
    await expect.poll(names).toEqual(["Guwahati", "Bomdila", "Tawang", "Dirang", "Guwahati", "Bhalukpong"]);
  });
});
