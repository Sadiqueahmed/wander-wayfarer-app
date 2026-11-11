import { describe, expect, it } from "vitest";
import { addHelpPointErrorMessage, helpKind, isValidPhone, servesLabel, sortHelpPoints, telHref } from "@/lib/helpPoints";

const point = (id: string, lat: number, lng: number, verification: string, created_at: string) => ({
  id,
  lat,
  lng,
  verification,
  created_at,
});

describe("help point helpers", () => {
  it("labels kinds and what a mechanic works on", () => {
    expect(helpKind("puncture").label).toBe("Puncture repair");
    expect(helpKind("old-kind").label).toBe("Help point");
    expect(servesLabel("both")).toBe("Bikes and cars");
    expect(servesLabel(null)).toBeNull();
  });

  it("accepts phone numbers the database accepts", () => {
    expect(isValidPhone("98640 12345")).toBe(true);
    expect(isValidPhone("+91 98640-12345")).toBe(true);
    expect(isValidPhone("0364 2224105")).toBe(true);
    expect(isValidPhone("12345")).toBe(false);
    expect(isValidPhone("call 9864012345")).toBe(false);
    expect(isValidPhone("+91 98640 12345 6789")).toBe(false);
  });

  it("builds tel links", () => {
    expect(telHref("+91 98640-12345")).toBe("tel:+919864012345");
  });

  it("sorts nearest first when the rider's location is known", () => {
    const far = point("far", 27.5, 91.8, "verified", "2026-11-01T00:00:00Z");
    const near = point("near", 26.15, 91.75, "community", "2026-11-02T00:00:00Z");
    expect(sortHelpPoints([far, near], { lat: 26.14, lng: 91.73 }).map((p) => p.id)).toEqual(["near", "far"]);
  });

  it("puts verified first, then newest, without a location", () => {
    const a = point("a", 0, 0, "community", "2026-11-05T00:00:00Z");
    const b = point("b", 0, 0, "verified", "2026-11-01T00:00:00Z");
    const c = point("c", 0, 0, "community", "2026-11-06T00:00:00Z");
    expect(sortHelpPoints([a, b, c], null).map((p) => p.id)).toEqual(["b", "c", "a"]);
  });

  it("explains database errors", () => {
    expect(addHelpPointErrorMessage({ code: "23505", hint: "abc" })).toEqual({
      message: "This help point is already listed.",
      existingId: "abc",
    });
    expect(addHelpPointErrorMessage({ code: "22023", message: "The pin is outside Northeast India" }).message).toBe(
      "The pin is outside Northeast India",
    );
    expect(addHelpPointErrorMessage({ code: "XX000" }).message).toBe("Couldn't add the help point. Please try again.");
  });
});
