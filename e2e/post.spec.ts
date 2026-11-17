import { test, expect, toast, signIn, RIDER } from "./fixtures";

test.describe("Publish a post", () => {
  test("a signed-in rider shares a post to the feed", async ({ page, context, api }) => {
    await signIn(context, api);
    const posts: Record<string, unknown>[] = [];
    api.rest("GET", "community_posts", () => posts);
    api.rest("POST", "community_posts", ({ body }) => {
      const row = {
        ...(body as object),
        id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        created_at: "2026-11-17T10:00:00Z",
        updated_at: "2026-11-17T10:00:00Z",
        likes_count: 0,
        comments_count: 0,
        post_images: [],
        post_likes: [],
        post_comments: [],
      };
      posts.unshift(row);
      return { status: 201, json: row };
    });

    await page.goto("/community");
    await page.getByRole("button", { name: /^What's on your mind, Test\?$/ }).click();
    const dialog = page.getByRole("dialog", { name: "Create post" });
    await expect(dialog).toBeVisible();
    const text = "Sela Pass is clear this morning. Black ice after Jang, ride slow.";
    await dialog.getByPlaceholder("Share your latest travel experience, tips, or ask questions...").fill(text);
    await dialog.getByRole("button", { name: "Share", exact: true }).click();

    await expect(toast(page, "Post created!")).toBeVisible();
    await expect(dialog).toBeHidden();
    const [insert] = api.sent("POST", "/rest/v1/community_posts");
    expect(insert.body).toMatchObject({ user_id: RIDER.id, content: text });
  });
});
