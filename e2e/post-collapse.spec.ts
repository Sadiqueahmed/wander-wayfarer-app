import { test, expect, signIn, RIDER } from "./fixtures";

const row = (id: string, content: string, minutesAgo: number) => {
  const at = new Date(Date.UTC(2026, 10, 24, 10, 0) - minutesAgo * 60_000).toISOString();
  return {
    id,
    user_id: RIDER.id,
    content,
    tags: [],
    created_at: at,
    updated_at: at,
    likes_count: 0,
    comments_count: 0,
    post_images: [],
    post_likes: [],
    post_comments: [],
  };
};

const LONG = Array.from(
  { length: 14 },
  (_, i) => `Day ${i + 1}: rode from camp to camp, the road was broken in places and the views were worth every pothole.`,
).join("\n");

test.describe("Feed post text", () => {
  test("long posts collapse, and only non-English posts offer Translate", async ({ page, context, api }, info) => {
    await signIn(context, api);
    api.rest("GET", "community_posts", () => [
      row("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1", LONG, 1),
      row("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", "চেলা পাছত বৰফ পৰিছে, সাৱধানে যাব", 2),
      row("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3", "Sela Pass is clear this morning.", 3),
    ]);

    await page.goto("/community");
    await expect(page.getByText("Sela Pass is clear this morning.")).toBeVisible();

    const readMore = page.getByRole("button", { name: "Read more" });
    await expect(readMore).toHaveCount(1);
    const text = page.locator("p", { hasText: "Day 1:" });
    const clamped = (await text.boundingBox())!.height;
    const lineHeight = await text.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
    expect(Math.round(clamped / lineHeight)).toBe(6);
    await expect(page.getByRole("button", { name: "Translate" })).toHaveCount(1);
    await expect(page.getByText(/or Assamese/)).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("feed-collapsed.png"), fullPage: true });

    await readMore.click();
    await expect(readMore).toHaveCount(0);
    expect((await text.boundingBox())!.height).toBeGreaterThan(clamped * 2);
    await page.screenshot({ path: info.outputPath("feed-expanded.png"), fullPage: true });
  });
});
