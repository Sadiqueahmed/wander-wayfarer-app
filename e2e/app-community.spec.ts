import { test, expect, asApp, signIn } from "./fixtures";

/** P11.8 B6a: the app's Community (mockup 15-community); the website is unchanged. */

const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

const CONVOY = {
  id: "c0000000-0000-4000-8000-000000000001",
  community_id: null,
  creator_id: OTHER,
  title: "Over Sela to Tawang",
  description: null,
  event_date: day(5),
  end_date: null,
  location: "Khanapara, Guwahati",
  event_type: "convoy",
  festival_id: null,
  max_attendees: null,
  cover_image_url: null,
  created_at: "2026-11-17T10:00:00Z",
  updated_at: "2026-11-17T10:00:00Z",
  creator: { full_name: "Arjun Das", avatar_url: null },
  rsvps: [{ user_id: OTHER, status: "going", profile: { full_name: "Arjun Das", avatar_url: null } }],
  club: null,
  festival: null,
  cafe: null,
};

const POST = {
  id: "p0000000-0000-4000-8000-000000000001",
  user_id: OTHER,
  content: "Umiam to Dawki is clear, fresh tarmac after Pynursla.",
  created_at: new Date(Date.now() - 3_600_000).toISOString(),
  updated_at: new Date(Date.now() - 3_600_000).toISOString(),
  comments_count: 6,
  likes_count: 24,
  tags: [],
  post_images: [],
};

test.describe("App Community", () => {
  test.beforeEach(async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    api.rest("GET", "community_events", () => [CONVOY]);
    api.rest("GET", "community_posts", () => [POST]);
  });

  test("one title, the tabs right under it, Riding soon cards and open posts", async ({ page }) => {
    await page.goto("/community");
    const bar = page.locator("header").first();
    await expect(bar.getByRole("heading", { level: 1, name: "Community" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("tab", { name: "Feed" })).toHaveAttribute("aria-selected", "true");
    // No greeting line, inline search box, "Share a tip" pill or composer card.
    await expect(page.getByText("Khublei")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Share a tip" })).toHaveCount(0);
    await expect(page.getByText(/How's the road/)).toHaveCount(0);

    const soon = page.getByTestId("app-riding-soon");
    await expect(soon.getByRole("link", { name: /Over Sela to Tawang/ })).toHaveAttribute("href", `/convoys/${CONVOY.id}`);
    await expect(soon.getByText("1 going")).toBeVisible();

    const post = page.getByTestId("community-posts").getByRole("article").first();
    await expect(post).toHaveAttribute("data-variant", "app");
    await expect(post).toContainText("Umiam to Dawki");
  });

  test("the bar's search finds riders and clubs", async ({ page }) => {
    await page.goto("/community");
    await page.locator("header").first().getByRole("button", { name: "Find riders" }).click();
    await expect(page.getByRole("dialog", { name: "Find riders" })).toBeVisible();
  });

  test("+ Post opens every way to share", async ({ page }) => {
    await page.goto("/community");
    await page.getByRole("button", { name: "Post", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Share with riders" });
    for (const name of ["Post", "Photo", "Road update", "Poll", "Trip invite", /Moment/, "Share a tip about a place"]) {
      await expect(sheet.getByRole("button", { name, exact: typeof name === "string" })).toBeVisible();
    }
    await expect(sheet.getByRole("link", { name: "Start a convoy" })).toHaveAttribute("href", "/festivals");
    await sheet.getByRole("button", { name: "Road update" }).click();
    await expect(page.getByRole("dialog", { name: "Road update" })).toBeVisible();
  });

  test("no convoys: no Riding soon card at all", async ({ page, api }) => {
    api.rest("GET", "community_events", () => []);
    await page.goto("/community");
    await expect(page.getByTestId("community-posts")).toBeVisible();
    await expect(page.getByTestId("app-riding-soon")).toHaveCount(0);
  });
});

test("the website's Community keeps its title, composer and search", async ({ page, context, api }) => {
  await signIn(context, api);
  await page.goto("/community");
  await expect(page.getByRole("heading", { level: 1, name: "Community" })).toBeVisible();
  await expect(page.getByText(/How's the road/)).toBeVisible();
  await expect(page.getByTestId("app-riding-soon")).toHaveCount(0);
});

test("posts hide counts until there is one (R1.61d)", async ({ page, context, api }) => {
  await asApp(page);
  await signIn(context, api);
  api.rest("GET", "community_events", () => []);
  api.rest("GET", "community_posts", () => [{ ...POST, comments_count: 0, likes_count: 0 }]);
  await page.goto("/community");
  const post = page.getByTestId("community-posts").getByRole("article").first();
  await expect(post).toContainText("Umiam to Dawki");
  await expect(post.getByRole("button", { name: "Comments (0)" })).toHaveText("");
  await expect(post.getByRole("button", { name: "React" })).toHaveText("");
});
