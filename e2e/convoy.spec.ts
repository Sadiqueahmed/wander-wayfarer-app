import { test, expect, toast, signIn, RIDER, type Api } from "./fixtures";

/** Ride to the festival, step 1: convoys on a festival page and in Community. */

const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const localInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const FESTIVAL = {
  id: "f0000000-0000-4000-8000-000000000001",
  slug: "hornbill-festival-2026",
  name: "Hornbill Festival",
  edition_year: 2026,
  start_date: isoDate(day(14)),
  end_date: isoDate(day(23)),
  date_status: "confirmed",
  source_url: "https://en.wikipedia.org/wiki/Hornbill_Festival",
  state: "Nagaland",
  venue: "Kisama Heritage Village, near Kohima",
  plan_destination: "Kohima, Nagaland",
  latitude: 25.611,
  longitude: 94.112,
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

const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const convoy = (over: Record<string, unknown> = {}) => ({
  id: "c0000000-0000-4000-8000-000000000001",
  community_id: null,
  creator_id: OTHER,
  title: "Guwahati to Kohima",
  description: "Leaving at dawn, fuel stop at Dimapur.",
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
  rsvps: [{ user_id: OTHER, status: "going" }],
  club: null,
  festival: { id: FESTIVAL.id, slug: FESTIVAL.slug, name: FESTIVAL.name, edition_year: 2026, start_date: FESTIVAL.start_date, end_date: FESTIVAL.end_date },
  ...over,
});

function mockFestival(api: Api) {
  api.rest("GET", "northeast_events", () => [FESTIVAL]);
}

test.describe("Festival convoys", () => {
  test("a rider starts an open convoy from the festival page", async ({ page, context, api }) => {
    await signIn(context, api);
    mockFestival(api);
    const rows: Record<string, unknown>[] = [];
    api.rest("GET", "community_events", () => rows);
    api.rest("POST", "community_events", ({ body }) => {
      const row = convoy({ ...(body as object), id: "c0000000-0000-4000-8000-000000000002", creator_id: RIDER.id, rsvps: [{ user_id: RIDER.id, status: "going" }], creator: { full_name: "Test Rider", avatar_url: null } });
      rows.push(row);
      return { status: 201, json: null };
    });

    await page.goto(`/festivals/${FESTIVAL.slug}`);
    const section = page.locator("#convoys");
    await expect(section.getByRole("heading", { name: "Riding to Hornbill Festival" })).toBeVisible();
    await expect(section.getByText("No convoys yet")).toBeVisible();

    await section.getByRole("button", { name: "Start a convoy" }).click();
    const dialog = page.getByRole("dialog", { name: "Start a convoy to Hornbill Festival" });
    await expect(dialog).toBeVisible();
    // Kind and festival are fixed for an open convoy.
    await expect(dialog.getByRole("button", { name: "Convoy", exact: true })).toHaveCount(0);
    await dialog.getByLabel("Title").fill("Shillong to Kohima");
    await dialog.getByLabel("Starts").fill(localInput(day(12)));
    await dialog.getByLabel("Meeting point").fill("Police Bazar, Shillong");
    await dialog.getByRole("button", { name: "Start convoy" }).click();

    await expect(toast(page, "Convoy started. You're going.")).toBeVisible();
    await expect(dialog).toBeHidden();
    const [insert] = api.sent("POST", "/rest/v1/community_events");
    expect(insert.body).toMatchObject({ title: "Shillong to Kohima", event_type: "convoy", festival_id: FESTIVAL.id, location: "Police Bazar, Shillong" });
    expect(insert.body).not.toHaveProperty("community_id");
    await expect(section.getByText("1 convoy riding", { exact: false })).toBeVisible();
    await expect(section.getByRole("heading", { name: "Shillong to Kohima" })).toBeVisible();
  });

  test("a rider says they're going to someone else's convoy", async ({ page, context, api }) => {
    await signIn(context, api);
    mockFestival(api);
    api.rest("GET", "community_events", () => [convoy()]);
    api.rest("POST", "event_rsvps", () => ({ status: 201, json: null }));

    await page.goto(`/festivals/${FESTIVAL.slug}`);
    const card = page.locator("#convoys article").filter({ hasText: "Guwahati to Kohima" });
    await expect(card.getByText("Open to all riders")).toBeVisible();
    await expect(card.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await card.getByRole("button", { name: "Going" }).click();
    // Wait for the request itself: the section text also says "you're going".
    await expect.poll(() => api.sent("POST", "/rest/v1/event_rsvps").length).toBe(1);
    await expect(page.getByText("You're going", { exact: true })).toBeVisible();
    const [rsvp] = api.sent("POST", "/rest/v1/event_rsvps");
    expect(rsvp.body).toMatchObject({ event_id: convoy().id, status: "going" });
  });

  test("signed out, Start a convoy goes to sign-in and back", async ({ page, api }) => {
    mockFestival(api);
    await page.goto(`/festivals/${FESTIVAL.slug}`);
    await page.locator("#convoys").getByRole("button", { name: "Start a convoy" }).click();
    await expect(page).toHaveURL(/\/auth\?redirect=/);
    expect(decodeURIComponent(new URL(page.url()).searchParams.get("redirect") ?? "")).toBe(`/festivals/${FESTIVAL.slug}?convoy=start`);
  });

  test("Community → Rides & Trips lists upcoming convoys with their festival", async ({ page, api }) => {
    api.rest("GET", "community_events", ({ url }) => {
      expect(url.searchParams.get("event_type")).toBe("eq.convoy");
      return [convoy(), convoy({ id: "c0000000-0000-4000-8000-000000000003", title: "Club ride in", community_id: "d0000000-0000-4000-8000-000000000001", club: { id: "d0000000-0000-4000-8000-000000000001", name: "Brahmaputra Riders" } })];
    });
    await page.goto("/community?tab=rides");
    await expect(page.getByRole("button", { name: "Convoys", exact: true })).toBeVisible();
    const open = page.locator("article").filter({ hasText: "Guwahati to Kohima" });
    await expect(open.getByRole("link", { name: "Hornbill Festival" })).toHaveAttribute("href", `/festivals/${FESTIVAL.slug}`);
    const club = page.locator("article").filter({ hasText: "Club ride in" });
    await expect(club.getByRole("link", { name: "Brahmaputra Riders" })).toBeVisible();
  });
});
