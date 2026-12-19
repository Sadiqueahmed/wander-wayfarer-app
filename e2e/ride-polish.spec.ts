import { test, expect, signIn, RIDER, type Api } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * R1.57b, the riding screen. From the owner's phone test (2026-12-19): the
 * join code sits right above the map (it was lost mid-page), End ride is in
 * the header, ATM and signal are one line each, the trip and offline data live
 * in Ride details, and a long place name never runs out of its box.
 * The test GPS is Tawang (playwright.config.ts).
 */

const RIDE_ID = "d0000000-0000-4000-8000-000000000058";
const LONG = "Arunodaya Path, Kumarpara, Near the Old Tawang Monastery Gate";
const LINE = Array.from({ length: 41 }, (_, i) => ({ lat: 27.586 + i * 0.005, lng: 91.859 }));

function inRide(api: Api, opts: { owner?: boolean } = {}) {
  const owner = opts.owner ?? true;
  api.rpc("my_active_live_ride", () => ({ json: RIDE_ID }));
  api.rest("GET", "live_rides", () => [
    {
      id: RIDE_ID,
      owner_id: owner ? RIDER.id : "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      title: "Tawang to Bum La",
      join_code: "K7MPQ2",
      event_id: null,
      route: LINE,
      // The first stop is where the test GPS is, so "Reached …" shows with the long name.
      stops: [
        { name: LONG, lat: 27.586, lng: 91.859 },
        { name: "Bum La", lat: 27.786, lng: 91.859 },
      ],
      regroup_stops: [],
      sweep_user_id: null,
      started_at: new Date(Date.now() - 72 * 60_000).toISOString(),
      status: "active",
      route_version: 1,
      route_changed_at: null,
      previous_route: null,
      destination: null,
      expected_at: null,
    },
  ]);
  api.rest("GET", "live_ride_members", () => [
    { user_id: RIDER.id, joined_at: "2026-12-19T08:00:00Z" },
    { user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", joined_at: "2026-12-19T08:00:00Z" },
  ]);
  api.rest("GET", "live_positions", () => []);
  api.rest("GET", "sos_requests", () => []);
  api.rest("GET", "live_checkins", () => [
    { id: "c1", ride_id: RIDE_ID, user_id: RIDER.id, text: `Reached ${LONG}`, created_at: new Date().toISOString() },
  ]);
  api.rest("GET", "live_watch_links", () => []);
  api.rest("GET", "trips", () => []);
  api.rpc("update_live_position", () => ({ json: null }));
  api.rpc("leave_live_ride", () => ({ json: null }));
  api.rpc("end_live_ride", () => ({ json: null }));
}

async function osm(page: Page) {
  await page.route(/\/api\/interpreter$/, (route) =>
    route.fulfill({
      json: {
        elements: [
          { type: "node", id: 21, lat: 27.62, lon: 91.8591, tags: { amenity: "fuel", name: `IOCL ${LONG}` } },
          { type: "node", id: 22, lat: 27.6, lon: 91.8592, tags: { amenity: "atm", name: "SBI ATM Tawang" } },
        ],
      },
      headers: { "access-control-allow-origin": "*" },
    }),
  );
}

test("the join code sits right above the map, and Share sends the invite", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api);
  await osm(page);
  await page.goto("/road/ride");

  const bar = page.getByTestId("ride-bar");
  await expect(bar.getByText("Tawang to Bum La")).toBeVisible();
  await expect(bar.getByText(/1h 12m · 2 riders/)).toBeVisible();
  await expect(bar.getByText("K7MPQ2")).toBeVisible();

  // Above the map, not in the middle of the page.
  const map = page.locator(".mapboxgl-map, [data-testid=ride-map]").first();
  if (await map.count()) {
    const b = (await bar.boundingBox())!;
    const m = (await map.boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(m.y + 1);
  }
  // Not repeated in the group card.
  await expect(page.getByRole("region", { name: "Ride together" }).getByText("K7MPQ2")).toHaveCount(0);

  await page.evaluate(() => {
    (window as unknown as { __shared: unknown[] }).__shared = [];
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: (d: unknown) => {
        (window as unknown as { __shared: unknown[] }).__shared.push(d);
        return Promise.resolve();
      },
    });
  });
  await bar.getByRole("button", { name: /Share the join code/ }).click();
  const shared = await page.evaluate(() => (window as unknown as { __shared: { text?: string }[] }).__shared);
  expect(shared).toHaveLength(1);
  expect(JSON.stringify(shared[0])).toContain("K7MPQ2");
});

test("End ride is in the header and opens the end-of-ride sheet (R1.57c)", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api);
  await osm(page);
  await page.goto("/road/ride");

  const header = page.locator("header").first();
  const end = header.getByRole("button", { name: "End ride" });
  await expect(end).toBeVisible();
  await end.click();
  const sheet = page.getByTestId("end-ride-sheet");
  await expect(sheet.getByRole("button", { name: /I've arrived safe/ })).toBeVisible();
  expect(api.sent("POST", "/rpc/end_live_ride").length + api.sent("POST", "/rpc/leave_live_ride").length).toBe(0);
  // The other rider hasn't arrived, so it ends for everyone.
  await sheet.getByRole("button", { name: "End ride for everyone" }).click();
  await expect(page.getByText("Ride ended. Everyone's positions are deleted.")).toBeVisible();
  expect(api.sent("POST", "/rpc/end_live_ride")).toHaveLength(1);
});

test("a rider who didn't start it sees Leave, not End ride", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api, { owner: false });
  await osm(page);
  await page.goto("/road/ride");
  await expect(page.locator("header").first().getByRole("button", { name: "Leave" })).toBeVisible();
  await expect(page.getByRole("button", { name: "End ride" })).toHaveCount(0);
});

test("ATM and signal are one line each; a tap opens the detail", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api);
  await osm(page);
  await page.goto("/road/ride");

  const more = page.getByRole("region", { name: "More ahead" });
  const atm = more.getByRole("button", { name: /ATM/ });
  await expect(atm).toContainText("SBI ATM Tawang");
  await expect(atm).toHaveAttribute("aria-expanded", "false");
  await expect(more.getByRole("region", { name: "Next ATM" })).toHaveCount(0);
  await atm.click();
  await expect(atm).toHaveAttribute("aria-expanded", "true");
  await expect(more.getByRole("region", { name: "Next ATM" }).getByRole("link", { name: "Directions" })).toBeVisible();
  await expect(more.getByRole("button", { name: /Signal/ })).toBeVisible();
});

test("trip and offline data move into Ride details during a ride", async ({ page, context, api }) => {
  await signIn(context, api);
  inRide(api);
  await osm(page);
  await page.goto("/road/ride");

  await expect(page.getByText(/Ride Mode follows you only while this screen is open/)).toHaveCount(0);
  await page.getByRole("button", { name: /Ride details/ }).click();
  const sheet = page.getByRole("dialog", { name: "Ride details" });
  await expect(sheet.getByRole("region", { name: "Your trip" })).toBeVisible();
  await expect(sheet.getByText(/Ride Mode follows you only while this screen is open/)).toBeVisible();
});

test.describe("at 360 px", () => {
  test.use({ viewport: { width: 360, height: 780 } });

  test("a long place name never runs out of its box", async ({ page, context, api }) => {
    await signIn(context, api);
    inRide(api);
    await osm(page);
    await page.goto("/road/ride");

    const chip = page.getByRole("button", { name: `Reached ${LONG}` });
    await expect(chip).toBeVisible();
    await page.getByRole("button", { name: "Fuel", exact: true }).click();
    await expect(page.getByRole("region", { name: "Fuel ahead" }).getByText(`IOCL ${LONG}`)).toBeVisible();

    // Every element inside a Ride Mode card stays inside that card.
    const spills = await page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll<HTMLElement>(".ride-card").forEach((card) => {
        const c = card.getBoundingClientRect();
        card.querySelectorAll<HTMLElement>("*").forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (getComputedStyle(el).position === "fixed") return;
          if (r.right > c.right + 1 || r.left < c.left - 1) out.push(`${card.getAttribute("aria-label") ?? "card"}: ${(el.textContent ?? el.tagName).slice(0, 40)}`);
        });
      });
      return out;
    });
    expect(spills).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});
