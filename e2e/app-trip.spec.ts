import { test, expect, asApp, signIn, RIDER } from "./fixtures";

/** P11.8 B5b: a saved trip's own screen in the app (mockup 11-trip); the website opens the planner. */

const TRIP_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

const TRIP = {
  id: TRIP_ID,
  user_id: RIDER.id,
  title: "Over Sela Pass to Tawang",
  description: null,
  start_location: "Guwahati, Assam",
  end_location: "Tawang, Arunachal Pradesh",
  start_date: "2026-12-20",
  end_date: "2026-12-25",
  travelers: 2,
  total_distance: 1010,
  status: "planning",
  is_public: false,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  trip_data: {
    waypoints: [
      { id: "w1", name: "Guwahati", address: "Assam", type: "start", lat: 26.14, lng: 91.73 },
      { id: "w2", name: "Tawang", address: "Arunachal Pradesh", type: "end", lat: 27.58, lng: 91.86 },
    ],
    routeData: { distance: 1010, duration: 1200 },
    dayPlans: [
      {
        id: "d1",
        date: "2026-12-20",
        items: [
          { id: "l1", type: "leg", title: "Guwahati to Bhalukpong", distanceKm: 230, durationMin: 360 },
          { id: "s1", type: "lodging", title: "Find accommodation" },
        ],
        summary: { distanceKm: 230, durationMin: 360, estimatedCost: 0 },
      },
      {
        id: "d2",
        date: "2026-12-21",
        items: [
          { id: "l2", type: "leg", title: "Bhalukpong to Dirang", distanceKm: 140, durationMin: 360 },
          { id: "p2", type: "poi", title: "Tenga valley" },
          { id: "e2", type: "poi", title: "Explore Dirang" },
          { id: "s2", type: "lodging", title: "Riverside homestay, Dirang" },
        ],
        summary: { distanceKm: 140, durationMin: 360, estimatedCost: 0 },
      },
    ],
  },
};

test.describe("App Trip", () => {
  test.beforeEach(async ({ page, context, api, isMobile }) => {
    test.skip(!isMobile, "The app is a phone.");
    await asApp(page);
    await signIn(context, api);
    api.rest("GET", "trips", () => [TRIP]);
    api.rest("GET", "profiles", () => [{ user_id: RIDER.id, full_name: "Rahul Das", avatar_url: null }]);
  });

  test("the photo head, the days the rider saved, and Edit route / Start ride instead of the tabs", async ({ page }) => {
    await page.goto(`/trips/${TRIP_ID}`);
    const trip = page.getByTestId("app-trip");
    await expect(trip.getByRole("heading", { level: 1, name: "Over Sela Pass to Tawang" })).toBeVisible();
    await expect(trip.getByText("20–25 Dec · 1,010 km · 2 riders")).toBeVisible();

    await expect(page.getByTestId("trip-days")).toContainText("Guwahati → Bhalukpong");
    await expect(page.getByTestId("trip-days")).toContainText("Sun 20 Dec · 230 km · about 6 h");
    await expect(page.getByTestId("trip-days")).toContainText("Tenga valley");
    await expect(page.getByTestId("trip-days")).toContainText("Riverside homestay, Dirang");
    // The planner's filler isn't shown as if the rider chose it.
    await expect(page.getByTestId("trip-days")).not.toContainText("Explore Dirang");
    await expect(page.getByTestId("trip-days")).not.toContainText("Find accommodation");
    await expect(page.getByTestId("trip-days")).toContainText("No stay picked yet");

    const bar = page.getByTestId("trip-action-bar");
    await expect(bar.getByRole("link", { name: "Edit route" })).toHaveAttribute("href", `/plan?trip=${TRIP_ID}`);
    await expect(bar.getByRole("button", { name: "Start ride" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await expect(page.locator("header").first().getByRole("button", { name: "Export trip as PDF" })).toBeVisible();
  });

  test("Checklist: the route's permits, and Track adds one to your list", async ({ page, api }) => {
    let tracked: Record<string, unknown> | null = null;
    api.rest("GET", "permit_status", () => []);
    api.rest("POST", "permit_status", ({ body }) => {
      tracked = body as Record<string, unknown>;
      return { status: 201, json: [] };
    });
    await page.goto(`/trips/${TRIP_ID}`);
    await page.getByRole("tab", { name: "Checklist" }).click();
    const list = page.getByTestId("trip-checklist");
    await expect(list).toContainText("Arunachal Pradesh");
    await expect(list).toContainText("Not tracked");
    await list.getByRole("button", { name: "Track" }).click();
    await expect.poll(() => tracked).toMatchObject({ state: "Arunachal Pradesh", trip_date: "2026-12-20" });
  });

  test("Checklist's permit link opens /permits fitted to this trip: start, days, riders and the trip itself", async ({ page, api }) => {
    api.rest("GET", "permit_status", () => []);
    await page.goto(`/trips/${TRIP_ID}`);
    await page.getByRole("tab", { name: "Checklist" }).click();
    await page.getByRole("link", { name: "How to apply, fees and gates" }).click();
    await expect(page).toHaveURL(/\/permits\?states=arunachal-pradesh&from=2026-12-20&days=6&riders=2&trip=dddddddd-dddd-4ddd-8ddd-dddddddddddd#check$/);
    // Arunachal's eILP for a 6-day trip is ₹500 each, so ₹1,000 for two riders.
    await expect(page.locator("#permit-arunachal-pradesh")).toContainText("₹1,000");
  });

  test("Riders: you lead, riders who asked to join through your invite", async ({ page, api }) => {
    api.rest("GET", "trip_invites", () => [{ id: "inv1" }]);
    api.rest("GET", "trip_join_requests", () => [{ requester_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }]);
    api.rest("GET", "profiles", () => [
      { user_id: RIDER.id, full_name: "Rahul Das", avatar_url: null },
      { user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", full_name: "Aisha Khan", avatar_url: null },
    ]);
    await page.goto(`/trips/${TRIP_ID}`);
    await page.getByRole("tab", { name: "Riders" }).click();
    const riders = page.getByTestId("trip-riders");
    await expect(riders).toContainText("Lead");
    await expect(riders.getByRole("link", { name: /Aisha Khan/ })).toContainText("Asked to join");
    await riders.getByRole("button", { name: "Find riders for this trip" }).click();
    await expect(page.getByRole("dialog").getByPlaceholder("e.g., Guwahati → Shillong → Cherrapunji")).toHaveValue("Guwahati → Tawang");
  });

  test("no saved days: a way into the planner", async ({ page, api }) => {
    api.rest("GET", "trips", () => [{ ...TRIP, trip_data: { waypoints: [], routeData: {}, dayPlans: [] } }]);
    await page.goto(`/trips/${TRIP_ID}`);
    await expect(page.getByText("No days planned yet")).toBeVisible();
    await expect(page.getByRole("link", { name: "Plan the days" })).toHaveAttribute("href", `/plan?trip=${TRIP_ID}`);
  });
});

/** T2a: a trip ahead opens on how ready you are and the one thing to do next. */
test.describe("App Trip: ready", () => {
  // Dated from today, so the test never ages out: leave in 45 days, back 5 days later.
  const day = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const AHEAD = {
    ...TRIP,
    status: "planned",
    vehicle_type: "Bike",
    start_date: day(45),
    end_date: day(50),
    trip_data: {
      ...TRIP.trip_data,
      dayPlans: [
        ...TRIP.trip_data.dayPlans.map((d) => ({ ...d, date: undefined })),
        { id: "d3", items: [{ id: "l3", type: "leg", title: "Dirang to Tawang", distanceKm: 140, durationMin: 300 }] },
      ],
    },
  };

  test.beforeEach(async ({ page, context, api, isMobile }) => {
    test.skip(!isMobile, "The app is a phone.");
    await asApp(page);
    await signIn(context, api);
    api.rest("GET", "trips", () => [AHEAD]);
    api.rest("GET", "profiles", () => [{ user_id: RIDER.id, full_name: "Rahul Das", avatar_url: null }]);
    api.rest("GET", "permit_status", () => []);
  });

  test("countdown, facts, Ready 1 of 5, and Next is the open night (due before the ILP)", async ({ page }) => {
    await page.goto(`/trips/${TRIP_ID}`);
    await expect(page.getByTestId("trip-countdown")).toContainText(/^45 days to go · leave \w{3} \d{1,2} \w{3}$/);
    const facts = page.getByTestId("trip-facts");
    await expect(facts).toContainText("Bikes");
    await expect(facts.getByRole("link", { name: "Edit" })).toHaveAttribute("href", `/plan?trip=${TRIP_ID}`);

    const ready = page.getByTestId("trip-ready");
    await expect(ready.getByRole("heading", { name: "Ready 1 of 5" })).toBeVisible();
    await expect(ready).toContainText("ILP · Nights · Offline to go");

    const next = page.getByTestId("trip-next");
    await expect(next).toContainText("Find a night in Bhalukpong");
    await expect(next).toContainText("31 days left");
    await expect(next.getByRole("link", { name: "Stays in Bhalukpong" })).toHaveAttribute("href", "/stays?q=Bhalukpong");

    const jobs = page.getByTestId("trip-jobs");
    await expect(jobs).toContainText("Route and dates");
    await expect(jobs).toContainText("Arunachal ILP");
    await expect(jobs).toContainText("Save offline");
    await expect(jobs).toContainText("Ride day");

    // Neat at the narrowest phone: nothing spills sideways.
    await page.setViewportSize({ width: 360, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("3 days to go (owner's Dong trip): the ILP leads, 'Do it now' not 'late', Plan's own split is picked in Plan, nothing off screen", async ({ page, api }) => {
    const SOON = {
      ...AHEAD,
      title: "Sunrise Festival, Dong trip",
      start_date: day(3),
      end_date: day(5),
      trip_data: {
        ...AHEAD.trip_data,
        dayPlans: [
          { id: "s1", items: [{ id: "a", type: "leg", title: "Guwahati to Overnight near km 267" }, { id: "b", type: "lodging", title: "Find accommodation" }] },
          { id: "s2", items: [{ id: "c", type: "leg", title: "Overnight near km 267 to Dong" }] },
        ],
      },
    };
    api.rest("GET", "trips", () => [SOON]);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/trips/${TRIP_ID}`);

    const next = page.getByTestId("trip-next");
    await expect(next).toContainText("Arunachal ILP");
    await expect(next).toContainText("Do it now");
    await expect(page.getByTestId("trip-ready")).not.toContainText(/late/i);

    const jobs = page.getByTestId("trip-jobs");
    await expect(jobs).toContainText("Pick where you stop on night 1");
    await expect(jobs).toContainText("Around km 267 · no town picked yet");
    await expect(page.getByTestId("trip-ready")).not.toContainText("Find a night in Overnight");

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    // Both Next buttons sit inside the card.
    const card = (await next.boundingBox())!;
    for (const b of await next.locator("a, button").all()) {
      const box = (await b.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width);
    }
  });
});

test("the website opens a trip link in the planner", async ({ page, context, api }) => {
  await signIn(context, api);
  api.rest("GET", "trips", () => []);
  await page.goto(`/trips/${TRIP_ID}`);
  await expect(page).toHaveURL(new RegExp(`/plan\\?trip=${TRIP_ID}`));
});
