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
  festival("f-a", "Aoleang Festival", later(3), later(6)),
  festival("f-b", "Losoong", later(10), later(12), { state: "Sikkim", venue: "Gangtok", date_status: "expected" }),
];

test.describe("App festivals", () => {
  test.beforeEach(async ({ api }) => {
    api.rest("GET", "northeast_events", () => EVENTS);
  });

  test("On now first, with the live festival as the lead card", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/festivals");
    const tabs = page.getByRole("tablist", { name: "Month" });
    await expect(tabs.getByRole("tab").first()).toHaveText("On now");
    await expect(tabs.getByRole("tab").first()).toHaveAttribute("aria-selected", "true");
    const lead = page.getByTestId("festival-lead");
    await expect(lead).toContainText("Hornbill Festival");
    await expect(lead).toContainText(/On now · till/);
    await expect(lead).toContainText("Nagaland ILP");
  });

  test("a month chip shows that month: lead card, then the rest with honest dates", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/festivals");
    await page.getByRole("tablist", { name: "Month" }).getByRole("tab").nth(1).click();
    await expect(page.getByTestId("festival-lead")).toContainText("Aoleang Festival");
    await expect(page.getByRole("heading", { name: "Later this month" })).toBeVisible();
    const row = page.getByTestId("festival-row");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Losoong");
    await expect(row).toContainText("usual dates");
  });

  test("the website keeps its calendar", async ({ page }) => {
    await page.goto("/festivals");
    await expect(page.getByTestId("app-festivals")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "Festival calendar" })).toBeVisible();
  });
});
