import { describe, expect, it } from "vitest";
import { groupByRing, isRingId } from "@/lib/explore/rings";

const item = (name: string, minutes: number | null, good = false) => ({
  place: { name, good },
  ride: minutes == null ? null : { fromName: "Guwahati", km: 10, minutes },
});

describe("groupByRing", () => {
  it("puts places in day / weekend / long by ride time, edges going to the longer ring", () => {
    const groups = groupByRing(
      [item("a", 30, true), item("b", 359), item("c", 360, true), item("d", 599), item("e", 600), item("f", 1400, true), item("g", null)],
      (p) => p.good,
    );
    expect(groups.map((g) => [g.ring.id, g.items.map((i) => i.place.name).join("")])).toEqual([
      ["day", "ab"],
      ["weekend", "cd"],
      ["long", "ef"],
      ["unmapped", "g"],
    ]);
    expect(groups.map((g) => g.goodNow)).toEqual([1, 1, 1, 0]);
  });

  it("keeps the order it was given and leaves out empty rings", () => {
    const groups = groupByRing([item("near", 60), item("no photo, nearer", 30)], () => false);
    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((i) => i.place.name)).toEqual(["near", "no photo, nearer"]);
  });
});

describe("isRingId", () => {
  it("accepts only the ring ids", () => {
    expect(["day", "weekend", "long", "unmapped"].every(isRingId)).toBe(true);
    expect(isRingId("week")).toBe(false);
    expect(isRingId(null)).toBe(false);
  });
});
