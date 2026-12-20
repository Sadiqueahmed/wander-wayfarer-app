import { test, expect, asApp, signIn } from "./fixtures";

/**
 * N1: Settings → Notifications. Safety is always on; Rides, Community, Your
 * listings and Ride ideas can be switched off; quiet hours (10 pm–7 am to start)
 * make pushes arrive silently. Saving upserts notification_prefs.
 */

test.describe("Notification settings", () => {
  test.beforeEach(async ({ context, api }) => {
    await signIn(context, api);
    api.rest("GET", "notification_prefs", () => []);
    api.rest("POST", "notification_prefs", () => ({ status: 201, json: [] }));
  });

  test("the app: open from the Notifications bar, switch a group off, turn on quiet hours", async ({ page, api }) => {
    await asApp(page);
    api.rest("GET", "notifications", () => []);
    await page.goto("/notifications");
    await page.locator("header").first().getByRole("link", { name: "Notification settings" }).click();
    await expect(page).toHaveURL(/\/me\/notifications$/);
    await expect(page.locator("header").first().getByText("Notification settings")).toBeVisible();

    const s = page.getByTestId("notification-settings");
    await expect(s.getByText("Always", { exact: true })).toBeVisible();
    const community = s.getByRole("switch", { name: "Community" });
    await expect(community).toBeChecked();
    await community.click();
    await expect(community).not.toBeChecked();
    await expect.poll(() => api.sent("POST", "notification_prefs").length).toBeGreaterThan(0);
    expect(api.sent("POST", "notification_prefs").at(-1)!.body).toMatchObject({ community: false, rides: true });

    await s.getByRole("switch", { name: "Quiet hours" }).click();
    await expect(s.locator('input[type="time"]').first()).toHaveValue("22:00");
    await expect(s.locator('input[type="time"]').nth(1)).toHaveValue("07:00");
    await expect.poll(() => (api.sent("POST", "notification_prefs").at(-1)?.body as { quiet_start?: number })?.quiet_start).toBe(1320);
  });

  test("Messages has its own switch (N3b)", async ({ page, api }) => {
    await asApp(page);
    await page.goto("/me/notifications");
    const messages = page.getByTestId("notification-settings").getByRole("switch", { name: "Messages" });
    await expect(messages).toBeChecked();
    await messages.click();
    await expect(messages).not.toBeChecked();
    await expect.poll(() => (api.sent("POST", "notification_prefs").at(-1)?.body as { messages?: boolean })?.messages).toBe(false);
  });

  test("before the Messages column exists, the other switches still save", async ({ page, api }) => {
    api.rest("POST", "notification_prefs", (req) =>
      (req.body as { messages?: boolean })?.messages !== undefined
        ? { status: 400, json: { code: "PGRST204", message: "Could not find the 'messages' column of 'notification_prefs' in the schema cache" } }
        : { status: 201, json: [] },
    );
    await asApp(page);
    await page.goto("/me/notifications");
    const rides = page.getByTestId("notification-settings").getByRole("switch", { name: "Rides and convoys" });
    await rides.click();
    await expect.poll(() => api.sent("POST", "notification_prefs").length).toBeGreaterThanOrEqual(2);
    expect(api.sent("POST", "notification_prefs").at(-1)!.body).toMatchObject({ rides: false });
    expect(api.sent("POST", "notification_prefs").at(-1)!.body).not.toHaveProperty("messages");
    await expect(rides).not.toBeChecked();
  });

  test("the app's settings sheet has a row for it", async ({ page }) => {
    await asApp(page);
    await page.goto("/me");
    await page.locator("header").first().getByRole("button", { name: "Settings and more" }).click();
    await expect(page.getByRole("link", { name: /Notification settings/ })).toHaveAttribute("href", "/me/notifications");
  });

  test("the website: a Settings link on Notifications, and the pane under Me", async ({ page }) => {
    await page.goto("/notifications");
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/me\/notifications$|\/me\?tab=notifications/);
    await expect(page.getByTestId("notification-settings")).toBeVisible();
  });
});
