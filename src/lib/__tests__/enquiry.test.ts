import { describe, expect, it } from "vitest";
import {
  agencyListing,
  contactOf,
  datesError,
  enquiryMessage,
  enquiryRow,
  newReference,
  nightsBetween,
  whatsappUrl,
} from "@/lib/listings/enquiry";

const homestay = { name: "Riverside Bamboo Hut", listing_type: "homestay" as const };
const rental = { name: "Crazy Carz", listing_type: "vehicle_rental" as const };

describe("newReference", () => {
  it("is TW- and 8 unambiguous characters", () => {
    const ref = newReference();
    expect(ref).toMatch(/^TW-[A-Z2-9]{8}$/);
    expect(ref.slice(3)).not.toMatch(/[01IO]/);
  });
  it("matches the database check", () => {
    expect(newReference(() => new Uint8Array(8).fill(255))).toMatch(/^TW-[A-Z0-9]{8}$/);
  });
});

describe("dates", () => {
  it("counts nights", () => {
    expect(nightsBetween("2026-11-12", "2026-11-14")).toBe(2);
    expect(nightsBetween("2026-11-12", "2026-11-12")).toBeNull();
    expect(nightsBetween("2026-11-12")).toBeNull();
  });
  it("flags past and backwards dates", () => {
    expect(datesError("2026-11-01", "", "2026-11-08")).toBe("That date has passed.");
    expect(datesError("2026-11-12", "2026-11-10", "2026-11-08")).toMatch(/before/);
    expect(datesError("2026-11-12", "2026-11-14", "2026-11-08")).toBeNull();
    expect(datesError("", "", "2026-11-08")).toBeNull();
  });
});

describe("enquiryMessage", () => {
  it("writes a stay enquiry with dates, nights, guests and the reference", () => {
    const m = enquiryMessage(homestay, { start: "2026-11-12", end: "2026-11-14", guests: 2, note: " Two riders " }, "TW-ABCDEFGH");
    expect(m).toContain("Hi, I found Riverside Bamboo Hut on Ridgeloom");
    expect(m).toContain("Check-in: 12 Nov 2026");
    expect(m).toContain("(2 nights)");
    expect(m).toContain("Guests: 2");
    expect(m).toContain("\nTwo riders\n");
    expect(m).toContain("Do you have a room free?");
    expect(m.endsWith("(Ridgeloom ref TW-ABCDEFGH)")).toBe(true);
  });
  it("writes a rental enquiry", () => {
    const m = enquiryMessage(rental, { start: "2026-11-12", destination: "Tawang", driveMode: "with-driver" });
    expect(m).toContain("Hi Crazy Carz,");
    expect(m).toContain("Pickup: 12 Nov 2026");
    expect(m).toContain("Going to: Tawang");
    expect(m).toContain("Mode: With driver");
    expect(m).toContain("Is a vehicle available?");
    expect(m).not.toContain("ref");
  });
  it("keeps a bare enquiry short", () => {
    expect(enquiryMessage(homestay)).toBe(
      "Hi, I found Riverside Bamboo Hut on Ridgeloom and would like to stay.\n\nDo you have a room free?",
    );
  });
});

describe("contact", () => {
  const base = { status: "verified" as const, host_phone: "98620 12345", host_whatsapp: null, listing_type: "homestay" as const };
  it("hides contact until verified", () => {
    expect(contactOf({ ...base, status: "pending" })).toEqual({ phone: null, whatsapp: null });
  });
  it("uses the WhatsApp number, or a rental's mobile number", () => {
    expect(contactOf(base)).toEqual({ phone: "919862012345", whatsapp: null });
    expect(contactOf({ ...base, host_whatsapp: "98620 54321" }).whatsapp).toBe("919862054321");
    expect(contactOf({ ...base, listing_type: "vehicle_rental" }).whatsapp).toBe("919862012345");
    expect(contactOf({ ...base, listing_type: "vehicle_rental", host_phone: "0361 2345678" }).whatsapp).toBeNull();
  });
  it("treats an agency card as a verified rental", () => {
    expect(contactOf(agencyListing({ id: "x", name: "A", phone: "084538 26474" }))).toEqual({
      phone: "918453826474",
      whatsapp: "918453826474",
    });
  });
  it("builds wa.me links", () => {
    expect(whatsappUrl("919862012345", "Hi & bye")).toBe("https://wa.me/919862012345?text=Hi%20%26%20bye");
    expect(whatsappUrl("919862012345")).toBe("https://wa.me/919862012345");
  });
});

describe("enquiryRow", () => {
  it("maps details to columns and trims", () => {
    expect(
      enquiryRow(
        { id: "l1", name: "Hut" },
        "u1",
        "whatsapp",
        { start: "2026-11-12", guests: 2, destination: "  ", note: " hi " },
        "TW-ABCDEFGH",
      ),
    ).toEqual({
      user_id: "u1",
      listing_id: "l1",
      listing_name: "Hut",
      channel: "whatsapp",
      reference: "TW-ABCDEFGH",
      status: "pending",
      start_date: "2026-11-12",
      end_date: null,
      guests: 2,
      destination: null,
      drive_mode: null,
      message: "hi",
    });
  });
});
