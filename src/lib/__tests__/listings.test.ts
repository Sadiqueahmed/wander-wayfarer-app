import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { filterRentals, rentalsByTown, toRentalAgency, toWhatsAppNumber, type RentalAgency } from "@/lib/listings/rentals";
import { isStayListing, listingTypeForStay, stayLabel, LISTING_TYPES } from "@/types/stay";
import type { Stay } from "@/types/stay";

const row = (over: Partial<Stay>): Stay =>
  ({
    id: "r1", name: "Crazy Carz", village: "Guwahati", state: "Assam", description: "Self-drive cars.",
    address: "Uzan Bazar, Guwahati", hours: "Open 24 hours", host_phone: "084538 26474",
    listing_type: "vehicle_rental", stay_type: null, vehicles: ["car"], drive_mode: "self_drive", status: "verified",
    ...over,
  }) as Stay;

describe("toWhatsAppNumber", () => {
  it("converts a listed Indian mobile number to wa.me format", () => {
    expect(toWhatsAppNumber("084538 26474")).toBe("918453826474");
    expect(toWhatsAppNumber("+91 98640 12345")).toBe("919864012345");
    expect(toWhatsAppNumber("9864012345")).toBe("919864012345");
  });
  it("rejects empty, landline-like or malformed numbers", () => {
    expect(toWhatsAppNumber("")).toBeNull();
    expect(toWhatsAppNumber("0361 2345678")).toBeNull();
    expect(toWhatsAppNumber("12345")).toBeNull();
  });
});

describe("toRentalAgency", () => {
  it("maps a rental listing", () => {
    expect(toRentalAgency(row({}))).toMatchObject({ id: "r1", town: "Guwahati", phone: "084538 26474", vehicles: ["car"], driveMode: "self_drive" });
  });
  it("skips other listing types and broken rows", () => {
    expect(toRentalAgency(row({ listing_type: "homestay" }))).toBeNull();
    expect(toRentalAgency(row({ vehicles: [] }))).toBeNull();
    expect(toRentalAgency(row({ drive_mode: "taxi" }))).toBeNull();
  });
  it("uses empty strings for missing contact details", () => {
    expect(toRentalAgency(row({ host_phone: null, hours: null, address: null }))).toMatchObject({ phone: "", hours: "", address: "Guwahati" });
  });
});

describe("filterRentals", () => {
  const list = [
    toRentalAgency(row({ id: "car", vehicles: ["car"], drive_mode: "self_drive" })),
    toRentalAgency(row({ id: "bike", name: "Country Rides", vehicles: ["bike"], drive_mode: "self_drive" })),
    toRentalAgency(row({ id: "both", name: "Bhara Gari", vehicles: ["car", "bike"], drive_mode: "both", state: "Meghalaya" })),
    toRentalAgency(row({ id: "taxi", name: "Zoom Northeast", vehicles: ["car"], drive_mode: "with_driver" })),
  ] as RentalAgency[];
  const ids = (f: Partial<Parameters<typeof filterRentals>[1]>) =>
    filterRentals(list, { vehicle: "all", drive: "all", state: "all", query: "", ...f }).map((a) => a.id);

  it("self-drive hides driver-only agencies; with driver hides self-drive-only; all shows every one", () => {
    expect(ids({ drive: "self_drive" })).toEqual(["car", "bike", "both"]);
    expect(ids({ drive: "with_driver" })).toEqual(["both", "taxi"]);
    expect(ids({})).toEqual(["car", "bike", "both", "taxi"]);
  });
  it("a car-and-bike agency shows under both vehicles", () => {
    expect(ids({ vehicle: "bike" })).toEqual(["bike", "both"]);
    expect(ids({ vehicle: "car" })).toEqual(["car", "both", "taxi"]);
  });
  it("filters by state and search", () => {
    expect(ids({ state: "Meghalaya" })).toEqual(["both"]);
    expect(ids({ query: "country" })).toEqual(["bike"]);
  });
  it("groups by town, the biggest first, bikes before car-only", () => {
    const towns = rentalsByTown(list);
    expect(towns.map((t) => t.agencies.length)).toEqual([3, 1]);
    expect(towns[0]!.agencies.map((a) => a.id)).toEqual(["bike", "car", "taxi"]);
  });
});

describe("listing types", () => {
  it("stays are homestays, camps and guesthouses only", () => {
    expect(Object.keys(LISTING_TYPES).filter(isStayListing)).toEqual(["homestay", "camp", "guesthouse"]);
  });
  it("labels a stay by its kind, else by its listing type", () => {
    expect(stayLabel({ stay_type: "bamboo_hut", listing_type: "homestay" })).toBe("Bamboo Hut");
    expect(stayLabel({ stay_type: null, listing_type: "guesthouse" })).toBe("Guesthouse");
    expect(stayLabel({ stay_type: null, listing_type: null })).toBe("Stay");
  });
  it("an eco camp is submitted as a camp listing", () => {
    expect(listingTypeForStay("eco_camp")).toBe("camp");
    expect(listingTypeForStay("treehouse")).toBe("homestay");
  });
  it("matches the database's listing types", () => {
    const sql = readFileSync("supabase/migrations/20261108170000_listing_types.sql", "utf8");
    const allowed = sql.match(/stays_listing_type_check CHECK \(listing_type IN \(\s*([^)]*)\)/)![1];
    expect(allowed.match(/'([a-z_]+)'/g)!.map((s) => s.slice(1, -1))).toEqual(Object.keys(LISTING_TYPES));
  });
  it("seeds no Ridgeloom middleman number", () => {
    const sql = readFileSync("supabase/migrations/20261108170000_listing_types.sql", "utf8");
    expect(sql).not.toMatch(/98765\s?43210/);
  });
});
