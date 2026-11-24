import { test, expect, toast, signIn, type Api } from "./fixtures";
import type { BrowserContext } from "@playwright/test";

const STAY = {
  id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  name: "Dirang River Homestay",
  listing_type: "homestay",
  stay_type: "homestay",
  status: "verified",
  state: "Arunachal Pradesh",
  village: "Dirang",
  description: "Rooms by the river, ten minutes from the hot springs.",
  host_name: "Pema",
  host_community: "Monpa",
  host_phone: "919876543210",
  host_whatsapp: "919876543210",
  pending_host_phone: null,
  pending_host_whatsapp: null,
  host_checks: [],
  host_verified_at: "2026-11-01T00:00:00Z",
  owner_id: null,
  submitted_by: null,
  admin_edited_at: null,
  latitude: 27.3584,
  longitude: 92.2409,
  price_min: 1500,
  price_max: 2500,
  photos: [],
  image_url: null,
  has_bike_parking: true,
  has_hot_water: true,
  has_fireplace: false,
  network_reliability: "patchy",
  rating: null,
  review_count: 0,
  season_note: null,
  address: null,
  drive_mode: null,
  hours: null,
  vehicles: null,
  website: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};
const PATH = `/stays/dirang-river-homestay-${STAY.id}`;

function mockStay(api: Api) {
  api.rest("GET", "stays", () => [STAY]);
  api.rpc("record_listing_view", () => null);
}

/** Catches the WhatsApp tab instead of letting it leave the test. */
async function catchWhatsApp(context: BrowserContext) {
  const opened: string[] = [];
  await context.route("https://wa.me/**", (r) => {
    opened.push(r.request().url());
    return r.fulfill({ contentType: "text/html", body: "<title>WhatsApp</title>" });
  });
  return opened;
}

test.describe("Contact a stay", () => {
  test("call links straight to the host's number", async ({ page, api }) => {
    mockStay(api);
    await page.goto(PATH);
    await expect(page.getByRole("heading", { name: STAY.name })).toBeVisible();
    await expect(page.getByRole("link", { name: /call/i }).first()).toHaveAttribute("href", "tel:+919876543210");
    await expect.poll(() => api.sent("POST", "/rest/v1/rpc/record_listing_view")[0]?.body).toEqual({ p_listing: STAY.id });
  });

  test("a guest opens WhatsApp with the enquiry written out", async ({ page, context, api }) => {
    mockStay(api);
    const opened = await catchWhatsApp(context);
    await page.goto(PATH);
    await page.getByRole("button", { name: "WhatsApp" }).first().click();

    const dialog = page.getByRole("dialog", { name: `Message ${STAY.name}` });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Guests").fill("2");
    await dialog.getByRole("button", { name: "Open WhatsApp" }).click();

    await expect(toast(page, "WhatsApp is open")).toBeVisible();
    await expect.poll(() => opened.length).toBe(1);
    const url = new URL(opened[0]);
    expect(url.pathname).toBe("/919876543210");
    expect(url.searchParams.get("text")).toContain("Guests: 2");
    // Guests aren't logged anywhere.
    expect(api.sent("POST", "/rest/v1/enquiries")).toHaveLength(0);
  });

  test("a signed-in rider's enquiry is saved with a reference", async ({ page, context, api }) => {
    await signIn(context, api);
    mockStay(api);
    api.rest("POST", "enquiries", () => ({ status: 201, json: null }));
    const opened = await catchWhatsApp(context);
    await page.goto(PATH);
    await page.getByRole("button", { name: "WhatsApp" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Open WhatsApp" }).click();

    await expect(toast(page, /^Enquiry TW-[A-Z0-9]+ saved$/)).toBeVisible();
    await expect.poll(() => api.sent("POST", "/rest/v1/enquiries").length).toBe(1);
    const row = api.sent("POST", "/rest/v1/enquiries")[0].body as Record<string, unknown>;
    expect(row).toMatchObject({ channel: "whatsapp" });
    expect(String(row.reference)).toMatch(/^TW-/);
    await expect.poll(() => opened.length).toBe(1);
    expect(new URL(opened[0]).searchParams.get("text")).toContain(String(row.reference));
  });
});
