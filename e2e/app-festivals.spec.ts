import { test, expect, asApp, localDate, signIn } from "./fixtures";

/**
 * P11.8 B4c: the festival calendar in the app (09-festivals). Month chips with
 * "On now" first, a lead photo card, the rest as rows, honest dates. The
 * website keeps its calendar.
 */

const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const now = new Date();
const later = (d: number) => new Date(now.getFullYear(), now.getMonth() + 2, d);

const festival = (id: string, name: string, start: Date, end: Date, extra: Record<string, unknown> = {}) => ({
  id,
  slug: `${id}-slug`,
  name,
  edition_year: start.getFullYear(),
  start_date: localDate(start),
  end_date: localDate(end),
  date_status: "confirmed",
  source_url: null,
  state: "Nagaland",
  venue: "Kisama Heritage Village, near Kohima",
  plan_destination: "Kohima, Nagaland",
  latitude: null,
  longitude: null,
  match_radius_km: 15,
  community: null,
  summary: null,
  travel_notes: null,
  ticket_url: null,
  image_url: null,
  image_credit: null,
  kind: "festival",
  is_published: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...extra,
});

const EVENTS = [
  festival("f-live", "Hornbill Festival", day(-2), day(3)),
  festival("f-a", "Aoleang Festival", later(3), later(6), { latitude: 26.7, longitude: 94.9 }),
  festival("f-b", "Losoong", later(10), later(12), { state: "Sikkim", venue: "Gangtok", date_status: "expected", latitude: 27.33, longitude: 88.61, summary: "Sikkimese new year: archery, masked dances" }),
  festival("f-c", "Ka Pomblang Nongkrem", later(20), later(21), { state: "Meghalaya", venue: "Smit" }),
];

/** Road km from Guwahati, as the route engine would have saved them on the phone. */
const savedKm = async (page: import("@playwright/test").Page) =>
  page.addInitScript(() => localStorage.setItem("ridgeloom-festival-km", JSON.stringify({ "guwahati>f-a": 380 })));

test.describe("App festivals", () => {
  test.beforeEach(async ({ api }) => {
    api.rest("GET", "northeast_events", () => EVENTS);
  });

  test("On now leads, above Next up, with the live festival as a photo card", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/festivals");
    const lead = page.getByTestId("festival-lead").first();
    await expect(lead).toContainText("Hornbill Festival");
    await expect(lead).toContainText(/On now · till/);
    await expect(lead).toContainText("Nagaland ILP");
    // Live first, then the next-up card.
    const liveBox = await lead.boundingBox();
    const nextBox = await page.getByTestId("next-up-festival").boundingBox();
    expect(liveBox!.y).toBeLessThan(nextBox!.y);
    await expect(page.getByRole("tablist", { name: "Month" }).getByRole("tab").first()).not.toHaveText("On now");
  });

  test("the year: pinned month chips and cards with Leave by, Before you go and Remind me", async ({ page, context, api }) => {
    await asApp(page);
    await page.addInitScript(() => localStorage.setItem("ridgeloom-festival-km", JSON.stringify({ "guwahati>f-b": 600 })));
    await signIn(context, api);
    api.rest("GET", "festival_reminders", () => []);
    api.rest("POST", "festival_reminders", () => ({ status: 201, json: null }));
    await page.goto("/festivals");

    // Aoleang is next up (its own card above), so its month starts with Losoong.
    const chips = page.getByRole("tablist", { name: "Month" });
    await expect(chips.getByRole("tab").first()).toContainText("2");
    const cards = page.getByTestId("year-card");
    await expect(cards).toHaveCount(2);
    const losoong = cards.filter({ hasText: "Losoong" });
    await expect(losoong).toContainText(/Leave by \d+ \w+/);
    await expect(losoong).toContainText("600 km · 3 days from Guwahati");
    await expect(losoong.getByTestId("before-you-go")).toContainText("Dates not confirmed yet");
    await expect(cards.filter({ hasText: "Ka Pomblang Nongkrem" })).not.toContainText("Leave by");

    const bell = losoong.getByRole("button", { name: "Remind me about Losoong" });
    await bell.click();
    await expect(losoong.getByRole("button", { name: "Reminder set for Losoong" })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => api.sent("POST", "/rest/v1/festival_reminders").length).toBe(1);
    if (process.env.SHOTS) {
      await chips.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${process.env.SHOTS}/f2-app-full.png`, fullPage: true });
      await losoong.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${process.env.SHOTS}/f2-app-screen.png` });
    }
  });

  test("the year on the website: three columns under pinned chips", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("ridgeloom-festival-km", JSON.stringify({ "guwahati>f-a": 380, "guwahati>f-b": 600 })));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/festivals");
    await expect(page.getByTestId("year-card")).toHaveCount(2);
    await expect(page.getByRole("tablist", { name: "Month" })).toBeVisible();
    if (process.env.SHOTS) {
      await page.screenshot({ path: `${process.env.SHOTS}/f2-web-full.png`, fullPage: true });
      await page.getByTestId("festival-year").scrollIntoViewIfNeeded();
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${process.env.SHOTS}/f2-web-screen.png` });
    }
  });

  test("Next up: countdown, the ride plan from Guwahati, the permit and the convoy offer", async ({ page, context, api }) => {
    await asApp(page);
    await savedKm(page);
    await signIn(context, api);
    await page.goto("/festivals");
    const card = page.getByTestId("next-up-festival");
    await expect(card).toContainText("Aoleang Festival");
    await expect(card).toContainText("Next up");
    // 380 km at 250 a day = 2 days, reaching the day before.
    const plan = card.getByTestId("ride-plan");
    await expect(plan).toContainText("380 km");
    await expect(plan).toContainText("2 days");
    await expect(plan).toContainText("Reach Kohima");
    await expect(card).toContainText("Nagaland ILP");
    await expect(card).toContainText(/Apply by/);
    await expect(card).toContainText("No convoy yet");
    await expect(plan).toContainText("1 night");
    await expect(card.getByRole("link", { name: "Plan my ride" })).toBeVisible();
    await expect(card.getByRole("link", { name: "Festival details" })).toBeVisible();
    if (process.env.SHOTS) {
      await page.screenshot({ path: `${process.env.SHOTS}/f1-app.png`, fullPage: true });
      await card.scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollBy(0, -80));
      await page.screenshot({ path: `${process.env.SHOTS}/f1-app-screen.png` });
    }
  });

  test("Next up on the website: photo left, plan right", async ({ page }) => {
    await savedKm(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/festivals");
    const card = page.getByTestId("next-up-festival");
    await expect(card).toContainText("Aoleang Festival");
    await expect(card.getByTestId("ride-plan")).toContainText("380 km");
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/f1-web.png`, fullPage: true });
  });

  test("the website keeps its calendar", async ({ page }) => {
    await page.goto("/festivals");
    await expect(page.getByTestId("app-festivals")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "Festival calendar" })).toBeVisible();
  });
});
