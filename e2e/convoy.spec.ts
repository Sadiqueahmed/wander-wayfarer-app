import { test, expect, toast, signIn, RIDER, type Api, localDate } from "./fixtures";

/** Ride to the festival, step 1: convoys on a festival page and in Community. */

const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const isoDate = localDate;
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
      return { status: 201, json: { id: row.id } };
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
    await dialog.getByLabel("Departure").fill(localInput(day(12)));
    await dialog.getByLabel("Meeting point", { exact: true }).fill("Police Bazar, Shillong");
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

  test("Community → Rides lists upcoming convoys with their festival", async ({ page, api }) => {
    api.rest("GET", "community_events", ({ url }) => {
      expect(url.searchParams.get("event_type")).toBe("eq.convoy");
      return [convoy(), convoy({ id: "c0000000-0000-4000-8000-000000000003", title: "Club ride in", community_id: "d0000000-0000-4000-8000-000000000001", club: { id: "d0000000-0000-4000-8000-000000000001", name: "Brahmaputra Riders" } })];
    });
    await page.goto("/community?tab=rides");
    await expect(page.getByRole("heading", { name: "Convoys", exact: true })).toBeVisible();
    const open = page.locator("article").filter({ hasText: "Guwahati to Kohima" });
    await expect(open.getByRole("link", { name: "Hornbill Festival" })).toHaveAttribute("href", `/festivals/${FESTIVAL.slug}`);
    const club = page.locator("article").filter({ hasText: "Club ride in" });
    await expect(club.getByRole("link", { name: "Brahmaputra Riders" })).toBeVisible();
  });
});

/** Step 2: the convoy page and its plan. */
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
const WHATSAPP = "https://chat.whatsapp.com/AbCdEfGhIjKlMn";
const planned = (over: Record<string, unknown> = {}) =>
  convoy({
    meeting_lat: 26.18,
    meeting_lng: 91.75,
    night_stop: "Camp at Kisama",
    vehicles: ["bike", "car"],
    pillion_seats: 2,
    route: ROUTE,
    ...over,
  });

test.describe("Convoy page", () => {
  test("a going rider sees the plan, the route hand-off and the WhatsApp group", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "community_events", () => [
      planned({ rsvps: [{ user_id: OTHER, status: "going", profile: { full_name: "Other Rider", avatar_url: null } }, { user_id: RIDER.id, status: "going", profile: { full_name: "Test Rider", avatar_url: null } }] }),
    ]);
    api.rest("GET", "convoy_links", () => [{ whatsapp_url: WHATSAPP }]);

    await page.goto(`/convoys/${convoy().id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Guwahati to Kohima" })).toBeVisible();
    await expect(page.getByText("Camp at Kisama")).toBeVisible();
    await expect(page.getByText("Bikes and cars")).toBeVisible();
    await expect(page.getByText("Guwahati → Kohima")).toBeVisible();
    const maps = page.getByRole("link", { name: /Open the route in Google Maps/ });
    await expect(maps).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&origin=26\.14000%2C91\.73000/);
    await expect(page.getByRole("link", { name: /Directions/ })).toHaveAttribute("href", /destination=26\.18000,91\.75000/);
    await expect(page.getByRole("link", { name: /Open the WhatsApp group/ })).toHaveAttribute("href", WHATSAPP);
    await expect(page.getByRole("link", { name: /Other Rider/ })).toBeVisible();
  });

  test("a rider who isn't going is told how to get the group link (before convoy chats)", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "community_events", () => [planned({ rsvps: [{ user_id: OTHER, status: "going", profile: null }] })]);
    api.rest("GET", "convoy_links", () => []);
    // The R3.2 migration isn't applied: conversations has no event_id column yet.
    api.rest("GET", "conversations", () => ({ status: 400, json: { code: "42703", message: "column conversations.event_id does not exist" } }));
    await page.goto(`/convoys/${convoy().id}`);
    await expect(page.getByText("Say you're going to see the group chat link, if the organiser added one.")).toBeVisible();
    await expect(page.getByRole("link", { name: /WhatsApp/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Edit the plan/ })).toHaveCount(0);
  });

  test("the creator edits the plan: route copied from a saved trip, group link added", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "community_events", () => [planned({ creator_id: RIDER.id, route: null, rsvps: [{ user_id: RIDER.id, status: "going", profile: null }] })]);
    api.rest("GET", "convoy_links", () => []);
    api.rest("GET", "trips", () => [{ id: "t0000000-0000-4000-8000-000000000001", title: "Guwahati to Kohima trip", start_location: "Guwahati", end_location: "Kohima", updated_at: "2026-11-10T00:00:00Z", distance: 342.5 }]);
    api.rest("PATCH", "community_events", () => ({ status: 200, json: [], headers: { "content-range": "0-0/1" } }));
    api.rpc("set_convoy_route", () => ({ status: 204 }));
    api.rest("PATCH", "convoy_links", () => ({ status: 200, json: [], headers: { "content-range": "*/0" } }));
    api.rest("POST", "convoy_links", () => ({ status: 201, json: null }));

    await page.goto(`/convoys/${convoy().id}`);
    await page.getByRole("button", { name: /Edit the plan/ }).click();
    const dialog = page.getByRole("dialog", { name: "Edit convoy" });
    await expect(dialog.getByText("The plan")).toBeVisible();
    await dialog.getByLabel("Route").click();
    await page.getByRole("option", { name: "Guwahati to Kohima trip" }).click();
    await dialog.getByLabel("WhatsApp group link (optional)").fill(WHATSAPP);
    await dialog.getByRole("button", { name: "Save convoy" }).click();

    await expect(page.getByText("Convoy saved.", { exact: false })).toBeVisible();
    const [patch] = api.sent("PATCH", "/rest/v1/community_events");
    expect(patch.body).toMatchObject({ night_stop: "Camp at Kisama", vehicles: ["bike", "car"], pillion_seats: 2, meeting_lat: 26.18, meeting_lng: 91.75 });
    const [rpc] = api.sent("POST", "/rest/v1/rpc/set_convoy_route");
    expect(rpc.body).toEqual({ p_event_id: convoy().id, p_trip_id: "t0000000-0000-4000-8000-000000000001" });
    const [link] = api.sent("POST", "/rest/v1/convoy_links");
    expect(link.body).toMatchObject({ event_id: convoy().id, whatsapp_url: WHATSAPP });
  });

  test("a cancelled or hidden convoy says so", async ({ page, api }) => {
    api.rest("GET", "community_events", () => []);
    await page.goto(`/convoys/${convoy().id}`);
    await expect(page.getByText("We couldn't find that convoy")).toBeVisible();
  });
});

/** Step 3: on the day, the convoy goes live. */
const soon = () => new Date(Date.now() + 2 * 3_600_000).toISOString();
const RIDE_ID = "r0000000-0000-4000-8000-000000000001";

test.describe("Convoy ride day", () => {
  test("the organiser starts the ride and going riders are told", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "community_events", () => [
      planned({
        creator_id: RIDER.id,
        event_date: soon(),
        rsvps: [
          { user_id: RIDER.id, status: "going", profile: null },
          { user_id: OTHER, status: "going", profile: { full_name: "Other Rider", avatar_url: null } },
        ],
      }),
    ]);
    api.rest("GET", "convoy_links", () => []);
    api.rpc("convoy_live_ride", () => ({ json: null }));
    api.rpc("start_convoy_ride", () => ({ id: RIDE_ID, join_code: "ABC234", started: true }));
    api.fn("send-ride-alert", () => ({ sent: 1 }));

    await page.goto(`/convoys/${convoy().id}`);
    await expect(page.getByText("Ride day")).toBeVisible();
    await page.getByRole("button", { name: "Start the ride" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Start the ride now?" });
    await expect(confirm.getByText("1 going rider gets a notification to join.", { exact: false })).toBeVisible();
    await confirm.getByRole("button", { name: "Start the ride" }).click();

    await toast(page, /The ride is on/);
    await expect(page).toHaveURL(/\/road\/ride$/);
    const [rpc] = api.sent("POST", "/rest/v1/rpc/start_convoy_ride");
    expect(rpc.body).toEqual({ p_event_id: convoy().id });
    await expect.poll(() => api.sent("POST", "/functions/v1/send-ride-alert").length).toBe(1);
    const [push] = api.sent("POST", "/functions/v1/send-ride-alert");
    expect(push.body).toEqual({ ride_id: RIDE_ID, kind: "convoy_start", subject: convoy().id });
  });

  test("a going rider joins the live convoy with one tap", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "community_events", () => [
      planned({ event_date: soon(), rsvps: [{ user_id: OTHER, status: "going", profile: null }, { user_id: RIDER.id, status: "going", profile: null }] }),
    ]);
    api.rest("GET", "convoy_links", () => []);
    api.rpc("convoy_live_ride", () => ({ id: RIDE_ID, started_at: new Date().toISOString(), riders: 3, joined: false }));
    api.rpc("join_convoy_ride", () => RIDE_ID);

    await page.goto(`/convoys/${convoy().id}`);
    await expect(page.getByText("On the road now")).toBeVisible();
    await expect(page.getByText("3 riders on the map", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Join the ride" }).click();

    await toast(page, /You've joined the ride/);
    await expect(page).toHaveURL(/\/road\/ride$/);
    const [rpc] = api.sent("POST", "/rest/v1/rpc/join_convoy_ride");
    expect(rpc.body).toEqual({ p_event_id: convoy().id });
  });

  test("before the day the organiser is told when it opens; riders not going see nothing", async ({ page, context, api }) => {
    await signIn(context, api);
    let creator = RIDER.id;
    api.rest("GET", "community_events", () => [planned({ creator_id: creator, rsvps: [{ user_id: OTHER, status: "going", profile: null }] })]);
    api.rest("GET", "convoy_links", () => []);
    api.rpc("convoy_live_ride", () => ({ json: null }));

    await page.goto(`/convoys/${convoy().id}`);
    await expect(page.getByText(/It opens 6 hours before departure/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Start the ride" })).toHaveCount(0);

    // Let the organiser's view finish its calls, so none land after the log is cleared.
    await page.waitForLoadState("networkidle");
    creator = OTHER;
    api.calls.length = 0;
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Guwahati to Kohima" })).toBeVisible();
    await expect(page.getByText("Ride day")).toHaveCount(0);
    expect(api.sent("POST", "/rest/v1/rpc/convoy_live_ride")).toHaveLength(0);
  });
});
