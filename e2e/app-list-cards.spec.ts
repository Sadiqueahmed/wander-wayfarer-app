import { test, expect, asApp, signIn } from "./fixtures";

/**
 * R1.61c: calm list cards in the app. A trip is one card (name, "Guwahati →
 * Tawang", dates, a chip) that opens the trip, with Edit and Delete in a ⋯ menu;
 * a stay with no photo is a compact text card, not an empty photo box.
 */

const TRIP = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-0000000000c1",
  title: "Tawang in March",
  description: null,
  start_location: "Arunodoi Path Ghoramara Road 17a, Guwahati, Assam 781001, India",
  end_location: "Tawang, Arunachal Pradesh",
  start_date: "2099-03-12",
  end_date: "2099-03-18",
  status: "planned",
  total_distance: 510,
  user_id: "x",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

test.describe("App list cards", () => {
  test("My trips: one card per trip, actions in a menu", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    api.rest("GET", "trips", () => [TRIP]);
    await page.goto("/me/trips");
    const card = page.getByTestId("app-trip-card").first();
    await expect(card).toContainText("Tawang in March");
    await expect(card).toContainText("Guwahati → Tawang");
    await expect(card).toContainText("Planned");
    await expect(card).not.toContainText("Ghoramara");
    // No button wall on the card.
    await expect(card.getByText("Edit Itinerary")).toHaveCount(0);
    await expect(card.getByText("Delete trip")).toHaveCount(0);
    await expect(card.getByRole("link", { name: /Tawang in March/ })).toHaveAttribute("href", `/trips/${TRIP.id}`);

    await card.getByRole("button", { name: "More for Tawang in March" }).click();
    await expect(page.getByRole("menuitem", { name: "Edit route" })).toBeVisible();
    await page.getByRole("menuitem", { name: "Delete trip" }).click();
    await expect(page.getByRole("alertdialog")).toContainText('Delete "Tawang in March"?');
  });

  test("Stays: no photo means a compact text card", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    api.rest("GET", "stays", () => [
      {
        id: "dddddddd-dddd-4ddd-8ddd-0000000000c2",
        name: "Mechuka Wood House",
        listing_type: "homestay",
        stay_type: "homestay",
        status: "verified",
        state: "Arunachal Pradesh",
        village: "Mechuka",
        owner_id: null,
        image_url: null,
        price_min: 1500,
        price_max: 1500,
        rating: null,
        review_count: 0,
        created_at: "2026-11-01T00:00:00Z",
        updated_at: "2026-11-01T00:00:00Z",
      },
    ]);
    await page.goto("/stays");
    const card = page.getByTestId("app-stay-card").filter({ hasText: "Mechuka Wood House" }).first();
    await expect(card).toContainText("Checked");
    await expect(card.locator("img")).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Save Mechuka Wood House" })).toBeVisible();
    const box = await card.boundingBox();
    expect(box!.height).toBeLessThan(160);
  });
});

test("the website keeps its trip card buttons", async ({ page, context, api }) => {
  await signIn(context, api);
  api.rest("GET", "trips", () => [TRIP]);
  await page.goto("/me?tab=trips");
  await expect(page.getByText("Edit Itinerary").first()).toBeVisible();
  await expect(page.getByTestId("app-trip-card")).toHaveCount(0);
});
