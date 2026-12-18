import { test, expect, toast, signIn, RIDER, type Api } from "./fixtures";

/** Cafe convoys (R1.45f): "Rides going here" on a cafe page, and the cafe ride's own page. */

const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const localInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const CAFE = {
  id: "00000000-0000-4000-8000-000000000401",
  slug: "pine-window-cafe",
  name: "Pine Window Cafe",
  location: "Near Sohra, East Khasi Hills",
  state: "Meghalaya",
  category: "cafe",
  description: "Big windows over the valley.",
  best_time: "Year-round",
  biker_friendly: true,
  is_featured: false,
  images: ["/images/places/cherrapunji.webp"],
  image_credits: [],
  coordinates: "(91.7,25.27)",
  verification: "verified",
  added_by: null,
  confirmations: 0,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  discovery_status: "popular",
  duration: null,
  entry_fee: null,
  highlights: null,
  rating: null,
  review_count: 0,
  verified_at: null,
};

const DETAILS = {
  destination_id: CAFE.id,
  opens_at: "07:00:00",
  closes_at: "18:00:00",
  closed_day: null,
  bike_parking: "plenty",
  road_note: null,
  status: "open",
  last_confirmed_at: new Date(Date.now() - 7 * 86_400_000).toISOString(),
  updated_at: new Date().toISOString(),
};

const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const ride = (over: Record<string, unknown> = {}) => ({
  id: "c0000000-0000-4000-8000-0000000000c1",
  community_id: null,
  creator_id: OTHER,
  title: "Sunday breakfast ride",
  description: "Slow ride, chai at the top.",
  event_date: day(3).toISOString(),
  end_date: null,
  location: "Police Bazar, Shillong",
  event_type: "convoy",
  festival_id: null,
  destination_id: CAFE.id,
  pace: "easy",
  max_attendees: null,
  cover_image_url: null,
  meeting_lat: null,
  meeting_lng: null,
  night_stop: null,
  vehicles: [],
  pillion_seats: null,
  route: null,
  created_at: "2026-12-10T10:00:00Z",
  updated_at: "2026-12-10T10:00:00Z",
  creator: { full_name: "Other Rider", avatar_url: null },
  rsvps: [{ user_id: OTHER, status: "going", profile: null }],
  club: null,
  festival: null,
  cafe: { id: CAFE.id, slug: CAFE.slug, name: CAFE.name },
  ...over,
});

const mockCafe = (api: Api) => {
  api.rest("GET", "destinations", ({ url }) => ({
    json: url.searchParams.get("slug") || url.searchParams.get("id")?.startsWith("eq.") ? CAFE : [CAFE],
  }));
  api.rest("GET", "cafe_details", ({ url }) => ({ json: url.searchParams.get("status") ? [] : DETAILS }));
};

/** Phones and desktop both render the section; only one is shown. */
const ridesSection = (page: import("@playwright/test").Page) => page.locator("section#rides").filter({ visible: true }).first();

test.describe("Cafe convoys", () => {
  test("a rider starts a cafe ride with a pace from the cafe page", async ({ page, context, api }) => {
    await signIn(context, api);
    mockCafe(api);
    const rows: Record<string, unknown>[] = [];
    api.rest("GET", "community_events", () => rows);
    api.rest("POST", "community_events", ({ body }) => {
      const row = ride({ ...(body as object), creator_id: RIDER.id, rsvps: [{ user_id: RIDER.id, status: "going", profile: null }] });
      rows.push(row);
      return { status: 201, json: { id: row.id } };
    });

    await page.goto(`/explore/${CAFE.slug}`);
    const section = ridesSection(page);
    await expect(section.getByText("No cafe ride planned yet")).toBeVisible();
    await section.getByRole("button", { name: "Start a cafe ride" }).click();

    const dialog = page.getByRole("dialog", { name: "Start a cafe ride to Pine Window Cafe" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Convoy", exact: true })).toHaveCount(0);
    await expect(dialog.getByLabel("Riding to")).toHaveCount(0);
    await dialog.getByLabel("Title").fill("Sunday breakfast ride");
    await dialog.getByLabel("Departure").fill(localInput(day(3)));
    await dialog.getByLabel("Meeting point", { exact: true }).fill("Police Bazar, Shillong");
    await dialog.getByRole("button", { name: "Easy pace" }).click();
    await expect(dialog.getByText("Photo stops, no rush")).toBeVisible();
    await dialog.getByRole("button", { name: "Start ride" }).click();

    await expect(toast(page, "Cafe ride started. You're going.")).toBeVisible();
    const [insert] = api.sent("POST", "/rest/v1/community_events");
    expect(insert.body).toMatchObject({ title: "Sunday breakfast ride", event_type: "convoy", destination_id: CAFE.id, festival_id: null, pace: "easy" });
    expect(insert.body).not.toHaveProperty("community_id");
    await expect(section.getByRole("heading", { name: "Rides going here" })).toBeVisible();
    await expect(section.getByText("Easy pace")).toBeVisible();
    await expect(section.getByText("Cafe ride", { exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("signed out, Start a cafe ride goes to sign-in and back", async ({ page, api }) => {
    mockCafe(api);
    await page.goto(`/explore/${CAFE.slug}`);
    await ridesSection(page).getByRole("button", { name: "Start a cafe ride" }).click();
    await expect(page).toHaveURL(/\/auth\?redirect=/);
    expect(decodeURIComponent(new URL(page.url()).searchParams.get("redirect") ?? "")).toBe(`/explore/${CAFE.slug}?ride=start`);
  });

  test("a closed-for-good cafe offers no new ride", async ({ page, api }) => {
    mockCafe(api);
    api.rest("GET", "cafe_details", ({ url }) => ({ json: url.searchParams.get("status") ? [] : { ...DETAILS, status: "closed_for_good" } }));
    await page.goto(`/explore/${CAFE.slug}`);
    await expect(page.getByRole("heading", { level: 1, name: "Pine Window Cafe" }).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Start a (cafe )?ride/ })).toHaveCount(0);
  });

  test("the cafe ride's page names the cafe, links back and shows the pace", async ({ page, api }) => {
    api.rest("GET", "community_events", () => ({ json: ride() }));
    await page.goto(`/convoys/${ride().id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Sunday breakfast ride" })).toBeVisible();
    await expect(page.getByText("Cafe ride · to Pine Window Cafe")).toBeVisible();
    await expect(page.getByRole("link", { name: /Pine Window Cafe/ }).first()).toHaveAttribute("href", `/explore/${CAFE.slug}#rides`);
    await expect(page.getByText("Easy pace", { exact: false }).first()).toBeVisible();
  });
});
