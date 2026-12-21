/**
 * Rent a bike (S4): /rentals lists agencies by town with bikes first, chips
 * filter them, WhatsApp opens Ask the agency with the message written out,
 * and old /stays rental links land here.
 */
import { test, expect, asApp, signIn, type Api } from "./fixtures";
import type { BrowserContext } from "@playwright/test";

const base = {
  listing_type: "vehicle_rental",
  stay_type: null,
  status: "verified",
  state: "Assam",
  village: "Guwahati",
  description: "",
  address: "Guwahati",
  hours: "Open 24 hours",
  host_whatsapp: null,
  photos: [],
  image_url: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};
const RENTALS = [
  { ...base, id: "aaaaaaaa-0000-4000-8000-000000000001", name: "Crazy Carz", host_phone: "084538 26474", vehicles: ["car"], drive_mode: "self_drive" },
  { ...base, id: "aaaaaaaa-0000-4000-8000-000000000002", name: "Country Rides", host_phone: "098640 12345", vehicles: ["bike"], drive_mode: "self_drive" },
  { ...base, id: "aaaaaaaa-0000-4000-8000-000000000003", name: "Zoom Northeast", host_phone: "0361 2345678", vehicles: ["car"], drive_mode: "with_driver" },
  { ...base, id: "aaaaaaaa-0000-4000-8000-000000000004", name: "Zoom Ride", village: "Charili", host_phone: "097060 11111", vehicles: ["bike"], drive_mode: "self_drive" },
];

function mockRentals(api: Api) {
  api.rest("GET", "stays", () => RENTALS);
}

async function catchWhatsApp(context: BrowserContext) {
  const opened: string[] = [];
  await context.route("https://wa.me/**", (r) => {
    opened.push(r.request().url());
    return r.fulfill({ contentType: "text/html", body: "<title>WhatsApp</title>" });
  });
  return opened;
}

test.describe("Rent a bike", () => {
  test("agencies by town, bikes first, and the chips filter", async ({ page, api }) => {
    mockRentals(api);
    await page.goto("/rentals");
    await expect(page.getByRole("heading", { level: 1, name: /^Rent a bike/ })).toBeVisible();

    const towns = page.getByTestId("rental-town");
    await expect(towns).toHaveCount(2);
    await expect(towns.first()).toContainText("Guwahati");
    await expect(towns.first().getByTestId("rental-row").first()).toContainText("Country Rides");
    await expect(page.getByTestId("before-you-rent")).toContainText("driving licence");

    await page.getByRole("button", { name: /^Cars/ }).click();
    await expect(page.getByTestId("rental-row")).toHaveCount(2);
    await page.getByRole("button", { name: "With driver" }).click();
    await expect(page.getByTestId("rental-row")).toHaveCount(1);
    await expect(page.getByTestId("rental-row")).toContainText("Zoom Northeast");
    // A landline: Call, but no WhatsApp.
    await expect(page.getByRole("button", { name: "WhatsApp Zoom Northeast" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Call Zoom Northeast" })).toHaveAttribute("href", "tel:+913612345678");
  });

  test("WhatsApp opens Ask the agency with the message written out", async ({ page, context, api }) => {
    mockRentals(api);
    const opened = await catchWhatsApp(context);
    await page.goto("/rentals");
    await page.getByRole("button", { name: "WhatsApp Country Rides" }).click();

    const sheet = page.getByRole("dialog", { name: "Ask Country Rides" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "More bikes" }).click();
    await sheet.getByRole("button", { name: "More bikes" }).click();
    await expect(sheet.getByLabel("Message to the agency")).toHaveValue(/We'd like to rent 2 bikes, self-drive\./);
    await sheet.getByRole("button", { name: "Send on WhatsApp" }).click();

    await expect.poll(() => opened.length).toBe(1);
    const url = new URL(opened[0]);
    expect(url.pathname).toBe("/919864012345");
    expect(url.searchParams.get("text")).toContain("Which bikes do you have, and what's the price a day?");
  });

  test("old rental links on /stays land on /rentals", async ({ page, api }) => {
    mockRentals(api);
    await page.goto("/stays?show=rentals");
    await expect(page).toHaveURL(/\/rentals$/);
    await page.goto("/stays#transport");
    await expect(page).toHaveURL(/\/rentals$/);
  });

  test("in the app: the bar says Rent a bike", async ({ page, context, api }) => {
    mockRentals(api);
    await asApp(page);
    await signIn(context, api);
    await page.goto("/rentals");
    await expect(page.locator("header").first()).toContainText("Rent a bike");
    await expect(page.getByTestId("rental-row").first()).toBeVisible();
  });
});
