import { test, expect, asApp, signIn } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * P11.8 A2b: the app's building blocks. Dialogs slide up as bottom sheets,
 * pull to refresh at the top of a screen, and grouped rows in Settings.
 * The website keeps its centred dialogs and has no pull to refresh.
 */

const openReport = async (page: Page, app = false) => {
  await page.goto("/road");
  // The app's Ride tab reports from its Roads today card (R1.58).
  await page.getByRole("button", { name: app ? "Report a problem on the road" : "Report a road issue" }).click();
  return page.getByRole("dialog", { name: /Report a Road Issue/i });
};

/** A finger drag straight down from y0 to y1 at x, as touch events (the app has no mouse). */
async function drag(page: Page, x: number, y0: number, y1: number) {
  await page.evaluate(
    async ([x, y0, y1]) => {
      const target = document.elementFromPoint(x, y0) ?? document.body;
      const touch = (y: number) => new Touch({ identifier: 1, target, clientX: x, clientY: y });
      const fire = (type: string, y: number, list = true) =>
        target.dispatchEvent(
          new TouchEvent(type, { bubbles: true, cancelable: true, touches: list ? [touch(y)] : [], changedTouches: [touch(y)] }),
        );
      fire("touchstart", y0);
      for (let i = 1; i <= 10; i++) {
        fire("touchmove", y0 + ((y1 - y0) * i) / 10);
        await new Promise((r) => setTimeout(r, 16));
      }
      fire("touchend", y1, false);
    },
    [x, y0, y1] as const,
  );
}

test.describe("App building blocks", () => {
  test("a dialog slides up from the bottom as a full-width sheet", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    const dialog = await openReport(page, true);
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveClass(/app-sheet/);
    const vp = page.viewportSize()!;
    await expect
      .poll(async () => {
        const b = (await dialog.boundingBox())!;
        return [Math.round(b.x), Math.round(b.width), Math.round(b.y + b.height)];
      })
      .toEqual([0, vp.width, vp.height]);
  });

  test("the website keeps its centred dialog", async ({ page }) => {
    const dialog = await openReport(page);
    await expect(dialog).toBeVisible();
    const vp = page.viewportSize()!;
    const b = (await dialog.boundingBox())!;
    expect(b.y + b.height).toBeLessThan(vp.height - 8);
  });

  test("pulling down at the top of a screen loads it again", async ({ page, api, context }) => {
    test.skip(test.info().project.name !== "phone", "touch only");
    await asApp(page);
    await signIn(context, api);
    // Explore's list (the full map never pulls to refresh). The pull starts on the list, below the sheet's title:
    // the map strip pans the map, and the title drags the sheet (R1.52).
    await page.goto("/explore");
    await expect(page.locator("header").first().getByRole("heading", { level: 1, name: "Explore" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const before = api.sent("GET", "").length;
    await drag(page, 190, 620, 840);
    await expect(page.getByTestId("pull-to-refresh")).toHaveAttribute("aria-hidden", "false");
    await expect.poll(() => api.sent("GET", "").length).toBeGreaterThan(before);
  });

  test("a short pull does nothing", async ({ page, api, context }) => {
    test.skip(test.info().project.name !== "phone", "touch only");
    await asApp(page);
    await signIn(context, api);
    // Explore's list, pulled from below the sheet's title.
    await page.goto("/explore");
    await page.waitForLoadState("networkidle");
    const before = api.sent("GET", "").length;
    await drag(page, 190, 620, 680);
    await page.waitForTimeout(500);
    expect(api.sent("GET", "").length).toBe(before);
  });

  test("Settings shows grouped rows", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/me");
    await page.getByRole("button", { name: "Settings and more" }).click();
    const sheet = page.getByRole("dialog", { name: "Settings and more" });
    await expect(sheet.getByRole("heading", { name: "Ride and plan" })).toBeVisible();
    await expect(sheet.getByRole("heading", { name: "About" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Permits" })).toBeVisible();
  });
});
