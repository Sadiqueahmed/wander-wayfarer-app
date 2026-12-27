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

    const days = page.getByTestId("trip-days");
    await expect(days).toContainText("Guwahati → Bhalukpong");
    await expect(days).toContainText("Sun 20 Dec · 230 km · 6 h ride");
    // Day 1 is open: its bed is still the planner's filler, so it's an open night.
    await expect(days).not.toContainText("Find accommodation");
    await expect(days).toContainText("No bed for tonight yet");
    await page.getByRole("button", { name: /Day 2/ }).click();
    await expect(days).toContainText("Tenga valley");
    await expect(days).toContainText("Riverside homestay, Dirang");
    // The planner's filler isn't shown as if the rider chose it.
    await expect(days).not.toContainText("Explore Dirang");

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
    await expect(page.getByTestId("trip-ready")).not.toContainText(/\blate\b/i);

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
  test("Later on the ILP: off Next till tomorrow, still counted, kept after a reload, and 'Do it now' brings it back", async ({ page, api }) => {
    const SOON = {
      ...AHEAD,
      start_date: day(3),
      end_date: day(5),
      trip_data: {
        ...AHEAD.trip_data,
        dayPlans: [
          { id: "s1", items: [{ id: "a", type: "leg", title: "Guwahati to Bhalukpong" }, { id: "b", type: "lodging", title: "Find accommodation" }] },
          { id: "s2", items: [{ id: "c", type: "leg", title: "Bhalukpong to Dirang" }] },
        ],
      },
    };
    api.rest("GET", "trips", () => [SOON]);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/trips/${TRIP_ID}`);

    const ready = page.getByTestId("trip-ready");
    const next = page.getByTestId("trip-next");
    await expect(next).toContainText("Arunachal ILP");
    const heading = await ready.getByRole("heading", { name: /^Ready \d+ of \d+$/ }).textContent();
    const later = next.getByRole("button", { name: "Later · back tomorrow" });
    await expect(later).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("later-before.png") });

    await later.click();
    await expect(next).toContainText("Find a night in Bhalukpong");
    await expect(page.getByText("Arunachal ILP is back tomorrow")).toBeVisible();
    await expect(ready.getByRole("heading", { name: heading! })).toBeVisible(); // not done: the count stands
    const row = page.getByTestId("trip-jobs").getByRole("listitem").filter({ hasText: "Arunachal ILP" });
    await expect(row).toContainText("Later · back tomorrow");
    await page.screenshot({ path: test.info().outputPath("later-after.png") });

    await page.reload();
    await expect(next).toContainText("Find a night in Bhalukpong");
    await row.getByRole("button", { name: "Do it now" }).click();
    await expect(next).toContainText("Arunachal ILP");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("no Later the day before leaving", async ({ page, api }) => {
    api.rest("GET", "trips", () => [{ ...AHEAD, start_date: day(1), end_date: day(3) }]);
    await page.goto(`/trips/${TRIP_ID}`);
    await expect(page.getByTestId("trip-next")).toContainText("Arunachal ILP");
    await expect(page.getByTestId("trip-next").getByRole("button", { name: /^Later/ })).toHaveCount(0);
  });
});


test("the website opens a trip link in the planner", async ({ page, context, api }) => {
  await signIn(context, api);
  api.rest("GET", "trips", () => []);
  await page.goto(`/trips/${TRIP_ID}`);
  await expect(page).toHaveURL(new RegExp(`/plan\\?trip=${TRIP_ID}`));
});

/** T2b: the whole road as one picture; tap a day for ride vs daylight, warnings, tonight's bed. */
test.describe("App Trip: the road", () => {
  const day = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  // Guwahati → Bhalukpong → Bomdila → Dirang → Sela → Tawang, the real towns, and back to Dirang.
  const OUT = [
    { lat: 26.14, lng: 91.73 },
    { lat: 26.65, lng: 92.79 },
    { lat: 27.0143, lng: 92.6462 },
    { lat: 27.2649, lng: 92.4243 },
    { lat: 27.3578, lng: 92.2409 },
    { lat: 27.5, lng: 92.1 },
    { lat: 27.5861, lng: 91.8596 },
  ];
  const LINE = [...OUT, ...OUT.slice(4, 6).reverse()];
  // Heights at each corner, metres; the mock interpolates between them by distance.
  const HEIGHTS = [50, 80, 200, 2400, 1500, 4170, 3050, 4170, 1500];
  const ROAD = {
    ...TRIP,
    status: "planned",
    vehicle_type: "Bike",
    start_date: day(45),
    end_date: day(48),
    total_distance: 670,
    trip_data: {
      waypoints: TRIP.trip_data.waypoints,
      routeData: { distance: 670, duration: 1500, coordinates: LINE },
      dayPlans: [
        {
          id: "r1",
          items: [
            { id: "a", type: "leg", title: "Guwahati to Dirang", distanceKm: 330, durationMin: 600, lat: 27.3578, lng: 92.2409 },
            { id: "b", type: "lodging", title: "Zewa Cottage, Dirang" },
          ],
          summary: { distanceKm: 330, durationMin: 600, estimatedCost: 0 },
        },
        {
          id: "r2",
          items: [
            { id: "c", type: "leg", title: "Dirang to Tawang", distanceKm: 140, durationMin: 330, lat: 27.5861, lng: 91.8596 },
            { id: "d", type: "poi", title: "Sela Lake" },
            { id: "e", type: "lodging", title: "Find accommodation" },
          ],
          summary: { distanceKm: 140, durationMin: 330, estimatedCost: 0 },
        },
        { id: "r3", items: [{ id: "f", type: "lodging", title: "Tara Home Stay, Tawang" }], summary: { distanceKm: 0, durationMin: 0, estimatedCost: 0 } },
        {
          id: "r4",
          items: [{ id: "g", type: "leg", title: "Tawang to Dirang", distanceKm: 200, durationMin: 330, lat: 27.3578, lng: 92.2409 }],
          summary: { distanceKm: 200, durationMin: 330, estimatedCost: 0 },
        },
      ],
    },
  };

  /** Open-Meteo elevation: the app samples LINE evenly by distance, so point i is at i/(n-1) of the way; heights between corners by distance. */
  async function heights(page: import("@playwright/test").Page) {
    const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
      const r = Math.PI / 180;
      const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
      return 12742 * Math.asin(Math.sqrt(h));
    };
    const at = [0];
    for (let i = 1; i < LINE.length; i++) at.push(at[i - 1] + km(LINE[i - 1], LINE[i]));
    const total = at[at.length - 1];
    await page.route(/api\.open-meteo\.com\/v1\/elevation/, (route) => {
      const n = new URL(route.request().url()).searchParams.get("latitude")!.split(",").length;
      const elevation = Array.from({ length: n }, (_, i) => {
        const d = (i / (n - 1)) * total;
        const k = Math.max(0, Math.min(at.length - 2, at.findIndex((x) => x >= d) - 1));
        const t = (d - at[k]) / (at[k + 1] - at[k]);
        return HEIGHTS[k] + Math.min(1, Math.max(0, t)) * (HEIGHTS[k + 1] - HEIGHTS[k]);
      });
      return route.fulfill({ json: { elevation }, headers: { "access-control-allow-origin": "*" } });
    });
  }

  test.beforeEach(async ({ page, context, api, isMobile }) => {
    test.skip(!isMobile, "The app is a phone.");
    await asApp(page);
    await signIn(context, api);
    api.rest("GET", "trips", () => [ROAD]);
    api.rest("GET", "profiles", () => [{ user_id: RIDER.id, full_name: "Rahul Das", avatar_url: null }]);
    api.rest("GET", "permit_status", () => []);
  });

  test("one ribbon for the trip, Sela named; the day with a warning opens; tap another day; nothing off screen", async ({ page }) => {
    await heights(page);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/trips/${TRIP_ID}`);

    const road = page.getByTestId("trip-road");
    await expect(road.getByRole("heading", { name: "The road" })).toBeVisible();
    await expect(road).toContainText("4 days · 670 km · top Sela");
    await expect(road.getByRole("link", { name: "Edit in Plan" })).toHaveAttribute("href", `/plan?trip=${TRIP_ID}`);
    await expect(page.getByTestId("trip-road-ribbon").locator("text").filter({ hasText: /^Sela 4,1\d0$/ }).first()).toBeVisible();

    // Day 1 is a 10 h mountain ride: it opens first, with an early start and its bed.
    const open = page.getByTestId("trip-road-day");
    await expect(open).toHaveCount(1);
    await expect(open).toContainText(/Early start: leave by 6:\d\d am to be in by 4:30 pm/);
    await expect(open).toContainText("Riding");
    await expect(open).toContainText(/Daylight 6:\d\d–5:\d\d/);
    await expect(open).toContainText("Zewa Cottage, Dirang");
    await road.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(700);
    await page.screenshot({ path: test.info().outputPath("road-day1.png") });

    // Tap Day 2 on the ribbon: over Sela in winter, the open night, the sight.
    const ribbon = page.getByTestId("trip-road-ribbon");
    // Each day's stretch of the picture is a tap target (the list is the way in for screen readers).
    await ribbon.locator("button").nth(1).click();
    await expect(open).toHaveCount(1);
    await expect(open).toContainText("Sela can close after snow");
    await expect(open).toContainText("No bed for tonight yet");
    await expect(open.getByRole("link", { name: "Find stays in Tawang" })).toHaveAttribute("href", "/stays?q=Tawang");
    // "No bed for tonight yet" is one line of its own at phone width (it once broke a word a line).
    const noBed = open.getByText("No bed for tonight yet");
    expect((await noBed.boundingBox())!.height).toBeLessThan(28);
    await expect(open).toContainText("Sela Lake");
    await expect(open).toContainText(/You sleep at about 3,\d{3} m/);
    await expect(page.getByRole("button", { name: /Day 2/ })).toHaveAttribute("aria-expanded", "true");
    await page.waitForTimeout(400);
    await page.screenshot({ path: test.info().outputPath("road-day2.png") });
    await open.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(400);
    await page.screenshot({ path: test.info().outputPath("road-day2-open.png") });

    // The rest day is a line of its own, with its bed; tapping the open day closes it.
    await expect(page.getByTestId("trip-days")).toContainText("Rest day");
    await page.getByRole("button", { name: /Day 2/ }).click();
    await expect(open).toHaveCount(0);

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("owner's Dirang trip: a homestay halt is the bed, the late stretch is striped, minutes match the times", async ({ page, api }) => {
    await heights(page);
    await page.setViewportSize({ width: 360, height: 800 });
    const LATE = {
      ...ROAD,
      trip_data: {
        ...ROAD.trip_data,
        dayPlans: [
          {
            id: "h1",
            items: [
              { id: "a", type: "leg", title: "Guwahati to Namfang - Sangti Riverside Homestay", distanceKm: 375, durationMin: 720, lat: 27.33, lng: 92.27 },
              { id: "b", type: "lodging", title: "Find accommodation" },
            ],
            summary: { distanceKm: 375, durationMin: 720, estimatedCost: 0 },
          },
          {
            id: "h2",
            items: [{ id: "c", type: "leg", title: "Namfang - Sangti Riverside Homestay to Dirang", distanceKm: 22, durationMin: 40, lat: 27.3578, lng: 92.2409 }],
            summary: { distanceKm: 22, durationMin: 40, estimatedCost: 0 },
          },
        ],
      },
    };
    api.rest("GET", "trips", () => [LATE]);
    await page.goto(`/trips/${TRIP_ID}`);

    const open = page.getByTestId("trip-road-day");
    await expect(open).toHaveCount(1);
    await expect(open).toContainText("Namfang - Sangti Riverside Homestay");
    await expect(open).toContainText("Your night halt in Plan");
    await expect(open).not.toContainText("No bed for tonight yet");
    // A 12 h ride can't beat sunset: the dark part of the ride is drawn, and keyed.
    await expect(open.getByTestId("trip-road-dark-ride").first()).toBeVisible();
    await expect(open).toContainText("Riding in the dark");
    await expect(open).toContainText(/\d+ min after dark|\d+ h( \d+ min)? after dark/);
    await open.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: test.info().outputPath("road-homestay.png") });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("no signal for heights: the days still read, with daylight and beds", async ({ page }) => {
    await page.route(/api\.open-meteo\.com/, (route) => route.fulfill({ status: 503, body: "" }));
    await page.goto(`/trips/${TRIP_ID}`);
    await expect(page.getByText("The height picture loads when you have signal")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("trip-road-ribbon")).toHaveCount(0);
    await expect(page.getByTestId("trip-road-day")).toContainText("Riding");
    await expect(page.getByTestId("trip-days")).toContainText("Tawang → Dirang");
  });
});
