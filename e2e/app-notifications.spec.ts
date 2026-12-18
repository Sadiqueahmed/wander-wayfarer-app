import { test, expect, asApp, signIn, RIDER } from "./fixtures";

/**
 * P11.8 B7a: notifications in the app (04-notifications): a large title,
 * "Mark all read" on the bar, All / Unread, and open rows grouped by day.
 * The website keeps its boxed list.
 */

const note = (id: string, title: string, read: boolean, minutesAgo: number) => ({
  id,
  user_id: RIDER.id,
  type: "post_reply",
  title,
  body: null,
  link: "/community",
  is_read: read,
  actor_id: null,
  created_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
});

const NOTES = [note("n1", "Arjun replied to your post", false, 12), note("n2", "Meera accepted your friend request", true, 60 * 30)];

test.describe("App notifications", () => {
  test.beforeEach(async ({ context, api }) => {
    await signIn(context, api);
    api.rest("GET", "notifications", () => NOTES);
    api.rest("HEAD", "notifications", () => ({ status: 200, json: [], headers: { "content-range": "*/1" } }));
    api.rest("PATCH", "notifications", () => ({ status: 200, json: [] }));
  });

  test("large title, Mark all read on the bar, open rows", async ({ page, api }) => {
    await asApp(page);
    await page.goto("/notifications");
    await expect(page.getByTestId("app-notifications").getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
    await expect(page.getByText("Arjun replied to your post")).toBeVisible();
    await expect(page.getByText("Meera accepted your friend request")).toBeVisible();
    const mark = page.locator("header").first().getByRole("button", { name: "Mark all read" });
    await expect(mark).toBeVisible();
    await mark.click();
    await expect.poll(() => api.sent("PATCH", "notifications").length).toBeGreaterThan(0);
  });

  test("the website keeps its page header", async ({ page }) => {
    await page.goto("/notifications");
    await expect(page.getByTestId("app-notifications")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
  });
});
