import { test, expect } from "./fixtures";

/**
 * Planner cafe hint (R1.45e). The mocked route runs 92.79,26.63 → 92.3,27.1 →
 * 91.86,27.59, so a cafe at 92.545,26.865 sits right on it.
 */

const cafe = (n: number, name: string, coordinates: string) => ({
  id: `00000000-0000-4000-8000-0000000003${String(n).padStart(2, "0")}`,
  slug: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  location: "Bhalukpong",
  state: "Arunachal Pradesh",
  category: "cafe",
  description: null,
  best_time: "Year-round",
  biker_friendly: true,
  is_featured: false,
  images: null,
  image_credits: [],
  coordinates,
  verification: "verified",
});

const ON_ROUTE = cafe(1, "Pine Window Cafe", "(92.545,26.865)");
const FAR = cafe(2, "Far Hill Brews", "(94.1,25.67)");

const details = (id: string) => ({
  destination_id: id,
  opens_at: "07:00:00",
  closes_at: "18:00:00",
  closed_day: null,
  bike_parking: "plenty",
  road_note: null,
  status: "open",
  last_confirmed_at: new Date(Date.now() - 5 * 86_400_000).toISOString(),
  updated_at: new Date().toISOString(),
});

/** Answer only the route-hint lookup; the closed-for-good list stays empty. */
const detailsFor = (...ids: string[]) => ({ url }: { url: URL }) =>
  url.searchParams.get("status") ? [] : ids.map(details);

/** Requests for the hint's details (not the closed-for-good list every page makes). */
const hintAsks = (api: { sent: (m: string, p: string) => { url: URL }[] }) =>
  api.sent("GET", "/rest/v1/cafe_details").filter((c) => !c.url.searchParams.get("status"));

const hint = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Cafe stop on your route" }).filter({ visible: true });

test.describe("Planner cafe hint", () => {
  test("a cafe on the route can be added as a stop", async ({ page, api }) => {
    api.rest("GET", "destinations", () => [ON_ROUTE, FAR]);
    api.rest("GET", "cafe_details", detailsFor(ON_ROUTE.id));
    await page.goto("/plan?template=tawang-sela");

    await expect(hint(page)).toBeVisible();
    await expect(hint(page)).toContainText("Pine Window Cafe");
    await expect(hint(page)).toContainText("+5 min detour · opens 7 am");
    // Only the cafe near the line was asked about.
    const [ask] = hintAsks(api);
    expect(ask.url.searchParams.get("destination_id")).toContain(ON_ROUTE.id);
    expect(ask.url.searchParams.get("destination_id")).not.toContain(FAR.id);

    await hint(page).getByRole("button", { name: "Add stop" }).click();
    await expect(
      page.getByRole("button", { name: /^Pine Window Cafe\. tap to change this stop$/i }).filter({ visible: true }),
    ).toBeVisible();
    // On the trip now, so the hint goes away.
    await expect(hint(page)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("hiding the hint lasts for this trip", async ({ page, api }) => {
    api.rest("GET", "destinations", () => [ON_ROUTE]);
    api.rest("GET", "cafe_details", detailsFor(ON_ROUTE.id));
    await page.goto("/plan?template=tawang-sela");

    await hint(page).getByRole("button", { name: "Hide cafe suggestion" }).click();
    await expect(hint(page)).toHaveCount(0);
    // Same trip again (an unsaved trip is keyed by its start and end).
    await page.goto("/plan?template=tawang-sela");
    await expect(
      page.getByRole("button", { name: /^Bhalukpong\. tap to change this stop$/i }).filter({ visible: true }),
    ).toBeVisible();
    await expect(hint(page)).toHaveCount(0);
  });

  test("no cafe near the route: no hint and no cafe request", async ({ page, api }) => {
    api.rest("GET", "destinations", () => [FAR]);
    api.rest("GET", "cafe_details", detailsFor(FAR.id));
    await page.goto("/plan?template=tawang-sela");
    await expect(
      page.getByRole("button", { name: /^Bhalukpong\. tap to change this stop$/i }).filter({ visible: true }),
    ).toBeVisible();
    await expect(hint(page)).toHaveCount(0);
    expect(hintAsks(api)).toHaveLength(0);
  });
});
