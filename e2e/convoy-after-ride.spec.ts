import { test, expect, toast, signIn, RIDER, type Api } from "./fixtures";

/** Ride to the festival, step 4: after the ride (photos, the story, the festival page). */

const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CONVOY_ID = "c0000000-0000-4000-8000-000000000041";
const FESTIVAL = {
  id: "f0000000-0000-4000-8000-000000000001",
  slug: "hornbill-festival-2026",
  name: "Hornbill Festival",
  edition_year: 2026,
  start_date: "2026-12-01",
  end_date: "2026-12-10",
  state: "Nagaland",
  plan_destination: "Kohima, Nagaland",
};
const ROUTE = {
  from: "Guwahati",
  to: "Kohima",
  distance_km: 342.5,
  duration_min: 545,
  summary: "NH27, NH29",
  path: [
    { lat: 26.14, lng: 91.73 },
    { lat: 25.9, lng: 93.72 },
    { lat: 25.67, lng: 94.11 },
  ],
  stops: [
    { name: "Guwahati", lat: 26.14, lng: 91.73 },
    { name: "Dimapur", lat: 25.9, lng: 93.72 },
    { name: "Kohima", lat: 25.67, lng: 94.11 },
  ],
};

const convoy = (over: Record<string, unknown> = {}) => ({
  id: CONVOY_ID,
  community_id: null,
  creator_id: OTHER,
  title: "Guwahati to Kohima",
  description: null,
  event_date: hours(-30),
  end_date: hours(-2),
  location: "Paltan Bazaar, Guwahati",
  event_type: "convoy",
  festival_id: FESTIVAL.id,
  max_attendees: null,
  cover_image_url: null,
  meeting_lat: null,
  meeting_lng: null,
  night_stop: "Dimapur",
  vehicles: ["bike"],
  pillion_seats: null,
  route: ROUTE,
  created_at: "2026-11-17T10:00:00Z",
  updated_at: "2026-11-17T10:00:00Z",
  creator: { full_name: "Other Rider", avatar_url: null },
  rsvps: [
    { user_id: OTHER, status: "going", profile: { full_name: "Other Rider", avatar_url: null } },
    { user_id: RIDER.id, status: "going", profile: { full_name: "Test Rider", avatar_url: null } },
  ],
  club: null,
  festival: FESTIVAL,
  ...over,
});

const PHOTO = "https://example.supabase.co/storage/v1/object/public/community-images/x/ride-1.jpg";
const MY_PHOTO = "https://example.supabase.co/storage/v1/object/public/community-images/x/mine-1.jpg";

const ridePosts = () => [
  { id: "p0000000-0000-4000-8000-000000000001", user_id: OTHER, content: "Chai at the gate", created_at: hours(-20), post_images: [{ image_url: PHOTO, display_order: 0 }] },
  { id: "p0000000-0000-4000-8000-000000000002", user_id: RIDER.id, content: "", created_at: hours(-25), post_images: [{ image_url: MY_PHOTO, display_order: 0 }] },
];

function mockConvoyPage(api: Api, c: ReturnType<typeof convoy>, posts: unknown[]) {
  api.rest("GET", "community_events", () => [c]);
  api.rest("GET", "convoy_links", () => []);
  api.rpc("convoy_live_ride", () => ({ json: null }));
  api.rest("GET", "community_posts", ({ url }) => (url.searchParams.get("event_id") === `eq.${c.id}` ? posts : []));
  api.rest("GET", "guides", () => []);
  api.rest("GET", "profiles", () => [
    { id: OTHER, user_id: OTHER, full_name: "Other Rider", avatar_url: null },
    { id: RIDER.id, user_id: RIDER.id, full_name: "Test Rider", username: "testrider", avatar_url: null, created_at: RIDER.created_at },
  ]);
}

test.describe("After the ride", () => {
  test("a going rider sees the ride's photos first and shares from the ride", async ({ page, context, api }) => {
    await signIn(context, api);
    mockConvoyPage(api, convoy(), ridePosts());
    api.rest("POST", "community_posts", ({ body }) => ({ status: 201, json: { id: "p0000000-0000-4000-8000-000000000009", ...(body as object) } }));
    api.rest("POST", "post_images", () => ({ status: 201, json: null }));

    await page.goto(`/convoys/${CONVOY_ID}`);
    const section = page.locator("section", { has: page.getByRole("heading", { name: "From the ride" }) });
    await expect(section.getByText("2 photos from riders")).toBeVisible();
    await expect(section.getByRole("link", { name: "Photo by Other Rider" })).toHaveAttribute("href", "/community/post/p0000000-0000-4000-8000-000000000001");
    // Once the ride is on, "From the ride" comes before the plan.
    const order = await page.locator("h2").allTextContents();
    expect(order.indexOf("From the ride")).toBeLessThan(order.indexOf("The plan"));

    await section.getByRole("button", { name: "Share from the ride" }).click();
    const dialog = page.getByRole("dialog", { name: "Share from the ride" });
    await dialog.getByRole("button", { name: "Share" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Add a photo or a few words.");

    await dialog.locator('input[type="file"]').setInputFiles({ name: "road.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) });
    await expect(dialog.getByRole("img", { name: "Photo 1" })).toBeVisible();
    await dialog.getByLabel("A few words (optional)").fill("Crossed Dimapur by noon");
    await dialog.getByRole("button", { name: "Share" }).click();

    await expect(toast(page, "Shared. It's on the convoy page")).toBeVisible();
    const [post] = api.sent("POST", "/rest/v1/community_posts");
    expect(post.body).toMatchObject({ user_id: RIDER.id, event_id: CONVOY_ID, content: "Crossed Dimapur by noon" });
    await expect.poll(() => api.sent("POST", "/rest/v1/post_images").length).toBe(1);
    expect(api.sent("POST", "/rest/v1/post_images")[0].body).toMatchObject({ post_id: "p0000000-0000-4000-8000-000000000009", display_order: 0 });
  });

  test("a going rider writes the story: a first draft with their own photos, linked to the convoy", async ({ page, context, api }) => {
    await signIn(context, api);
    mockConvoyPage(api, convoy(), ridePosts());
    api.rest("GET", "trip_diary_entries", () => []);
    api.rest("POST", "guides", () => ({ status: 201, json: { slug: "riding-to-hornbill-festival-abc123" } }));

    await page.goto(`/convoys/${CONVOY_ID}`);
    await page.getByRole("link", { name: "Write the story" }).click();
    await expect(page).toHaveURL(new RegExp(`/stories/write\\?fromConvoy=${CONVOY_ID}`));

    await expect(page.getByText("The story of Guwahati to Kohima to Hornbill Festival")).toBeVisible();
    await expect(page.getByLabel("Title")).toHaveValue("Riding to Hornbill Festival");
    const body = page.locator("#story-body");
    await expect(body).toHaveValue(/We rode from Guwahati to Kohima, by way of Dimapur\./);
    await expect(body).toHaveValue(new RegExp(MY_PHOTO.replace(/[.?/]/g, "\\$&")));
    // Only your own photos go in; another rider's stay theirs.
    await expect(body).not.toHaveValue(new RegExp("ride-1\\.jpg"));
    await expect(page.getByRole("img", { name: "Cover preview" })).toHaveAttribute("src", MY_PHOTO);

    await body.fill(`${await body.inputValue()}\n\nWe reached Kisama on the second evening, cold and happy, and the Konyak dancers were already out.`);
    await page.getByRole("button", { name: "Publish" }).click();
    await expect.poll(() => api.sent("POST", "/rest/v1/guides").length).toBe(1);
    expect(api.sent("POST", "/rest/v1/guides")[0].body).toMatchObject({ title: "Riding to Hornbill Festival", event_id: CONVOY_ID, state: "Nagaland", is_published: true });
    await expect(page).toHaveURL(/\/stories\/riding-to-hornbill-festival-abc123/);
  });

  test("someone not riding sees the photos but can't share; with nothing shared there's no section", async ({ page, context, api }) => {
    await signIn(context, api);
    const notMine = convoy({ rsvps: [{ user_id: OTHER, status: "going", profile: { full_name: "Other Rider", avatar_url: null } }] });
    mockConvoyPage(api, notMine, ridePosts());
    await page.goto(`/convoys/${CONVOY_ID}`);
    await expect(page.getByRole("heading", { name: "From the ride" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Photo by Other Rider" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Share from the ride" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Write the story" })).toHaveCount(0);

    // A fresh page with no ride posts: no empty section for outsiders.
    const empty = await context.newPage();
    api.rest("GET", "community_posts", () => []);
    await empty.goto(`/convoys/${CONVOY_ID}`);
    await expect(empty.getByRole("heading", { name: "The plan" })).toBeVisible();
    await expect(empty.getByRole("heading", { name: "From the ride" })).toHaveCount(0);
    await empty.close();
  });

  test("before departure a going rider is told what will happen, with no buttons yet", async ({ page, context, api }) => {
    await signIn(context, api);
    mockConvoyPage(api, convoy({ event_date: hours(48), end_date: null }), []);
    await page.goto(`/convoys/${CONVOY_ID}`);
    const section = page.locator("section", { has: page.getByRole("heading", { name: "From the ride" }) });
    await expect(section.getByText("Once the ride starts, riders share their photos here")).toBeVisible();
    await expect(section.getByRole("button", { name: "Share from the ride" })).toHaveCount(0);
    // Before the ride, the plan comes first.
    const order = await page.locator("h2").allTextContents();
    expect(order.indexOf("The plan")).toBeLessThan(order.indexOf("From the ride"));
  });

  test("the festival page shows stories from convoys that rode there", async ({ page, api }) => {
    api.rest("GET", "northeast_events", () => [{ ...FESTIVAL, date_status: "confirmed", source_url: null, venue: "Kisama", latitude: 25.611, longitude: 94.112, match_radius_km: 15, community: null, summary: "Nagaland's festival of festivals.", travel_notes: null, ticket_url: null, image_url: null, is_published: true, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" }]);
    api.rest("GET", "guides", ({ url }) => {
      if (url.searchParams.get("ride.festival.name") !== `eq.${FESTIVAL.name}`) return [];
      return [
        {
          id: "s0000000-0000-4000-8000-000000000001",
          slug: "riding-to-hornbill-abc123",
          title: "Riding to Hornbill with strangers",
          excerpt: "Six bikes, three states, one cold night in Dimapur.",
          content: "x",
          cover_image: null,
          category: "bike-expeditions",
          state: "Nagaland",
          tags: [],
          author_id: OTHER,
          is_published: true,
          is_featured: false,
          read_time_min: 4,
          likes_count: 0,
          created_at: "2026-12-12T00:00:00Z",
          ride: { id: CONVOY_ID, festival: { name: FESTIVAL.name } },
        },
      ];
    });
    await page.goto(`/festivals/${FESTIVAL.slug}`);
    const section = page.locator("#ride-stories");
    await expect(section.getByRole("heading", { name: "Stories from the road" })).toBeVisible();
    await expect(section.getByRole("link", { name: "Riding to Hornbill with strangers" })).toHaveAttribute("href", "/stories/riding-to-hornbill-abc123");
  });
});
