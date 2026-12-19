import { test, expect, asApp, localDate, signIn } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * R1.61b: one title per screen in the app. Tab roots keep their large title;
 * every other screen has only the app bar's title and back arrow: no second
 * big title, no eyebrow, no in-page back link. A page about one thing (a
 * festival) keeps its big name, and the bar shows that name, not "Explore".
 */

const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const FESTIVAL = {
  id: "f-dong",
  slug: "dong-test",
  name: "Sunrise Festival, Dong",
  edition_year: day(10).getFullYear(),
  start_date: localDate(day(10)),
  end_date: localDate(day(12)),
  date_status: "confirmed",
  source_url: null,
  state: "Arunachal Pradesh",
  venue: "Dong Valley, near Walong",
  plan_destination: "Walong, Arunachal Pradesh",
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
};

const bar = (page: Page) => page.locator("header").first();

/** Big headings a rider can actually see (sr-only ones are 1px). */
const bigTitles = (page: Page) =>
  page.locator("main h1, [data-testid] h1, h1").evaluateAll((els) =>
    els.filter((el) => (el as HTMLElement).offsetHeight > 4 && !el.closest(".sr-only")).map((el) => el.textContent?.trim()),
  );

test.describe("App titles", () => {
  test.beforeEach(async ({ page, context, api }) => {
    api.rest("GET", "northeast_events", () => [FESTIVAL]);
    await asApp(page);
    await signIn(context, api);
  });

  for (const [path, title] of [
    ["/notifications", "Notifications"],
    ["/festivals", "Festivals"],
    ["/permits", "Permits"],
    ["/offline", "Offline trips"],
    ["/saved", "Saved"],
  ] as const) {
    test(`${path}: the bar's title is the only one`, async ({ page }) => {
      await page.goto(path);
      await expect(bar(page)).toContainText(title);
      await expect(bar(page).getByRole("button", { name: "Back" })).toBeVisible();
      // Still there for screen readers, but not a second big title.
      await expect(page.getByRole("heading", { level: 1, name: title }).first()).toBeAttached();
      await expect.poll(() => bigTitles(page)).not.toContain(title);
      // No website eyebrows or in-page back links.
      for (const eyebrow of ["Plan", "You", "Explore"]) await expect(page.locator("main p.uppercase", { hasText: new RegExp(`^${eyebrow}$`) })).toHaveCount(0);
      await expect(page.getByRole("link", { name: /^(All places|Festival calendar)$/ })).toHaveCount(0);
    });
  }

  test("a festival keeps its big name, and the bar names it once you scroll", async ({ page }) => {
    await page.goto(`/festivals/${FESTIVAL.slug}`);
    await expect(page.getByRole("heading", { level: 1, name: FESTIVAL.name })).toBeVisible();
    await expect(page.getByRole("link", { name: "Festival calendar" })).toHaveCount(0);
    await expect(page.getByText(/^Festival · Arunachal Pradesh$/)).toHaveCount(0);
    await page.mouse.wheel(0, 900);
    await expect(bar(page)).toContainText(FESTIVAL.name);
    await expect(bar(page)).not.toContainText("Explore");
  });

  test("the offline empty state has a readable Plan a trip and plain words", async ({ page }) => {
    await page.goto("/offline");
    const plan = page.getByRole("link", { name: "Plan a trip" });
    await expect(plan).toBeVisible();
    const [fg, bg] = await plan.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
    expect(fg).not.toBe(bg);
    await expect(page.getByText("Route intelligence")).toHaveCount(0);
  });

  test("the bar never shows the last screen's title while a new one loads", async ({ page }) => {
    await page.goto("/permits");
    await expect(bar(page)).toContainText("Permits");
    await page.goto("/cafes");
    await expect(bar(page)).toContainText("Cafes");
    await expect(bar(page)).not.toContainText("Coffee rides");
  });
});
