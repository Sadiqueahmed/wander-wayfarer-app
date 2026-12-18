import { describe, expect, it } from "vitest";
import {
  canContact,
  stayTrustLine,
  dialDigits,
  filterStays,
  isStayKind,
  listingIdFromParam,
  listingPath,
  parseAmenities,
  sameIds,
  placeLine,
  safeWebsite,
  slugifyName,
  trustOf,
  websiteLabel,
} from "@/lib/listings/stays";
import type { Stay } from "@/types/stay";

const ID = "3f2b8c1e-9a4d-4e7b-8c21-0d5f6a7b8c9d";

const stay = (over: Partial<Stay>): Stay =>
  ({
    id: ID, name: "Riverside Bamboo Hut", village: "Dawki", state: "Meghalaya", listing_type: "homestay",
    stay_type: "bamboo_hut", status: "verified", description: "Over the Umngot.", host_name: "Kong Ibashisha",
    host_community: "Khasi", host_phone: null, host_whatsapp: null, has_bike_parking: true, has_hot_water: false,
    has_fireplace: false, network_reliability: "patchy", latitude: 25.18, longitude: 92.02, price_min: 1500,
    price_max: null, image_url: null, address: null, hours: null, website: null, vehicles: null, drive_mode: null,
    submitted_by: null, created_at: "2026-11-08", updated_at: "2026-11-08",
    ...over,
  }) as Stay;

describe("listing URLs", () => {
  it("puts a readable name before the permanent id", () => {
    expect(listingPath({ id: ID, name: "Riverside Bamboo Hut" })).toBe(`/stays/riverside-bamboo-hut-${ID}`);
  });

  it("drops accents and symbols, and falls back to the bare id", () => {
    expect(slugifyName("Café Ñandú & Sons!!")).toBe("cafe-nandu-sons");
    expect(listingPath({ id: ID, name: "———" })).toBe(`/stays/${ID}`);
  });

  it("keeps slugs short without a trailing dash", () => {
    const s = slugifyName("a".repeat(59) + " bcd");
    expect(s.length).toBeLessThanOrEqual(60);
    expect(s.endsWith("-")).toBe(false);
  });

  it("reads the id from any slug, old or new", () => {
    expect(listingIdFromParam(`riverside-bamboo-hut-${ID}`)).toBe(ID);
    expect(listingIdFromParam(`old-name-${ID.toUpperCase()}`)).toBe(ID);
    expect(listingIdFromParam(ID)).toBe(ID);
    expect(listingIdFromParam("riverside-bamboo-hut")).toBeNull();
    expect(listingIdFromParam(undefined)).toBeNull();
    expect(listingIdFromParam(`${ID}-extra`)).toBeNull();
  });

  it("round-trips", () => {
    const path = listingPath({ id: ID, name: "Ziro Apatani Home" });
    expect(listingIdFromParam(path.replace("/stays/", ""))).toBe(ID);
  });
});

describe("filters", () => {
  const list = [
    stay({ id: "a", name: "Riverside Bamboo Hut" }),
    stay({ id: "b", name: "Loktak Floating Hut", village: "Moirang", state: "Manipur", has_hot_water: true, network_reliability: "good" }),
    stay({ id: "c", name: "Pine Camp", listing_type: "camp", stay_type: "eco_camp", has_bike_parking: false, has_fireplace: true }),
    stay({ id: "d", name: "Town Guesthouse", listing_type: "guesthouse", stay_type: null, host_name: "Mr Ao", host_community: "Ao Naga" }),
  ];
  const none = { q: "", state: null, kind: null, amenities: [] };
  const ids = (f: Partial<typeof none>) => filterStays(list, { ...none, ...f }).map((s) => s.id);

  it("passes everything with no filters", () => expect(ids({})).toEqual(["a", "b", "c", "d"]));
  it("filters by state", () => expect(ids({ state: "Manipur" })).toEqual(["b"]));
  it("filters by kind", () => expect(ids({ kind: "camp" })).toEqual(["c"]));
  it("needs every amenity asked for", () => {
    expect(ids({ amenities: ["bike"] })).toEqual(["a", "b", "d"]);
    expect(ids({ amenities: ["bike", "hotwater"] })).toEqual(["b"]);
    expect(ids({ amenities: ["fire"] })).toEqual(["c"]);
    expect(ids({ amenities: ["signal"] })).toEqual(["b"]);
  });
  it("searches name, village, host and community", () => {
    expect(ids({ q: "loktak" })).toEqual(["b"]);
    expect(ids({ q: "MOIRANG" })).toEqual(["b"]);
    expect(ids({ q: "ao naga" })).toEqual(["d"]);
    expect(ids({ q: "  " })).toEqual(["a", "b", "c", "d"]);
  });

  it("parses amenity params and ignores junk", () => {
    expect(parseAmenities("fire,bike,wifi")).toEqual(["bike", "fire"]);
    expect(parseAmenities(null)).toEqual([]);
  });

  it("only accepts stay kinds", () => {
    expect(isStayKind("camp")).toBe(true);
    expect(isStayKind("vehicle_rental")).toBe(false);
    expect(isStayKind(null)).toBe(false);
  });
});

describe("trust and contact", () => {
  it("only verified listings can be contacted", () => {
    expect(canContact(stay({ status: "verified" }))).toBe(true);
    expect(canContact(stay({ status: "pending" }))).toBe(false);
    expect(trustOf(stay({ status: "pending" }))).toBe("pending");
    expect(trustOf(stay({ status: "rejected" }))).toBe("pending");
  });

  it("normalises numbers for tel: and wa.me", () => {
    expect(dialDigits("98620 12345")).toBe("919862012345");
    expect(dialDigits("084538 26474")).toBe("918453826474");
    expect(dialDigits("+91 98620-12345")).toBe("919862012345");
    expect(dialDigits("12345")).toBeNull();
    expect(dialDigits(null)).toBeNull();
  });

  it("shows https websites only", () => {
    expect(safeWebsite("https://www.example.com/stay/")).toBe("https://www.example.com/stay/");
    expect(safeWebsite("http://example.com")).toBeNull();
    expect(safeWebsite("javascript:alert(1)")).toBeNull();
    expect(safeWebsite("not a url")).toBeNull();
    expect(websiteLabel("https://www.example.com/stay/")).toBe("example.com/stay");
  });

  it("doesn't repeat the state when the village is the state", () => {
    expect(placeLine({ village: "Dawki", state: "Meghalaya" })).toBe("Dawki, Meghalaya");
    expect(placeLine({ village: "Sikkim", state: "Sikkim" })).toBe("Sikkim");
  });
});

describe("sameIds", () => {
  it("is true for the same ids in any order, false otherwise", () => {
    expect(sameIds(new Set(["a", "b"]), new Set(["b", "a"]))).toBe(true);
    expect(sameIds(new Set(["a"]), new Set(["a", "b"]))).toBe(false);
    expect(sameIds(new Set(["a", "c"]), new Set(["a", "b"]))).toBe(false);
    expect(sameIds(null, null)).toBe(true);
    expect(sameIds(null, new Set())).toBe(false);
  });
});

describe("stayTrustLine (app, v2.1)", () => {
  it("says who put the listing up", () => {
    expect(stayTrustLine({ owner_id: null })).toBe("Checked by Ridgeloom");
    expect(stayTrustLine({ owner_id: "host-1" })).toBe("Listed by host");
  });
});
