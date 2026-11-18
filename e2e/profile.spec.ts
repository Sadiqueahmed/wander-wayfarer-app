import type { Page } from "@playwright/test";
import { test, expect, signIn, RIDER } from "./fixtures";

/** Profile polish: nothing under the fixed header, the name never on the cover, your stories listed, theirs on their page. */

const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const LONG_NAME = "Lalrinmawia Zothanpuia Hmingthansanga Ralte";

const story = (id: string, author_id: string, title: string, is_published = true) => ({
  id,
  slug: `story-${id}`,
  title,
  author_id,
  is_published,
  is_featured: false,
  category: "ride",
  state: "Mizoram",
  excerpt: "Two days on the Aizawl to Champhai road.",
  cover_image: null,
  read_time_min: 4,
  likes: 0,
  views: 0,
  tags: [],
  event_id: null,
  created_at: "2026-11-10T00:00:00Z",
  updated_at: "2026-11-10T00:00:00Z",
});

/** Bottom of the fixed site header (it shrinks once you scroll). */
const headerBottom = (page: Page) =>
  page.locator("header").first().evaluate((el) => el.getBoundingClientRect().bottom);

/** No sideways scroll anywhere on the page. */
const noSideScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test.describe("Profile", () => {
  test.beforeEach(async ({ context, api }) => {
    await signIn(context, api);
    api.rest("GET", "profiles", ({ url }) => {
      const all = [
        {
          id: RIDER.id,
          user_id: RIDER.id,
          full_name: LONG_NAME,
          bio: "Weekend rider from Aizawl. Slow roads, long chai stops, and every hill festival I can reach.",
          location: null,
          avatar_url: null,
          banner_url: null,
          created_at: RIDER.created_at,
        },
        { id: OTHER, user_id: OTHER, full_name: "Tenzin Dorjee", avatar_url: null, banner_url: null, created_at: "2026-01-01T00:00:00Z", is_verified: false },
      ];
      const eq = url.searchParams.get("user_id");
      return eq?.startsWith("eq.") ? all.filter((p) => p.user_id === eq.slice(3)) : all;
    });
    api.rest("GET", "guides", ({ url }) => {
      const all = [
        story("s1", RIDER.id, "Champhai in the rain"),
        story("s2", RIDER.id, "Notes for a Dzükou trek", false),
        story("s3", OTHER, "Sela Pass at dawn"),
      ];
      const author = url.searchParams.get("author_id");
      const published = url.searchParams.get("is_published");
      return all.filter(
        (s) => (!author || s.author_id === author.slice(3)) && (!published || String(s.is_published) === published.slice(3)),
      );
    });
  });

  test("/me: header, cover and name don't overlap; tabs stick below the header; your stories", async ({ page }) => {
    await page.goto("/me");
    const name = page.getByRole("heading", { level: 1, name: LONG_NAME });
    await expect(name).toBeVisible();

    const cover = (await page.getByTestId("profile-cover").boundingBox())!;
    expect(cover.y).toBeGreaterThanOrEqual(await headerBottom(page));
    // The name sits below the cover, never on it.
    expect((await name.boundingBox())!.y).toBeGreaterThanOrEqual(cover.y + cover.height);
    // The email is never shown as a location.
    await expect(page.getByText(RIDER.email)).toHaveCount(0);
    await noSideScroll(page);

    // Scroll past the header: the section tabs stick just under the header, not behind it.
    await page.mouse.wheel(0, 900);
    const tabs = page.getByTestId("me-sections");
    // Allow the header's 1 px border and shadow while its height animation settles: a few px, not the whole bar.
    await expect.poll(async () => (await tabs.boundingBox())!.y - (await headerBottom(page))).toBeGreaterThanOrEqual(-3);
    await expect(tabs.getByRole("tab", { name: "Trips" })).toBeInViewport();

    const mine = page.getByTestId("my-stories");
    await expect(mine.getByRole("link", { name: /Champhai in the rain/ })).toHaveAttribute("href", "/stories/story-s1");
    await expect(mine.getByRole("link", { name: /Notes for a Dzükou trek/ })).toHaveAttribute("href", "/stories/write?edit=story-s2");
    await expect(mine.getByText(/^Draft/)).toBeVisible();
  });

  test("/user/:id: the banner starts below the header and lists their stories", async ({ page }) => {
    await page.goto(`/user/${OTHER}`);
    await expect(page.getByRole("heading", { level: 1, name: "Tenzin Dorjee" })).toBeVisible();
    const cover = (await page.getByTestId("profile-cover").boundingBox())!;
    expect(cover.y).toBeGreaterThanOrEqual((await headerBottom(page)) - 1);

    const theirs = page.getByTestId("person-stories");
    await expect(theirs.getByRole("link", { name: "Sela Pass at dawn" })).toBeVisible();
    await expect(theirs.getByText("Champhai in the rain")).toHaveCount(0);
    await noSideScroll(page);
  });
});
