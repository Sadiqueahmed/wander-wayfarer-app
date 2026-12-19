import { describe, expect, it } from "vitest";
import { PEEK, RUBBER_MAX, clampHeight, pullProgress, restingSnap, rubberBand, snapHeights } from "@/lib/explore/sheetSnap";

describe("snapHeights", () => {
  it("up is the strip, down leaves the list's title peeking, mid sits between", () => {
    const s = snapHeights(224, 700);
    expect(s).toEqual({ up: 224, mid: 350, down: 700 - PEEK });
  });

  it("never goes below the strip on a short screen", () => {
    const s = snapHeights(224, 300);
    expect(s.down).toBe(224);
    expect(s.mid).toBe(224);
  });
});

describe("restingSnap", () => {
  const s = snapHeights(224, 700); // 224 / 350 / 550

  it("rests at the nearest point after a slow drag", () => {
    expect(restingSnap(260, 0, s)).toBe("up");
    expect(restingSnap(330, 0.2, s)).toBe("mid");
    expect(restingSnap(500, -0.1, s)).toBe("down");
  });

  it("a flick goes one step its way", () => {
    expect(restingSnap(240, 1.2, s)).toBe("mid");
    expect(restingSnap(360, 1.2, s)).toBe("down");
    expect(restingSnap(540, -1.2, s)).toBe("mid");
    expect(restingSnap(340, -1.2, s)).toBe("up");
  });

  it("clamps between up and down", () => {
    expect(clampHeight(100, s)).toBe(224);
    expect(clampHeight(900, s)).toBe(550);
  });
});

describe("rubberBand", () => {
  it("moves a third of the finger at first, then holds short of the cap", () => {
    expect(rubberBand(0)).toBe(0);
    expect(rubberBand(-20)).toBe(0);
    expect(rubberBand(3)).toBeCloseTo(1, 1);
    expect(rubberBand(60)).toBeLessThan(20);
    expect(rubberBand(10_000)).toBeLessThanOrEqual(RUBBER_MAX);
    expect(rubberBand(10_000)).toBeGreaterThan(RUBBER_MAX - 1);
  });
});

describe("pullProgress", () => {
  const s = snapHeights(224, 700); // 224 / 350 / 550

  it("is 0 at the strip, 1 pulled down, clamped outside", () => {
    expect(pullProgress(224, s)).toBe(0);
    expect(pullProgress(550, s)).toBe(1);
    expect(pullProgress(387, s)).toBeCloseTo(0.5, 2);
    expect(pullProgress(590, s)).toBe(1);
    expect(pullProgress(100, s)).toBe(0);
  });
});
