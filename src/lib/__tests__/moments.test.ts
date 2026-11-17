import { describe, expect, it } from "vitest";
import { firstUnseenIndex, liveMomentsOf, momentRing } from "@/lib/community/moments";

const NOW = new Date("2026-11-18T12:00:00Z");
const m = (id: string, user_id: string, created_at: string, has_viewed = false, expires_at = "2026-11-19T00:00:00Z") => ({
  id,
  user_id,
  created_at,
  expires_at,
  has_viewed,
});

describe("momentRing", () => {
  it("is null with no live moment, or no user", () => {
    expect(momentRing([], "u1", NOW)).toBeNull();
    expect(momentRing([m("a", "u2", "2026-11-18T10:00:00Z")], "u1", NOW)).toBeNull();
    expect(momentRing([m("a", "u1", "2026-11-18T10:00:00Z")], null, NOW)).toBeNull();
  });

  it("is unseen while any live moment is unwatched, seen once all are", () => {
    expect(momentRing([m("a", "u1", "2026-11-18T09:00:00Z", true), m("b", "u1", "2026-11-18T10:00:00Z")], "u1", NOW)).toBe("unseen");
    expect(momentRing([m("a", "u1", "2026-11-18T09:00:00Z", true), m("b", "u1", "2026-11-18T10:00:00Z", true)], "u1", NOW)).toBe("seen");
  });

  it("ignores expired moments", () => {
    expect(momentRing([m("a", "u1", "2026-11-17T09:00:00Z", false, "2026-11-18T09:00:00Z")], "u1", NOW)).toBeNull();
  });
});

describe("playback order", () => {
  it("plays oldest first and starts at the first unwatched", () => {
    const list = liveMomentsOf([m("new", "u1", "2026-11-18T11:00:00Z"), m("old", "u1", "2026-11-18T08:00:00Z", true)], "u1", NOW);
    expect(list.map((x) => x.id)).toEqual(["old", "new"]);
    expect(firstUnseenIndex(list)).toBe(1);
    expect(firstUnseenIndex(list.map((x) => ({ ...x, has_viewed: true })))).toBe(0);
  });
});
