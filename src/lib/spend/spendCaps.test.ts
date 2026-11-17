import { describe, expect, it } from "vitest";
import { DEFAULT_GLOBAL_CAPS, capAlert, globalCapFor } from "../../../supabase/functions/_shared/spendCaps";
import { usageLines } from "./usage";

describe("globalCapFor", () => {
  it("gives the default cap for a paid function", () => {
    expect(globalCapFor("ai-itinerary")).toBe(DEFAULT_GLOBAL_CAPS["ai-itinerary"]);
  });

  it("has no cap for unpaid functions", () => {
    expect(globalCapFor("send-sos-push")).toBeNull();
    expect(globalCapFor("delete-account")).toBeNull();
  });

  it("lets the secret replace a cap, including 0 to switch a feature off", () => {
    const raw = '{"ai-itinerary":300,"translate":0}';
    expect(globalCapFor("ai-itinerary", raw)).toBe(300);
    expect(globalCapFor("translate", raw)).toBe(0);
    expect(globalCapFor("geocoding", raw)).toBe(DEFAULT_GLOBAL_CAPS.geocoding);
  });

  it("can cap a function that has no default", () => {
    expect(globalCapFor("send-friend-push", '{"send-friend-push":500}')).toBe(500);
  });

  it("ignores bad JSON and bad values", () => {
    const def = DEFAULT_GLOBAL_CAPS["ai-copilot"];
    for (const raw of ["not json", "[1,2]", "null", '{"ai-copilot":-1}', '{"ai-copilot":1.5}', '{"ai-copilot":"9"}']) {
      expect(globalCapFor("ai-copilot", raw)).toBe(def);
    }
  });
});

describe("capAlert", () => {
  it("warns once at 80% and once at the cap", () => {
    const hits = Array.from({ length: 120 }, (_, i) => capAlert(i + 1, 100));
    expect(hits.filter(Boolean)).toEqual(["warn", "reached"]);
    expect(hits[79]).toBe("warn");
    expect(hits[99]).toBe("reached");
  });

  it("rounds the warning up for small caps and never doubles up", () => {
    expect(capAlert(4, 5)).toBe("warn");
    expect(capAlert(1, 1)).toBe("reached");
    expect(Array.from({ length: 3 }, (_, i) => capAlert(i + 1, 1)).filter(Boolean)).toEqual(["reached"]);
  });

  it("stays quiet for a feature switched off", () => {
    expect(capAlert(1, 0)).toBeNull();
  });
});

describe("defaults", () => {
  it("are whole, positive numbers", () => {
    for (const v of Object.values(DEFAULT_GLOBAL_CAPS)) {
      expect(Number.isInteger(v) && v > 0).toBe(true);
    }
  });

  it("keep the Mapbox APIs under their monthly free allowance over 30 full days", () => {
    const d = DEFAULT_GLOBAL_CAPS;
    expect(30 * d.geocoding).toBeLessThanOrEqual(100_000);
    expect(30 * (d["compute-routes"] + d["road-traffic"])).toBeLessThanOrEqual(100_000);
  });
});

describe("usageLines", () => {
  const rows = [
    { fn: "ai-itinerary", day: "2026-11-17", count: 120 },
    { fn: "ai-itinerary", day: "2026-11-16", count: 30 },
    { fn: "geocoding", day: "2026-11-17", count: 100 },
    { fn: "translate", day: "2026-11-15", count: 7 },
    { fn: "unknown-fn", day: "2026-11-17", count: 5 },
  ];

  it("lists every capped function once, busiest share first", () => {
    const lines = usageLines(rows, "2026-11-17");
    expect(lines).toHaveLength(Object.keys(DEFAULT_GLOBAL_CAPS).length);
    expect(lines[0]).toMatchObject({ fn: "ai-itinerary", today: 120, week: 150, share: 0.8, provider: "Gemini" });
    expect(lines[1].fn).toBe("geocoding");
    expect(lines.find((l) => l.fn === "translate")).toMatchObject({ today: 0, week: 7 });
  });

  it("never shows more than a full bar", () => {
    const [top] = usageLines([{ fn: "ai-itinerary", day: "d", count: 999 }], "d");
    expect(top.share).toBe(1);
  });
});
