import { test, expect, signIn } from "./fixtures";

/**
 * R1.17: tapping a push opens its page with `?nid=<notification id>`. The page
 * marks that notification read (so the bell count drops) and cleans the
 * address, keeping the rest of the query and the #hash.
 */
const NID = "11111111-2222-4333-8444-555555555555";

test.describe("Push opened from the shade", () => {
  test.beforeEach(async ({ context, api }) => {
    await signIn(context, api);
    api.rest("GET", "notifications", () => []);
    api.rest("PATCH", "notifications", () => []);
  });

  test("marks the notification read and drops nid from the address", async ({ page, api }) => {
    await page.goto(`/notifications?show=unread&nid=${NID}#top`);
    await expect(page).toHaveURL(/\/notifications\?show=unread#top$/);
    await expect.poll(() => api.sent("PATCH", "/rest/v1/notifications").length).toBe(1);
    const call = api.sent("PATCH", "/rest/v1/notifications")[0];
    expect(call.url.searchParams.get("id")).toBe(`eq.${NID}`);
    expect(call.url.searchParams.get("is_read")).toBe("eq.false");
    expect(call.body).toEqual({ is_read: true });
  });

  test("a junk nid is dropped without a write", async ({ page, api }) => {
    await page.goto("/notifications?nid=not-an-id");
    await expect(page).toHaveURL(/\/notifications$/);
    await page.waitForLoadState("networkidle");
    expect(api.sent("PATCH", "/rest/v1/notifications")).toHaveLength(0);
  });
});
