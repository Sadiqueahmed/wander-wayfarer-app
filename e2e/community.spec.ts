import { test, expect, toast, signIn, RIDER, localDate } from "./fixtures";

/**
 * Community redesign: Feed · Rides · Clubs, old tab links, the desktop side columns (slice a),
 * Riding soon (slice b), and Riders on your route with Pack Rides gone (slice d).
 */

const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const isoDate = localDate;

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
    { user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", status: "going", profile: { full_name: "Other Rider", avatar_url: null } },
    { user_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", status: "going", profile: { full_name: "Daphi Lyngdoh", avatar_url: null } },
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

    // The old Explorer Match tab opens Rides with the full Explorer Match sheet open.
    await page.goto("/community?tab=match");
    const sheet = page.getByRole("dialog", { name: "Find people heading your way" });
    await expect(sheet.getByRole("button", { name: "Sign in" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /^Rides/ })).toHaveAttribute("aria-selected", "true");
  });

  test("desktop shows your clubs, Riding soon and festivals beside the feed; phones get the strip", async ({ page, context, api }, info) => {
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
      // Phones keep one column: Riding soon is a strip in the feed, and there are no side cards.
      await expect(riding.getByRole("link", { name: "Guwahati to Kohima" })).toBeVisible();
      // Who's going shows as faces next to the count, on the strip too.
      await expect(riding.getByTestId("going-faces").first().locator(":scope > *")).toHaveCount(2);
      await expect(festivals).toHaveCount(0);
      await expect(clubs).toHaveCount(0);
      return;
    }

    await expect(riding.getByRole("link", { name: "Guwahati to Kohima" })).toHaveAttribute("href", `/convoys/${CONVOY.id}`);
    await expect(riding).toContainText("2 going");
    const faces = riding.getByTestId("going-faces").first();
    await expect(faces.locator(":scope > *")).toHaveCount(2);
    await expect(faces).toContainText("O");
    await expect(faces).toContainText("D");
    await expect(festivals.getByRole("link", { name: /Hornbill Festival/ })).toContainText("1 convoy");
    await expect(clubs.getByRole("link", { name: /Brahmaputra Riders/ })).toHaveAttribute("href", "/community/d0000000-0000-4000-8000-000000000001");
    await expect(page.getByRole("link", { name: "Saved" })).toBeVisible();

    // Up/down arrows move between the tabs in the left column.
    await page.getByRole("tab", { name: "Feed" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("tab", { name: /^Rides/ })).toBeFocused();
    await expect(page).toHaveURL(/\?tab=rides$/);
  });

  test("I'm in from Riding soon says you're going to the convoy", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("POST", "event_rsvps", () => ({ status: 201, json: null }));
    await page.goto("/community");
    await page.getByRole("region", { name: "Riding soon" }).getByRole("button", { name: "I'm in: Guwahati to Kohima" }).click();
    await expect(toast(page, "You're going. The plan is on the convoy page.")).toBeVisible();
    const [rsvp] = api.sent("POST", "/rest/v1/event_rsvps");
    expect(rsvp.body).toMatchObject({ event_id: CONVOY.id, status: "going" });
  });

  test("a rider already going sees it, and signed out I'm in goes to sign-in", async ({ page, context, api }) => {
    await page.goto("/community");
    await page.getByRole("region", { name: "Riding soon" }).getByRole("button", { name: "I'm in: Guwahati to Kohima" }).click();
    await expect(page).toHaveURL(/\/auth\?redirect=%2Fcommunity$/);

    await signIn(context, api);
    api.rest("GET", "community_events", () => [{ ...CONVOY, rsvps: [...CONVOY.rsvps, { user_id: RIDER.id, status: "going" }] }]);
    await page.goto("/community");
    const riding = page.getByRole("region", { name: "Riding soon" });
    await expect(riding.getByRole("link", { name: "You're going" })).toHaveAttribute("href", `/convoys/${CONVOY.id}`);
    await expect(riding.getByRole("button", { name: /I'm in/ })).toHaveCount(0);
  });

  test("with no convoys planned, Riding soon invites a convoy to the next festival", async ({ page, api }) => {
    api.rest("GET", "community_events", () => []);
    await page.goto("/community");
    const riding = page.getByRole("region", { name: "Riding soon" });
    await expect(riding.getByRole("heading", { name: "No convoys to Hornbill Festival yet" })).toBeVisible();
    await riding.getByRole("button", { name: "Start a convoy" }).click();
    // Signed out: sign in first, then the festival page opens the convoy form.
    await expect(page).toHaveURL(/\/auth\?redirect=%2Ffestivals%2Fhornbill-festival-2026%3Fconvoy%3Dstart$/);
  });

  test("floating buttons show their labels at the top and tuck them away on scroll", async ({ page }, info) => {
    await page.goto("/community");
    const tip = page.getByRole("button", { name: "Share a tip" });
    const guide = page.getByRole("button", { name: "Open the Ridgeloom guide" });
    await expect(tip).toBeVisible();
    const tipLabel = tip.getByText("Share a tip");
    const width = async () => (await tipLabel.locator("..").boundingBox())?.width ?? 0; // the clipping box, not the text

    if (info.project.name === "phone") {
      // Phones: no floating buttons over the posts. "Share a tip" sits in the
      // title row (R1.31c) and the guide button steps aside (R1.30c).
      await expect(tipLabel).toBeVisible();
      expect(await tip.evaluate((el) => getComputedStyle(el).position)).not.toBe("fixed");
      await expect(guide).toBeHidden();
      await tip.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      return;
    }
    await expect(guide).toBeVisible();

    await expect.poll(width).toBeGreaterThan(40);
    await page.mouse.move(10, 400); // keep the pointer off the buttons
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect(tip.locator("[data-tucked]")).toHaveCount(1);
    await expect(guide.locator("[data-tucked]")).toHaveCount(1);
    await expect.poll(width).toBeLessThan(2);
    // Still named for screen readers, and hover brings the label back.
    await expect(tip).toHaveAccessibleName("Share a tip");
    await tip.hover();
    await expect.poll(width).toBeGreaterThan(40);
  });

  test("Rides has convoys and no Pack Rides; Riders on your route opens Explorer Match", async ({ page, context, api }, info) => {
    await signIn(context, api);
    api.rest("GET", "travel_windows", () => [
      { id: "e0000000-0000-4000-8000-000000000001", states: ["Nagaland"], start_date: isoDate(day(12)), end_date: isoDate(day(20)), travel_mode: "motorbike", note: null },
    ]);
    api.rpc("explorer_matches", () => [
      {
        user_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        full_name: "Asha Rider",
        avatar_url: null,
        location: "Shillong",
        is_verified: false,
        window_id: "e0000000-0000-4000-8000-000000000002",
        my_window_id: "e0000000-0000-4000-8000-000000000001",
        states: ["Nagaland"],
        shared_states: ["Nagaland"],
        start_date: isoDate(day(13)),
        end_date: isoDate(day(18)),
        travel_mode: "motorbike",
        note: null,
        overlap_start: isoDate(day(13)),
        overlap_end: isoDate(day(18)),
        overlap_days: 6,
        shared_interests: [],
        friendship: null,
        score: 10,
      },
    ]);
    await page.goto("/community?tab=rides");

    await expect(page.getByRole("heading", { name: "Convoys" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Guwahati to Kohima" }).first()).toBeVisible();
    await expect(page.getByText("Pack Rides")).toHaveCount(0);
    // No group trips yet, so no empty Group trips section either.
    await expect(page.getByRole("heading", { name: "Group trips" })).toHaveCount(0);

    // One card either way: in Rides on phones, in the right column on desktop.
    const card = page.getByRole("region", { name: "Riders on your route" });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("1 rider on your dates");
    if (info.project.name !== "phone") {
      await expect(page.getByRole("complementary", { name: /riders on your route/ }).getByRole("region", { name: "Riders on your route" })).toBeVisible();
    }

    await card.getByRole("button", { name: "See riders" }).click();
    const sheet = page.getByRole("dialog", { name: "Find people heading your way" });
    await expect(sheet.getByRole("link", { name: "Asha Rider" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Say hi" })).toBeVisible();
  });
});
