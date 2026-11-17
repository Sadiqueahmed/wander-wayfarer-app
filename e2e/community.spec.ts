import { test, expect, signIn, RIDER } from "./fixtures";

/** Community redesign, slice a: Feed · Rides · Clubs, old tab links, and the desktop side columns. */

const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

const FESTIVAL = {
  id: "f0000000-0000-4000-8000-000000000001",
  slug: "hornbill-festival-2026",
  name: "Hornbill Festival",
  edition_year: 2026,
  start_date: isoDate(day(14)),
  end_date: isoDate(day(23)),
  date_status: "confirmed",
  source_url: null,
  state: "Nagaland",
  venue: "Kisama",
  plan_destination: "Kohima, Nagaland",
  latitude: null,
  longitude: null,
  match_radius_km: 15,
  community: null,
  summary: "Nagaland's festival of festivals.",
  travel_notes: null,
  ticket_url: null,
  image_url: null,
  is_published: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const CONVOY = {
  id: "c0000000-0000-4000-8000-000000000001",
  community_id: null,
  creator_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  title: "Guwahati to Kohima",
  description: null,
  event_date: day(12).toISOString(),
  end_date: null,
  location: "Paltan Bazaar, Guwahati",
  event_type: "convoy",
  festival_id: FESTIVAL.id,
  max_attendees: null,
  cover_image_url: null,
  created_at: "2026-11-17T10:00:00Z",
  updated_at: "2026-11-17T10:00:00Z",
  creator: { full_name: "Other Rider", avatar_url: null },
  rsvps: [
    { user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", status: "going" },
    { user_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", status: "going" },
  ],
  club: null,
  festival: { id: FESTIVAL.id, slug: FESTIVAL.slug, name: FESTIVAL.name, edition_year: 2026, start_date: FESTIVAL.start_date, end_date: FESTIVAL.end_date },
};

test.describe("Community home", () => {
  test.beforeEach(({ api }) => {
    api.rest("GET", "community_events", () => [CONVOY]);
    api.rest("GET", "northeast_events", () => [FESTIVAL]);
  });

  test("opens on the feed with three tabs, and the tab is kept in the link", async ({ page }) => {
    await page.goto("/community");
    await expect(page.getByRole("heading", { level: 1, name: "Community" })).toBeVisible();
    const tabs = page.getByRole("tab");
    await expect(tabs).toHaveCount(3);
    await expect(page.getByRole("tab", { name: "Feed" })).toHaveAttribute("aria-selected", "true");
    // One convoy coming up: the Rides tab says so.
    await expect(page.getByRole("tab", { name: /^Rides/ })).toContainText("1");

    await page.getByRole("tab", { name: "Clubs" }).click();
    await expect(page).toHaveURL(/\/community\?tab=clubs$/);
    await expect(page.getByRole("button", { name: "Start a club" }).first()).toBeVisible();

    await page.getByRole("tab", { name: "Feed" }).click();
    await expect(page).toHaveURL(/\/community$/);
  });

  test("old tab links land in their new homes", async ({ page }) => {
    await page.goto("/community?tab=stories");
    await expect(page).toHaveURL(/\/stories$/);

    await page.goto("/community?tab=match");
    await expect(page.getByRole("tab", { name: /^Rides/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "Find people heading your way" })).toBeInViewport();
  });

  test("desktop shows your clubs, Riding soon and festivals beside the feed", async ({ page, context, api }, info) => {
    await signIn(context, api);
    api.rest("GET", "community_members", ({ url }) => {
      if (url.searchParams.get("user_id") !== `eq.${RIDER.id}`) return [];
      return [{ club: { id: "d0000000-0000-4000-8000-000000000001", name: "Brahmaputra Riders", cover_image_url: null, city: "Guwahati", member_count: 12 } }];
    });
    await page.goto("/community");

    const riding = page.getByRole("region", { name: "Riding soon" });
    const festivals = page.getByRole("region", { name: "Festivals coming up" });
    const clubs = page.getByRole("region", { name: "Your clubs" });

    if (info.project.name === "phone") {
      // Phones keep one column; the Riding soon strip comes in the next slice.
      await expect(page.getByRole("tab", { name: "Feed" })).toBeVisible();
      await expect(riding).toHaveCount(0);
      await expect(clubs).toHaveCount(0);
      return;
    }

    await expect(riding.getByRole("link", { name: /Guwahati to Kohima/ })).toHaveAttribute("href", `/convoys/${CONVOY.id}`);
    await expect(riding).toContainText("Hornbill Festival · 2 going");
    await expect(festivals.getByRole("link", { name: /Hornbill Festival/ })).toContainText("1 convoy");
    await expect(clubs.getByRole("link", { name: /Brahmaputra Riders/ })).toHaveAttribute("href", "/community/d0000000-0000-4000-8000-000000000001");
    await expect(page.getByRole("link", { name: "Saved" })).toBeVisible();

    // Up/down arrows move between the tabs in the left column.
    await page.getByRole("tab", { name: "Feed" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("tab", { name: /^Rides/ })).toBeFocused();
    await expect(page).toHaveURL(/\?tab=rides$/);
  });
});
