import { describe, expect, it } from "vitest";
import { TRIP_TEMPLATES, templatePlanLink } from "@/data/tripTemplates";

describe("trip templates", () => {
  it("each has a credited photo and a sane route", () => {
    for (const t of TRIP_TEMPLATES) {
      expect(t.image.credit?.author, t.id).toBeTruthy();
      expect(t.from).not.toBe(t.to);
      expect(t.days).toBeGreaterThan(0);
      expect(t.distanceKm).toBeGreaterThan(0);
    }
    expect(new Set(TRIP_TEMPLATES.map((t) => t.id)).size).toBe(TRIP_TEMPLATES.length);
  });

  it("links to the planner with from/to the prefill reads", () => {
    const url = new URL(templatePlanLink({ from: "Guwahati", to: "Ziro Valley" }), "https://x.test");
    expect(url.pathname).toBe("/plan");
    expect(url.searchParams.get("from")).toBe("Guwahati");
    expect(url.searchParams.get("to")).toBe("Ziro Valley");
  });
});
