import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/** Stories made real: an editorial page (lead, pair, grid), text-led cards without a cover, one filter row, and an honest empty state. */

const AUTHOR = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

const story = (n: number, over: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  slug: `story-${n}`,
  title: `Story number ${n}`,
  author_id: AUTHOR,
  is_published: true,
  is_featured: false,
  category: "bike-expeditions",
  state: "Arunachal Pradesh",
  excerpt: `Fog on the pass, story ${n}.`,
  content: "We rode up before dawn.",
  cover_image: null,
  read_time_min: 3,
  likes_count: 0,
  views_count: 0,
  tags: [],
  event_id: null,
  destination_preload: null,
  created_at: "2026-11-10T00:00:00Z",
  updated_at: "2026-11-10T00:00:00Z",
  ...over,
});

const noSideScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test.describe("Stories", () => {
  test.beforeEach(({ api }) => {
    api.rest("GET", "profiles", () => [{ user_id: AUTHOR, full_name: "Pema Wangchu", avatar_url: null, is_verified: false, bio: null }]);
  });

  test("nothing published: an invitation to write the first story", async ({ page, api }) => {
    api.rest("GET", "guides", () => []);
    await page.goto("/stories");
    const first = page.getByTestId("first-stories");
    await expect(first.getByRole("heading", { name: /first stories from the road/ })).toBeVisible();
    // Signed out: writing goes through sign-in and back.
    await expect(first.getByRole("link", { name: "Write the first story" })).toHaveAttribute("href", "/auth?redirect=%2Fstories%2Fwrite");
    await noSideScroll(page);
  });

  test("a lead story, the writer's face, text-led cards, and a debounced search", async ({ page, api }) => {
    const stories = [
      story(1),
      story(2, { cover_image: PIXEL, title: "Sela at dawn" }),
      story(3),
      story(4),
      story(5, { cover_image: PIXEL }),
    ];
    api.rest("GET", "guides", ({ url }) => {
      const or = url.searchParams.get("or");
      return or ? stories.filter((s) => or.includes("Sela") && s.title.includes("Sela")) : stories;
    });
    await page.goto("/stories");

    // The newest story with a cover leads; the rest follow, the first without a photo as a pull-quote.
    const lead = page.getByTestId("story-lead");
    await expect(lead.getByRole("link", { name: "Sela at dawn" })).toBeVisible();
    await expect(page.getByTestId("story-card")).toHaveCount(4);
    await expect(page.getByTestId("story-card").first().getByText("Fog on the pass, story 1.")).toBeVisible();
    await expect(page.getByTestId("story-card").first().getByText("Pema Wangchu")).toBeVisible();
    await expect(page.getByRole("heading", { name: "More from the road" })).toBeVisible();

    // One filter row: kinds, search and a state select (no second chip row).
    await expect(page.getByRole("group", { name: "Filter by state" })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: "Filter by state" })).toBeVisible();

    // Typing doesn't query on every key.
    await page.getByRole("searchbox", { name: "Search stories" }).pressSequentially("Sela", { delay: 30 });
    await expect(page.getByTestId("story-card")).toHaveCount(1);
    await expect(page.getByTestId("story-lead")).toHaveCount(0);
    const searches = api.sent("GET", "/rest/v1/guides").filter((c) => c.url.searchParams.get("or"));
    expect(searches.length).toBeLessThanOrEqual(2);
    await noSideScroll(page);
  });

  test("a story with a cover opens with it, above the title", async ({ page, api }) => {
    const s = story(7, { cover_image: PIXEL, title: "Tawang in the snow" });
    api.rest("GET", "guides", ({ url }) => (url.searchParams.get("slug") ? [s] : [story(8), story(9)]));
    await page.goto("/stories/story-7");
    const title = page.getByRole("heading", { level: 1, name: "Tawang in the snow" });
    await expect(title).toBeVisible();
    const cover = (await page.getByTestId("story-cover").boundingBox())!;
    expect(cover.y).toBeLessThan((await title.boundingBox())!.y);
    // Related stories use the same cards.
    await expect(page.getByTestId("story-card")).toHaveCount(2);
  });
});
