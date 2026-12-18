import { describe, expect, it } from "vitest";
import { navMotion } from "@/lib/native/navMotion";

describe("navMotion", () => {
  it("tabs fade through, whichever way you got there", () => {
    expect(navMotion("PUSH", "/explore")).toBe("tab");
    expect(navMotion("POP", "/")).toBe("tab");
    expect(navMotion("REPLACE", "/community")).toBe("tab");
  });
  it("opening something slides forward, back slides back", () => {
    expect(navMotion("PUSH", "/festivals/dong-sunrise-2026")).toBe("forward");
    expect(navMotion("REPLACE", "/stays")).toBe("forward");
    expect(navMotion("POP", "/place/abc")).toBe("back");
  });
});
