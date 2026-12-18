import { test, expect, asApp, signIn, RIDER } from "./fixtures";

/** P11.8 B6c: the app's convoy screen (mockup 16-convoy); the website is unchanged. */

const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const day = (n: number) => new Date(Date.now() + n * 86_400_000);

const convoy = (over: Record<string, unknown> = {}) => ({
  id: "c0000000-0000-4000-8000-000000000001",
  community_id: null,
  creator_id: OTHER,
  title: "Over Sela to Tawang",
  description: null,
  event_date: day(5).toISOString(),
  end_date: null,
  location: "Khanapara, Guwahati",
  event_type: "convoy",
  festival_id: null,
  max_attendees: null,
  cover_image_url: "/images/biker_himalayas.webp",
  created_at: "2026-11-17T10:00:00Z",
  updated_at: "2026-11-17T10:00:00Z",
  creator: { full_name: "Arjun Das", avatar_url: null },
  rsvps: [
    { user_id: OTHER, status: "going", profile: { full_name: "Arjun Das", avatar_url: null } },
    { user_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", status: "interested", profile: { full_name: "Meera", avatar_url: null } },
  ],
  club: null,
  festival: null,
  cafe: null,
  ...over,
});

test.describe("App convoy", () => {
  test.beforeEach(async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    api.rest("GET", "convoy_links", () => []);
    api.rest("POST", "event_rsvps", () => ({ status: 201, json: null }));
  });

  test("cover photo, title, the plan as rows, who's going with Lead, and Interested / I'm going instead of the tabs", async ({ page, api }) => {
    api.rest("GET", "community_events", () => [convoy()]);
    await page.goto(`/convoys/${convoy().id}`);
    await expect(page.getByTestId("convoy-cover")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Over Sela to Tawang" })).toBeVisible();
    await expect(page.getByText("Open convoy")).toBeVisible();
    await expect(page.getByText("Khanapara, Guwahati")).toBeVisible();
    await expect(page.getByRole("heading", { name: "1 going" })).toBeVisible();
    await expect(page.getByText("1 interested", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Arjun Das, leads this convoy" })).toBeVisible();

    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    const bar = page.getByTestId("convoy-action-bar");
    await expect(bar.getByRole("button", { name: "Interested" })).toBeVisible();
    await bar.getByRole("button", { name: "I'm going" }).click();
    await expect.poll(() => api.sent("POST", "/rest/v1/event_rsvps").length).toBeGreaterThan(0);
    await expect(page.locator("header").first().getByRole("button", { name: "Share" })).toBeVisible();
  });

  test("going already: the bar says You're going; no photo: just the title", async ({ page, api }) => {
    api.rest("GET", "community_events", () => [
      convoy({ cover_image_url: null, rsvps: [{ user_id: RIDER.id, status: "going", profile: { full_name: "Test Rider", avatar_url: null } }] }),
    ]);
    await page.goto(`/convoys/${convoy().id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Over Sela to Tawang" })).toBeVisible();
    await expect(page.getByTestId("convoy-cover")).toHaveCount(0);
    await expect(page.getByTestId("convoy-action-bar").getByRole("button", { name: "You're going" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("You", { exact: true })).toBeVisible();
  });
});

test("the website's convoy page keeps its header buttons", async ({ page, context, api }) => {
  await signIn(context, api);
  api.rest("GET", "community_events", () => [convoy()]);
  api.rest("GET", "convoy_links", () => []);
  await page.goto(`/convoys/${convoy().id}`);
  await expect(page.getByRole("button", { name: "Going" })).toBeVisible();
  await expect(page.getByTestId("convoy-action-bar")).toHaveCount(0);
});
