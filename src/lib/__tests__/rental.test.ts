import { describe, expect, it } from "vitest";
import { RENTAL_AGENCIES, toWhatsAppNumber } from "@/components/planner/rental-data";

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

  it("never points an enquiry at a TripWeave middleman number", () => {
    for (const a of RENTAL_AGENCIES) {
      const n = toWhatsAppNumber(a.phone);
      if (n) expect(n).not.toBe("919876543210");
    }
  });
});
