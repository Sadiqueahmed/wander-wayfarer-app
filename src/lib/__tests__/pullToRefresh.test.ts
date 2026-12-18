import { describe, expect, it } from "vitest";
import { PULL_MAX, PULL_TRIGGER, isPullGesture, pullAllowed, pullDistance } from "@/lib/native/pullToRefresh";

const base = { pathname: "/explore", scrollY: 0, overlayOpen: false, target: null };

describe("pull to refresh", () => {
  it("weights the pull and caps it", () => {
    expect(pullDistance(-20)).toBe(0);
    expect(pullDistance(100)).toBe(50);
    expect(pullDistance(1000)).toBe(PULL_MAX);
    expect(pullDistance(PULL_TRIGGER * 2)).toBe(PULL_TRIGGER);
  });

  it("counts only a mostly vertical, downward drag", () => {
    expect(isPullGesture(0, 40)).toBe(true);
    expect(isPullGesture(10, 40)).toBe(true);
    expect(isPullGesture(40, 40)).toBe(false); // sideways photo row
    expect(isPullGesture(0, -40)).toBe(false); // scrolling down the page
  });

  it("starts only at the top of a normal screen with nothing open", () => {
    expect(pullAllowed(base)).toBe(true);
    expect(pullAllowed({ ...base, pathname: "/" })).toBe(true);
    expect(pullAllowed({ ...base, scrollY: 5 })).toBe(false);
    expect(pullAllowed({ ...base, overlayOpen: true })).toBe(false);
  });

  it("never on maps, the planner, Ride Mode or an open chat", () => {
    for (const pathname of ["/plan", "/plan/abc", "/road/ride", "/messages", "/watch/xyz", "/auth"]) {
      expect(pullAllowed({ ...base, pathname }), pathname).toBe(false);
    }
    // The Ride tab itself is a normal screen.
    expect(pullAllowed({ ...base, pathname: "/road" })).toBe(true);
    // /planner-like names that only share a prefix are not caught.
    expect(pullAllowed({ ...base, pathname: "/places" })).toBe(true);
  });

  it("never from inside a map, a sheet or a text box", () => {
    // No DOM in these tests: a stand-in that answers closest() like an element inside `inside`.
    const within = (inside: string | null) =>
      ({ closest: (sel: string) => (inside && sel.split(",").some((s) => s.trim() === inside) ? {} : null) }) as unknown as Element;
    expect(pullAllowed({ ...base, target: within(".mapboxgl-map") })).toBe(false);
    expect(pullAllowed({ ...base, target: within("[role='dialog']") })).toBe(false);
    expect(pullAllowed({ ...base, target: within("textarea") })).toBe(false);
    expect(pullAllowed({ ...base, target: within(null) })).toBe(true);
  });
});
