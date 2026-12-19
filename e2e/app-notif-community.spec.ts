import { test, expect, asApp, signIn, RIDER } from "./fixtures";

/**
 * R1.61d: Notifications and Community details in the app. A friend request is
 * answered on its row (Confirm / Delete), rows clear with a swipe (no × on each),
 * titles have no "!", a wrong club link says "Club not found" at once, and the
 * place page's ⋯ sits in the bar, not on the title's line.
 */

const SENDER = "f0000000-0000-4000-8000-0000000000a1";
const REQUEST_ID = "f0000000-0000-4000-8000-0000000000b1";

const note = (id: string, type: string, title: string, actor: string | null) => ({
  id,
  user_id: RIDER.id,
  type,
  title,
  body: type === "friend-request" ? "Asha Bora sent you a friend request" : null,
  link: null,
  is_read: false,
  actor_id: actor,
  created_at: new Date(Date.now() - 5 * 60_000).toISOString(),
});

const NOTES = [
  note("n1", "friend-request", "New friend request!", SENDER),
  note("n2", "post_reply", "Arjun replied to your post", null),
];

test.describe("App notifications (R1.61d)", () => {
  test.beforeEach(async ({ context, api }) => {
    await signIn(context, api);
    api.rest("GET", "notifications", () => NOTES);
    api.rest("HEAD", "notifications", () => ({ status: 200, json: [], headers: { "content-range": "*/2" } }));
    api.rest("PATCH", "notifications", () => ({ status: 200, json: [] }));
    api.rest("DELETE", "notifications", () => ({ status: 204, json: null }));
    api.rest("GET", "friend_requests", ({ url }) =>
      url.searchParams.get("status") === "eq.pending"
        ? [{ id: REQUEST_ID, sender_id: SENDER, receiver_id: RIDER.id, status: "pending", message: null, created_at: new Date().toISOString() }]
        : [],
    );
    api.rest("PATCH", "friend_requests", () => ({ status: 200, json: [] }));
  });

  test("a friend request has Confirm / Delete on its row, and no ! in the title", async ({ page, api }) => {
    await asApp(page);
    await page.goto("/notifications");
    await expect(page.getByText(/New friend request$/)).toBeVisible();
    await expect(page.getByText("New friend request!")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect.poll(() => api.sent("PATCH", "friend_requests").length).toBeGreaterThan(0);
    // Only the request row gets the buttons.
    await expect(page.getByRole("button", { name: "Confirm" })).toHaveCount(1);
  });

  test("no × on rows in the app; a swipe left clears one", async ({ page, api }) => {
    await asApp(page);
    await page.goto("/notifications");
    await expect(page.getByRole("button", { name: /^Delete notification/ })).toHaveCount(0);
    const row = page.getByTestId("swipe-row").filter({ hasText: "Arjun replied" });
    const box = (await row.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width - 20, y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width - 20 - i * 25, y);
    await page.mouse.up();
    await expect(page.getByText("Arjun replied to your post")).toHaveCount(0);
    await expect(page.getByText("Notification cleared")).toBeVisible();
    // Still on the page: the swipe didn't open the notification.
    await expect(page).toHaveURL(/\/notifications/);
    await expect.poll(() => api.sent("DELETE", "notifications").length, { timeout: 8000 }).toBeGreaterThan(0);
  });

  test("Undo brings a cleared row back", async ({ page, api }) => {
    await asApp(page);
    await page.goto("/notifications");
    const row = page.getByTestId("swipe-row").filter({ hasText: "Arjun replied" });
    const box = (await row.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width - 20, y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width - 20 - i * 25, y);
    await page.mouse.up();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText("Arjun replied to your post")).toBeVisible();
    await page.waitForTimeout(4500);
    expect(api.sent("DELETE", "notifications").length).toBe(0);
  });

  test("the website keeps its × buttons", async ({ page }) => {
    await page.goto("/notifications");
    await expect(page.getByRole("button", { name: /^Delete notification/ }).first()).toBeVisible();
    await expect(page.getByTestId("swipe-row")).toHaveCount(0);
  });
});

test("a wrong club link says Club not found at once", async ({ page }) => {
  await page.goto("/community/not-a-club");
  await expect(page.getByText("Club not found")).toBeVisible({ timeout: 3000 });
});

test("/community/clubs opens the Clubs tab", async ({ page }) => {
  await page.goto("/community/clubs");
  await expect(page).toHaveURL(/\/community\?tab=clubs/);
});

test("the place page's ⋯ is in the bar, not on the title line", async ({ page, context, api }) => {
  api.rest("GET", "destinations", ({ url }) =>
    url.searchParams.get("slug") === "eq.mechuka"
      ? [{ id: "d0000000-0000-4000-8000-0000000000b3", slug: "mechuka", name: "Mechuka", location: "Shi Yomi", state: "Arunachal Pradesh", category: "valley", description: "A wide valley.", best_time: "Oct–Apr", duration: null, entry_fee: null, biker_friendly: true, rating: null, review_count: 0, highlights: [], images: ["/images/destinations/mechuka.webp"], image_credits: [], coordinates: null, discovery_status: null, added_by: null, is_featured: false }]
      : [],
  );
  await asApp(page);
  await signIn(context, api);
  await page.goto("/explore/mechuka");
  await expect(page.getByTestId("app-place").getByRole("heading", { level: 1, name: "Mechuka" })).toBeVisible();
  await expect(page.locator("header").first().getByRole("button", { name: "More for Mechuka" })).toBeVisible();
  await expect(page.getByTestId("app-place").getByRole("button", { name: "More for Mechuka" })).toHaveCount(0);
});
