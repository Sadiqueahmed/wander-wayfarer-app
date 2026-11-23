import { test, expect, toast, signIn, RIDER } from "./fixtures";

/** Community redesign slice c: road updates, "Still true / Changed", and the refreshed post card. */

const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

const post = (over: Record<string, unknown> = {}) => ({
  id: "eeeeeeee-eeee-4eee-8eee-000000000001",
  user_id: OTHER,
  content: "Clear this morning till the lake. Ride slow on the shaded bends.",
  location: null,
  tags: [],
  community_id: null,
  community: null,
  post_type: "road_update",
  road_place: "Sela Pass",
  road_status: "caution",
  road_flags: ["black_ice", "carry_chains"],
  share_count: 0,
  created_at: hoursAgo(2),
  updated_at: hoursAgo(2),
  post_images: [],
  post_likes: [],
  post_comments: [],
  ...over,
});

test.describe("Road updates", () => {
  test("a rider posts a road update", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("POST", "community_posts", ({ body }) => ({ status: 201, json: { ...(body as object), id: "eeeeeeee-eeee-4eee-8eee-000000000009" } }));
    await page.goto("/community");

    await page.getByRole("button", { name: "Road update" }).click();
    const dialog = page.getByRole("dialog", { name: "Road update" });
    await dialog.getByRole("button", { name: "Post road update" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Say which road or pass.");

    await dialog.getByLabel("Which road or pass?").fill("Sela Pass");
    await dialog.getByRole("radio", { name: "Open, take care" }).click();
    await dialog.getByRole("button", { name: "Black ice" }).click();
    await dialog.getByRole("button", { name: "Carry chains" }).click();
    await dialog.getByLabel("What should riders behind you know?").fill("Black ice after Jang, Army is sanding the top.");
    await dialog.getByRole("button", { name: "Post road update" }).click();

    await expect(toast(page, "Road update posted")).toBeVisible();
    await expect(dialog).toBeHidden();
    const [insert] = api.sent("POST", "/rest/v1/community_posts");
    expect(insert.body).toMatchObject({
      user_id: RIDER.id,
      content: "Black ice after Jang, Army is sanding the top.",
      post_type: "road_update",
      road_place: "Sela Pass",
      road_status: "caution",
      road_flags: ["black_ice", "carry_chains"],
    });
  });

  test("another rider says it's still true", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "community_posts", () => [post()]);
    api.rest("GET", "road_update_votes", () => [{ user_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", vote: "still_true", created_at: hoursAgo(1) }]);
    api.rest("POST", "road_update_votes", () => ({ status: 201, json: null }));
    await page.goto("/community");

    const card = page.getByRole("article", { name: "Road update: Sela Pass" });
    await expect(card.getByRole("heading", { name: "Sela Pass" })).toBeVisible();
    await expect(card.getByRole("list", { name: "Conditions" })).toContainText("Black ice");
    await expect(card.getByRole("list", { name: "Conditions" })).toContainText("Open, take care");
    await expect(card).toContainText("1h ago");
    await expect(card).toContainText("1 rider confirmed it since");
    // Fresh (under 6 h): the dot breathes.
    await expect(card.locator("[data-live]")).toHaveCount(1);

    await card.getByRole("button", { name: "Still true" }).click();
    await expect(toast(page, "Thanks. Riders behind you will see it's still true.")).toBeVisible();
    const [vote] = api.sent("POST", "/rest/v1/road_update_votes");
    expect(vote.body).toEqual({ post_id: post().id, vote: "still_true" });
  });

  test("a newer Changed warns riders, and the author can't vote on their own", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "community_posts", () => [post({ user_id: RIDER.id })]);
    api.rest("GET", "road_update_votes", () => [{ user_id: OTHER, vote: "changed", created_at: hoursAgo(1) }]);
    await page.goto("/community");

    const card = page.getByRole("article", { name: "Road update: Sela Pass" });
    await expect(card).toContainText("Riders say it changed");
    // Not fresh any more: the dot stays still.
    await expect(card.locator("[data-live]")).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Still true" })).toHaveCount(0);
  });

  test("plain posts show the club chip and a saved state", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "community_posts", () => [
      post({
        post_type: "standard",
        road_place: null,
        road_status: null,
        road_flags: [],
        content: "Three-tier falls after the monsoon.",
        location: "Sohra, Meghalaya",
        community_id: "d0000000-0000-4000-8000-000000000001",
        community: { id: "d0000000-0000-4000-8000-000000000001", name: "Brahmaputra Riders" },
      }),
    ]);
    api.rest("GET", "post_bookmarks", () => [{ post_id: post().id }]);
    await page.goto("/community");

    const card = page.locator("article").filter({ hasText: "Three-tier falls" });
    await expect(card.getByRole("link", { name: "With Brahmaputra Riders" })).toHaveAttribute("href", "/community/d0000000-0000-4000-8000-000000000001");
    await expect(card.getByRole("button", { name: "Saved" })).toHaveAttribute("aria-pressed", "true");
    // Road-only parts and the per-post votes query stay away from plain posts.
    // (The feed's own "confirmed in the last day" lookup, R1.6, is not per post.)
    await expect(card.getByRole("button", { name: "Still true" })).toHaveCount(0);
    const perPost = api.sent("GET", "/rest/v1/road_update_votes").filter((c) => c.url.searchParams.has("post_id"));
    expect(perPost).toHaveLength(0);
  });
});
