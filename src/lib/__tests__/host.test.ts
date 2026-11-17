import { describe, expect, it } from "vitest";
import {
  contactPatch,
  fitWithin,
  formFromListing,
  listingPatch,
  hasPendingContact,
  listingPhotos,
  movePhoto,
  photosPatch,
  sinceDay,
  statsFor,
  summarizeStats,
} from "@/lib/listings/host";
import type { Stay } from "@/types/stay";

const BASE = "https://x.supabase.co";
const ID = "aaaaaaaa-0000-4000-8000-000000000001";

describe("photos", () => {
  it("uses stored photos, cover first, or falls back to image_url", () => {
    expect(listingPhotos({ photos: [`${ID}/a.jpg`, `${ID}/b.jpg`], image_url: "old" }, BASE)).toEqual([
      `${BASE}/storage/v1/object/public/listing-photos/${ID}/a.jpg`,
      `${BASE}/storage/v1/object/public/listing-photos/${ID}/b.jpg`,
    ]);
    expect(listingPhotos({ photos: [], image_url: "https://img/x.jpg" }, BASE)).toEqual(["https://img/x.jpg"]);
    expect(listingPhotos({ photos: [], image_url: null }, BASE)).toEqual([]);
  });
  it("keeps the cover in step with the first photo", () => {
    expect(photosPatch([`${ID}/b.jpg`, `${ID}/a.jpg`], BASE)).toEqual({
      photos: [`${ID}/b.jpg`, `${ID}/a.jpg`],
      image_url: `${BASE}/storage/v1/object/public/listing-photos/${ID}/b.jpg`,
    });
    expect(photosPatch([], BASE)).toEqual({ photos: [], image_url: null });
  });
  it("moves a photo to the front", () => {
    expect(movePhoto(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(movePhoto(["a", "b"], 0, 9)).toEqual(["b", "a"]);
  });
  it("shrinks big photos and leaves small ones", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(1080, 1920)).toEqual({ width: 900, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("stats", () => {
  it("adds up views and enquiries per listing", () => {
    const s = summarizeStats({
      views: [
        { listing_id: "a", day: "2026-11-08", views: 3 },
        { listing_id: "a", day: "2026-11-09", views: 2 },
      ],
      enquiries: [
        { listing_id: "a", channel: "whatsapp", created_at: "" },
        { listing_id: "a", channel: "call", created_at: "" },
        { listing_id: "b", channel: "whatsapp", created_at: "" },
      ],
    });
    expect(s.a).toEqual({ views: 5, enquiries: 2, whatsapp: 1, calls: 1 });
    expect(s.b).toEqual({ views: 0, enquiries: 1, whatsapp: 1, calls: 0 });
    expect(statsFor(s, "zzz")).toEqual({ views: 0, enquiries: 0, whatsapp: 0, calls: 0 });
  });
  it("finds the window start", () => {
    expect(sinceDay(30, new Date("2026-11-09T12:00:00Z"))).toBe("2026-10-10");
  });
});

describe("contactPatch", () => {
  const live = { status: "verified", host_phone: "98620 12345", host_whatsapp: null };
  it("changes an unpublished listing's numbers straight away", () => {
    expect(contactPatch({ ...live, status: "pending" }, { phone: " 98620  11111 ", whatsapp: "" })).toEqual({
      host_phone: "98620 11111",
      host_whatsapp: null,
    });
  });
  it("holds a live listing's new numbers for review", () => {
    expect(contactPatch(live, { phone: "98620 11111", whatsapp: "98620 22222" })).toEqual({
      pending_host_phone: "98620 11111",
      pending_host_whatsapp: "98620 22222",
    });
  });
  it("sends nothing pending when the numbers are unchanged", () => {
    expect(contactPatch(live, { phone: "98620  12345", whatsapp: "" })).toEqual({ pending_host_phone: null, pending_host_whatsapp: null });
  });
  it("asks to remove a number with an empty pending value", () => {
    const p = contactPatch(live, { phone: "", whatsapp: "" });
    expect(p).toEqual({ pending_host_phone: "", pending_host_whatsapp: null });
    expect(hasPendingContact({ pending_host_phone: "", pending_host_whatsapp: null })).toBe(true);
    expect(hasPendingContact({ pending_host_phone: null, pending_host_whatsapp: null })).toBe(false);
  });
  it("applies an admin's change to a live listing at once and clears any waiting one", () => {
    expect(contactPatch(live, { phone: "98620 11111", whatsapp: "" }, true)).toEqual({
      host_phone: "98620 11111",
      host_whatsapp: null,
      pending_host_phone: null,
      pending_host_whatsapp: null,
    });
  });
});

const stay = {
  id: ID,
  name: "Riverside Hut",
  village: "Dawki",
  state: "Meghalaya",
  listing_type: "homestay",
  stay_type: "bamboo_hut",
  status: "verified",
  description: null,
  season_note: null,
  address: null,
  hours: null,
  website: null,
  host_name: "Kong Iba",
  host_community: null,
  host_phone: "98620 12345",
  host_whatsapp: null,
  pending_host_phone: null,
  pending_host_whatsapp: null,
  price_min: 1500,
  price_max: 2500,
  has_bike_parking: true,
  has_hot_water: false,
  has_fireplace: false,
  network_reliability: "patchy",
  vehicles: null,
  drive_mode: null,
  latitude: 25.18,
  longitude: 92.02,
  photos: [],
  image_url: null,
} as unknown as Stay;

describe("listingPatch", () => {
  it("round-trips an untouched form without asking for a number change", () => {
    const r = listingPatch(stay, formFromListing(stay));
    expect("patch" in r && r.patch).toMatchObject({
      name: "Riverside Hut",
      price_min: 1500,
      pending_host_phone: null,
      latitude: 25.18,
      longitude: 92.02,
    });
  });
  it("marks an admin's save so the sheet importer leaves the stay alone; a host's save doesn't", () => {
    const asAdmin = listingPatch(stay, formFromListing(stay), true);
    expect("patch" in asAdmin && typeof asAdmin.patch.admin_edited_at).toBe("string");
    const asHost = listingPatch(stay, formFromListing(stay));
    expect("patch" in asHost && "admin_edited_at" in asHost.patch).toBe(false);
  });
  it("shows a waiting number in the form", () => {
    expect(formFromListing({ ...stay, pending_host_phone: "90000 00000" }).phone).toBe("90000 00000");
  });
  it("validates", () => {
    const f = formFromListing(stay);
    expect(listingPatch(stay, { ...f, name: "X" })).toEqual({ error: expect.stringMatching(/name/) });
    expect(listingPatch(stay, { ...f, price_min: "abc" })).toEqual({ error: expect.stringMatching(/rupees/) });
    expect(listingPatch(stay, { ...f, price_min: "3000" })).toEqual({ error: expect.stringMatching(/highest/) });
    expect(listingPatch(stay, { ...f, website: "http://x.com" })).toEqual({ error: expect.stringMatching(/https/) });
    expect(listingPatch(stay, { ...f, phone: "call me" })).toEqual({ error: expect.stringMatching(/phone/) });
  });
  it("accepts prices with commas and the rupee sign; trims text", () => {
    const r = listingPatch(stay, { ...formFromListing(stay), price_min: "₹1,200", season_note: "  Closed in January  " });
    expect("patch" in r && r.patch).toMatchObject({ price_min: 1200, season_note: "Closed in January" });
  });
  it("needs vehicles and a driving mode for rentals and skips stay fields", () => {
    const rental = { ...stay, listing_type: "vehicle_rental", stay_type: null, vehicles: ["car"], drive_mode: "both" } as unknown as Stay;
    const f = formFromListing(rental);
    expect(listingPatch(rental, { ...f, vehicles: [] })).toEqual({ error: expect.stringMatching(/vehicle/) });
    const r = listingPatch(rental, f);
    expect("patch" in r && r.patch).toMatchObject({ vehicles: ["car"], drive_mode: "both" });
    expect("patch" in r && "price_min" in r.patch).toBe(false);
  });
});
