import { describe, expect, it } from "vitest";
import { AI_ILLUSTRATION, creditOptionalOnCard } from "@/data/placePhotos";

const photo = (license: string, caption?: string) => ({ author: "A", license, licenseUrl: "https://x", sourceUrl: "https://y", caption });

describe("credit on cards", () => {
  it("can be left off for CC 4.0 and CC0 photos (the detail screen credits them)", () => {
    for (const l of ["CC BY 4.0", "CC BY-SA 4.0", "CC0", "CC0 1.0"]) expect(creditOptionalOnCard(photo(l))).toBe(true);
  });
  it("stays for CC 2.0/3.0, permission photos and AI illustrations", () => {
    for (const l of ["CC BY 2.0", "CC BY-SA 2.0", "CC BY 3.0", "CC BY-SA 3.0", "Used with permission", AI_ILLUSTRATION]) {
      expect(creditOptionalOnCard(photo(l))).toBe(false);
    }
  });
  it("stays for area photos, whose line says what the picture shows", () => {
    expect(creditOptionalOnCard(photo("CC BY-SA 4.0", "Zemithang valley"))).toBe(false);
  });
});
