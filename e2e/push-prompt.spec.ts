import { test, expect, signIn } from "./fixtures";

/**
 * R1.12: we never ask for notification permission on page load. A rider turns
 * push on from the card on the notifications page (and in the bell).
 * The browser's permission is stubbed so we can count the asks.
 */
const stubPermission = (answer: NotificationPermission) => `
  window.__asks = 0;
  Object.defineProperty(Notification, "permission", { get: () => window.__perm ?? "default", configurable: true });
  Notification.requestPermission = async () => { window.__asks++; window.__perm = "${answer}"; return "${answer}"; };
`;

test.describe("Push prompt", () => {
  test.beforeEach(async ({ context, api }) => {
    await signIn(context, api);
    api.rest("GET", "notifications", () => []);
    api.rest("GET", "community_posts", () => []);
    api.rest("GET", "stories", () => []);
  });

  test("no permission prompt on page load", async ({ page }) => {
    await page.addInitScript(stubPermission("granted"));
    await page.goto("/community");
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => (window as unknown as { __asks: number }).__asks)).toBe(0);
  });

  test("the card asks only when tapped, and says so when blocked", async ({ page }, info) => {
    await page.addInitScript(stubPermission("denied"));
    await page.goto("/notifications");

    const card = page.getByRole("region", { name: "Notifications on this device" });
    await expect(card.getByText("Get notified when Ridgeloom is closed")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __asks: number }).__asks)).toBe(0);
    await page.screenshot({ path: info.outputPath("push-card.png") });

    await card.getByRole("button", { name: "Turn on" }).click();
    await expect(card.getByText("Notifications are blocked")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __asks: number }).__asks)).toBe(1);

    await card.getByRole("button", { name: "Not now" }).click();
    await expect(card).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("region", { name: "Notifications on this device" })).toHaveCount(0);
  });
});
