import { describe, expect, it } from "vitest";
import { STATE_GUIDES, bestMonthsLabel, guideBySlug, guideForState, stateGuidePath, type MonthRating } from "@/data/stateGuides";
import { NE_STATES } from "@/lib/places";

const m = (code: string): MonthRating[] => [...code].map((c) => (c === "B" ? "best" : c === "O" ? "ok" : "rough"));

describe("bestMonthsLabel", () => {
  it("joins a season that wraps over the new year", () => {
    expect(bestMonthsLabel(m("BBBBORRRROBB"))).toBe("Nov–Apr");
  });
  it("lists two separate seasons in calendar order", () => {
    expect(bestMonthsLabel(m("OOBBORRRRBBO"))).toBe("Mar–Apr, Oct–Nov");
  });
  it("handles single months, all year and none", () => {
    expect(bestMonthsLabel(m("ROOOOOOOOOOB"))).toBe("Dec");
    expect(bestMonthsLabel(m("BBBBBBBBBBBB"))).toBe("All year");
    expect(bestMonthsLabel(m("OOOOOOOOOOOO"))).toBe("");
  });
});

describe("STATE_GUIDES", () => {
  it("has one guide per Northeast state, matching the stored state names", () => {
    expect(STATE_GUIDES.map((g) => g.state).sort()).toEqual(NE_STATES.map((s) => s.value).sort());
    expect(new Set(STATE_GUIDES.map((g) => g.slug)).size).toBe(8);
  });

  it.each(STATE_GUIDES)("$state guide is complete and sourced", (g) => {
    expect(g.slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
    expect(g.season.months).toHaveLength(12);
    expect(bestMonthsLabel(g.season.months)).not.toBe("");
    expect(g.mustSees.length).toBeGreaterThanOrEqual(3);
    expect(g.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // A permit state must say where to apply and back it up.
    if (g.permits.indians !== "none") expect(g.permits.sources.length).toBeGreaterThan(0);
    if (g.permits.indians === "ilp") expect(g.permits.apply?.url).toMatch(/^https:\/\/[^/]+\.gov\.in\//);
    const urls = [...g.permits.sources, ...(g.road.sources ?? []), ...(g.advisory ? [g.advisory.source] : [])].map((s) => s.url);
    for (const url of urls) expect(url).toMatch(/^https:\/\//);
  });

  it("looks guides up by slug and by state name", () => {
    const g = guideBySlug("arunachal-pradesh");
    expect(g?.state).toBe("Arunachal Pradesh");
    expect(guideForState("Arunachal Pradesh")).toBe(g);
    expect(stateGuidePath(g!)).toBe("/explore/state/arunachal-pradesh");
    expect(guideBySlug("goa")).toBeUndefined();
    expect(guideForState(null)).toBeUndefined();
  });
});
