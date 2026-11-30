import type { Page } from "@playwright/test";
import { test, expect, signIn, localDate } from "./fixtures";

/** "For you": suggestions with a reason on every card, "Not interested", and "Good in {Month}" when signed out. */

const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const place = (n: number, name: string, category: string, lngLat: [number, number], over: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`,
  slug: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  location: null,
  state: "Meghalaya",
  category,
  description: null,
  best_time: "Year-round",
  biker_friendly: true,
  is_featured: false,
  images: [`${PIXEL}#${n}`],
  image_credits: [],
  coordinates: `(${lngLat[0]},${lngLat[1]})`,
  verification: "verified",
  ...over,
});

const PLACES = [
  place(1, "Double Decker Root Bridge", "trek", [91.6806, 25.2483]),
  place(2, "Mawlynnong", "village", [91.9157, 25.2018]),
  place(3, "Dzukou Valley Trek", "trek", [94.0596, 25.5539], { state: "Nagaland" }),
  place(4, "Ziro Valley", "valley", [93.8282, 27.5449], { state: "Arunachal Pradesh" }),
  place(5, "Umiam Lake", "lake", [91.8867, 25.6553]),
];

const TRIP = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Root bridges",
  end_location: "Nongriat",
  status: "completed",
  updated_at: "2026-11-10T00:00:00Z",
  trip_data: {
    waypoints: [
      { id: "start", type: "start", name: "Shillong", lat: 25.5788, lng: 91.8933 },
      { id: "end", type: "end", name: "Double Decker Living Root Bridge", lat: 25.2483, lng: 91.6806 },
    ],
  },
};

const noSideScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test.describe("For you", () => {
  test.beforeEach(({ api }) => {
    api.rest("GET", "destinations", () => PLACES);
  });

  test("a rider with a past trip sees why each place is suggested, and can hide one", async ({ page, context, api }) => {
    await signIn(context, api);
    // Only the suggestions' query asks for trip_data; the home panels get nothing.
    api.rest("GET", "trips", ({ url }) => ((url.searchParams.get("select") ?? "").includes("trip_data") ? [TRIP] : []));
    await page.goto("/");

    const row = page.getByRole("list", { name: "Suggested places" });
    await expect(page.getByRole("heading", { name: "Because you planned Double Decker Root Bridge" })).toBeVisible();
    const cards = page.getByTestId("for-you-card");
    // Not the place the trip went to.
    await expect(row.getByRole("link", { name: "Double Decker Root Bridge" })).toHaveCount(0);

    // The reason is written on each card; the card opens the place.
    const trek = cards.filter({ has: page.getByRole("link", { name: "Dzukou Valley Trek" }) });
    await expect(trek.getByText("Because you planned Double Decker Root Bridge")).toBeVisible();
    await expect(trek.getByRole("link", { name: "Dzukou Valley Trek" })).toHaveAttribute("href", "/explore/dzukou-valley-trek");
    const near = cards.filter({ has: page.getByRole("link", { name: "Mawlynnong" }) });
    await expect(near.getByText("Near Double Decker Root Bridge")).toBeVisible();
    // No wall of buttons: planning lives on the place page.
    await expect(row.getByRole("link", { name: "Plan a trip here" })).toHaveCount(0);

    // Not interested hides it, with an Undo.
    await expect(cards).toHaveCount(4);
    await near.getByRole("button", { name: "Not interested in Mawlynnong" }).click();
    await expect(cards).toHaveCount(3);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(cards).toHaveCount(4);
    await near.getByRole("button", { name: "Not interested in Mawlynnong" }).click();
    await expect(cards).toHaveCount(3);
    await expect(row.getByRole("link", { name: "Mawlynnong" })).toHaveCount(0);

    // It stays hidden on this device.
    await page.reload();
    await expect(page.getByTestId("for-you-card")).toHaveCount(3);
    await noSideScroll(page);
  });

  test("signed out, it's what's good this month", async ({ page }) => {
    await page.goto("/");
    // India time, like the browser: CI runs in UTC, a month behind on the 1st before 05:30 IST.
    const month = MONTHS[Number(localDate(new Date()).slice(5, 7)) - 1];
    await expect(page.getByRole("heading", { name: `Good in ${month}` })).toBeVisible();
    const cards = page.getByTestId("for-you-card");
    await expect(cards.first().getByText(`Good in ${month}`)).toBeVisible();
    // It takes the featured places' spot, so the same places aren't shown twice.
    await expect(page.getByRole("heading", { name: "Places worth the ride" })).toHaveCount(0);
    await noSideScroll(page);
  });

  test("the planner's empty state offers three places to start with", async ({ page }) => {
    await page.goto("/plan");
    const picks = page.getByTestId("for-you-picks");
    await expect(picks.getByRole("button", { name: "Go here" })).toHaveCount(3);
    const first = picks.getByRole("listitem").first();
    const name = (await first.getByRole("heading").textContent())!.trim();
    await first.getByRole("button", { name: "Go here" }).click();
    // The destination is set and the hint goes away.
    await expect(picks).toHaveCount(0);
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  });
});
