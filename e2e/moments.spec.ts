import { test, expect, signIn, RIDER } from "./fixtures";

/** Moment rings: a ring on every face with a live moment (post cards, the Moments row, profiles), tap to watch. */

const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

const moment = (id: string, user_id: string) => ({
  id,
  user_id,
  media_url: PIXEL,
  media_type: "image",
  caption: "Morning at Sela",
  created_at: hoursAgo(1),
  expires_at: inHours(23),
});

const post = {
  id: "eeeeeeee-eeee-4eee-8eee-000000000009",
  user_id: OTHER,
  content: "Fog lifting at Sela.",
  location: null,
  tags: [],
  community_id: null,
  community: null,
  post_type: "post",
  share_count: 0,
  created_at: hoursAgo(1),
  updated_at: hoursAgo(1),
  post_images: [],
  post_likes: [],
  post_comments: [],
};

test.describe("Moment rings", () => {
  test.beforeEach(async ({ context, api }) => {
    await signIn(context, api);
    api.rest("GET", "profiles", ({ url }) => {
      const all = [
        { id: RIDER.id, user_id: RIDER.id, full_name: RIDER.user_metadata.full_name, avatar_url: null, created_at: RIDER.created_at },
        { id: OTHER, user_id: OTHER, full_name: "Tenzin Dorjee", avatar_url: null, created_at: "2026-01-01T00:00:00Z", is_verified: false },
      ];
      const eq = url.searchParams.get("user_id");
      return eq?.startsWith("eq.") ? all.filter((p) => p.user_id === eq.slice(3)) : all;
    });
  });

  test("a face with an unwatched moment glows, plays it, then turns grey", async ({ page, api }) => {
    const viewed: string[] = [];
    api.rest("GET", "stories", () => [moment("m1", OTHER)]);
    api.rest("GET", "story_views", () => viewed.map((story_id) => ({ story_id })));
    api.rest("POST", "story_views", ({ body }) => {
      viewed.push((body as { story_id: string }).story_id);
      return { status: 201, json: null };
    });
    api.rest("GET", "community_posts", () => [post]);
    await page.goto("/community");

    const card = page.getByRole("article").filter({ hasText: "Fog lifting at Sela." });
    const ring = card.getByRole("button", { name: "View Tenzin Dorjee's moment (new)" });
    await expect(ring).toHaveAttribute("data-moment-ring", "unseen");
    // The Moments row has the same rider, ringed too.
    await expect(page.locator('[data-moment-ring="unseen"]')).toHaveCount(2);

    await ring.click();
    const player = page.getByRole("dialog", { name: "Tenzin Dorjee's moment" });
    await expect(player.getByText("Morning at Sela")).toBeVisible();
    await expect.poll(() => viewed).toEqual(["m1"]);
    // One moment plays 5 s and then closes itself; on a slow runner it may be
    // gone already, so close with Escape (a no-op if it closed on its own).
    await page.keyboard.press("Escape");
    await expect(player).toBeHidden();

    await expect(card.getByRole("button", { name: "View Tenzin Dorjee's moment" })).toHaveAttribute("data-moment-ring", "seen");
  });

  test("your own picture rings after you share, and + still adds one", async ({ page, api }) => {
    api.rest("GET", "stories", () => [moment("m2", RIDER.id)]);
    await page.goto("/community");

    // Your bubble and the post box both ring; you aren't listed twice.
    const mine = page.getByRole("button", { name: "View your moment (new)" });
    await expect(mine).toHaveCount(2);
    await expect(page.locator("[data-moment-ring]")).toHaveCount(2);

    await page.getByRole("button", { name: "Add a moment" }).click();
    await expect(page.getByRole("dialog").getByText("Share a 24-hour moment")).toBeVisible();
  });

  test("no moment, no ring; a profile with one rings", async ({ page, api }) => {
    api.rest("GET", "stories", () => []);
    api.rest("GET", "community_posts", () => [post]);
    await page.goto("/community");
    await expect(page.getByRole("article").filter({ hasText: "Fog lifting at Sela." }).getByRole("link", { name: "Tenzin Dorjee" }).first()).toBeVisible();
    await expect(page.locator("[data-moment-ring]")).toHaveCount(0);
    // Only the "Add moment" tile; the old "No moments yet…" line is gone (R1.11).
    await expect(page.getByRole("button", { name: "Add moment" })).toBeVisible();
    await expect(page.getByText(/No moments yet/)).toHaveCount(0);

    api.rest("GET", "stories", () => [moment("m3", OTHER)]);
    await page.goto(`/user/${OTHER}`);
    await expect(page.getByRole("button", { name: "View Tenzin Dorjee's moment (new)" })).toBeVisible();
  });

  test("the clock waits for a slow photo, then plays", async ({ page, api }) => {
    let release!: () => void;
    const loaded = new Promise<void>((r) => (release = r));
    await page.route("https://photos.test/slow.png", async (route) => {
      await loaded;
      await route.fulfill({
        contentType: "image/png",
        body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64"),
      });
    });
    api.rest("GET", "stories", () => [{ ...moment("m4", OTHER), media_url: "https://photos.test/slow.png" }]);
    api.rest("GET", "community_posts", () => []);
    await page.goto("/community");
    await page.getByRole("button", { name: "View Tenzin Dorjee's moment (new)" }).first().click();

    const bar = page.getByTestId("moment-progress");
    await expect(bar).toHaveCSS("animation-play-state", "paused");
    await page.waitForTimeout(600);
    await expect(bar).toHaveCSS("animation-play-state", "paused");

    release();
    await expect(bar).toHaveCSS("animation-play-state", "running");
  });
});
