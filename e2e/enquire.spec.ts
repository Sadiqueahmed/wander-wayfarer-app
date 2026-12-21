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

  test("a guest asks the host: the sheet writes the message", async ({ page, context, api }) => {
    mockStay(api);
    const opened = await catchWhatsApp(context);
    await page.goto(PATH);
    await page.getByRole("button", { name: "Ask on WhatsApp" }).first().click();

    const sheet = page.getByRole("dialog", { name: "Ask Dirang River Homestay" });
    await expect(sheet).toBeVisible();
    // No trip: it starts at one rider on one bike for one night.
    await expect(sheet.getByLabel("Message to the host")).toHaveValue(/I'm riding alone on my bike, staying 1 night\./);
    await sheet.getByRole("button", { name: "More riders" }).click();
    await expect(sheet.getByLabel("Message to the host")).toHaveValue(/We're 2 riders on 1 bike, staying 1 night\./);
    await sheet.getByRole("button", { name: "Send on WhatsApp" }).click();

    await expect.poll(() => opened.length).toBe(1);
    const url = new URL(opened[0]);
    expect(url.pathname).toBe("/919876543210");
    expect(url.searchParams.get("text")).toContain("Is a room free? Is the bike parking covered? What's the price with dinner?");
    // Guests aren't logged anywhere.
    expect(api.sent("POST", "/rest/v1/enquiries")).toHaveLength(0);
  });

  test("cars too: By car asks about car parking, with people and cars", async ({ page, context, api }) => {
    mockStay(api);
    const opened = await catchWhatsApp(context);
    await page.goto(PATH);
    await page.getByRole("button", { name: "Ask on WhatsApp" }).first().click();
    const sheet = page.getByRole("dialog", { name: "Ask Dirang River Homestay" });
    await sheet.getByRole("radio", { name: "By car" }).click();
    await expect(sheet.getByRole("radio", { name: "By car" })).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("button", { name: "More people" }).click();
    await sheet.getByRole("button", { name: "More people" }).click();
    const msg = sheet.getByLabel("Message to the host");
    await expect(msg).toHaveValue(/We're 3 people in 1 car, staying 1 night\./);
    await expect(msg).toHaveValue(/Is there parking for the car\?/);
    await expect(msg).not.toHaveValue(/bike/);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/cars-${test.info().project.name}.png` });
    await sheet.getByRole("button", { name: "Send on WhatsApp" }).click();
    await expect.poll(() => opened.length).toBe(1);
    expect(new URL(opened[0]).searchParams.get("text")).toContain("Is there parking for the car?");
  });

  test("a signed-in rider's enquiry is saved with a reference", async ({ page, context, api }) => {
    await signIn(context, api);
    mockStay(api);
    api.rest("GET", "trips", () => []);
    api.rest("POST", "enquiries", () => ({ status: 201, json: null }));
    const opened = await catchWhatsApp(context);
    await page.goto(PATH);
    await page.getByRole("button", { name: "Ask on WhatsApp" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Send on WhatsApp" }).click();

    await expect.poll(() => api.sent("POST", "/rest/v1/enquiries").length).toBe(1);
    const row = api.sent("POST", "/rest/v1/enquiries")[0].body as Record<string, unknown>;
    expect(row).toMatchObject({ channel: "whatsapp" });
    expect(String(row.reference)).toMatch(/^TW-/);
    await expect.poll(() => opened.length).toBe(1);
    expect(new URL(opened[0]).searchParams.get("text")).toContain(String(row.reference));
  });

  test("the sheet starts from the rider's trip, and the night goes into it", async ({ page, context, api }) => {
    await signIn(context, api);
    mockStay(api);
    const iso = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    const day = (id: string, lat: number, lng: number) => ({
      id,
      items: [
        { id: `leg-${id}`, type: "leg", title: "Ride" },
        { id: `arr-${id}`, type: "note", title: "Arrive", lat, lng },
        { id: `lodging-${id}`, type: "lodging", title: "Find accommodation" },
      ],
      summary: { distanceKm: 200, durationMin: 300, estimatedCost: 0 },
    });
    const TRIP = {
      id: "77777777-7777-4777-8777-777777777777",
      user_id: "user-1",
      title: "Tawang in the cold",
      start_location: "Guwahati",
      end_location: "Tawang",
      start_date: iso(10),
      end_date: iso(12),
      travelers: 2,
      vehicle_type: "bike",
      status: "planned",
      is_public: false,
      trip_data: { waypoints: [], routeData: {}, dayPlans: [day("a", 26.62, 92.8), day("b", 27.36, 92.24), day("c", 27.58, 91.86)] },
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
      waypoints: [],
    };
    api.rest("GET", "trips", () => [TRIP]);
    api.rest("PATCH", "trips", (call) => ({ json: { ...TRIP, ...(call.body as object) } }));
    await page.goto(PATH);
    await page.getByRole("button", { name: "Ask on WhatsApp" }).first().click();

    const sheet = page.getByRole("dialog", { name: "Ask Dirang River Homestay" });
    await expect(sheet.getByLabel("Date")).toHaveValue(iso(11));
    await expect(sheet.getByLabel("Message to the host")).toHaveValue(/We're 2 riders on 2 bikes, reaching Dirang on .+ for 1 night\./);
    await sheet.getByRole("button", { name: "Add this night to my trip" }).click();

    await expect(toast(page, "Added to day 2 of your trip")).toBeVisible();
    const patch = api.sent("PATCH", "/rest/v1/trips")[0].body as { trip_data: { dayPlans: { items: { type: string; title: string }[] }[] } };
    const lodging = patch.trip_data.dayPlans[1].items.filter((i) => i.type === "lodging");
    expect(lodging).toEqual([expect.objectContaining({ title: "Night at Dirang River Homestay" })]);
  });
});
