import { describe, expect, it } from "vitest";
import { STALL_MS, batteryGuide, hasOwnSaver, isStalled, phoneFamily } from "@/lib/native/batteryGuide";

describe("phoneFamily (RR4)", () => {
  it.each([
    ["Xiaomi", "Redmi", "xiaomi"],
    ["Xiaomi", "POCO", "xiaomi"],
    ["vivo", "iQOO", "vivo"],
    ["realme", "realme", "oppo"],
    ["OnePlus", "OnePlus", "oppo"],
    ["OPPO", "OPPO", "oppo"],
    ["samsung", "samsung", "samsung"],
    ["HONOR", "HONOR", "huawei"],
    ["Google", "google", "other"],
    ["", "", "other"],
  ])("%s / %s is %s", (m, b, family) => {
    expect(phoneFamily(m, b)).toBe(family);
  });
});

describe("batteryGuide", () => {
  it("gives the maker's steps and says when to lock the app in recents", () => {
    const g = batteryGuide("Xiaomi", "Redmi");
    expect(g.label).toBe("Xiaomi, Redmi and POCO phones");
    expect(g.steps.join(" ")).toContain("Autostart: on");
    expect(g.lockInRecents).toBe(true);
    expect(hasOwnSaver(g)).toBe(true);
  });

  it("a stock phone only needs Android's own setting", () => {
    const g = batteryGuide("Google", "google");
    expect(hasOwnSaver(g)).toBe(false);
    expect(g.steps).toHaveLength(1);
  });
});

describe("isStalled", () => {
  const t = 1_000_000;
  it("warns after 5 min with signal", () => {
    expect(isStalled(t, t + STALL_MS - 1, true)).toBe(false);
    expect(isStalled(t, t + STALL_MS, true)).toBe(true);
  });
  it("never without signal, or before the ride has started", () => {
    expect(isStalled(t, t + 60 * 60_000, false)).toBe(false);
    expect(isStalled(null, t, true)).toBe(false);
  });
});
