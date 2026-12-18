import { describe, expect, it } from "vitest";
import { creditAt, creditText, isAreaPhoto } from "@/data/placePhotos";

const base = { author: "Kingshuk Mondal", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0", sourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg" };

describe("area photos", () => {
  it("are photos with a caption", () => {
    expect(isAreaPhoto({ ...base, caption: "Zemithang valley" })).toBe(true);
    expect(isAreaPhoto({ ...base, caption: "  " })).toBe(false);
    expect(isAreaPhoto(base)).toBe(false);
    expect(isAreaPhoto(undefined)).toBe(false);
  });

  it("lead the credit with what they show", () => {
    expect(creditText({ ...base, caption: "Zemithang valley" })).toBe("Zemithang valley · Photo: Kingshuk Mondal · CC BY 4.0");
    expect(creditText(base)).toBe("Photo: Kingshuk Mondal · CC BY 4.0");
  });

  it("keep their caption when read from the database", () => {
    expect(creditAt([{ ...base, caption: "Zemithang valley" }], 0)?.caption).toBe("Zemithang valley");
  });
});
