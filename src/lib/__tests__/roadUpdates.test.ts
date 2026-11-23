import { describe, expect, it } from "vitest";
import {
  confirmedLine,
  EMPTY_ROAD,
  freshRoadFilter,
  myRoadVote,
  ROAD_FLAGS,
  roadCutoff,
  roadDraftError,
  roadState,
  shortAge,
} from "@/lib/community/roadUpdates";

const now = new Date("2026-11-17T12:00:00Z");
const ago = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

describe("roadDraftError", () => {
  const ok = { ...EMPTY_ROAD, place: "Sela Pass", status: "caution" as const, note: "Black ice after Jang." };
  it("accepts a full draft", () => {
    expect(roadDraftError(ok)).toBeNull();
  });
  it("asks for each missing piece in turn", () => {
    expect(roadDraftError({ ...ok, place: " S " })).toMatch(/which road/);
    expect(roadDraftError({ ...ok, place: "x".repeat(81) })).toMatch(/under 80/);
    expect(roadDraftError({ ...ok, status: "" })).toMatch(/open/);
    expect(roadDraftError({ ...ok, flags: ROAD_FLAGS.slice(0, 7).map((f) => f.value) })).toMatch(/up to 6/);
    expect(roadDraftError({ ...ok, note: "ok" })).toMatch(/what riders should know/);
  });
  it("matches the database's flag list", () => {
    expect(ROAD_FLAGS.map((f) => f.value).sort()).toEqual(
      ["black_ice", "snow", "landslide", "carry_chains", "slow_traffic", "roadwork", "river_crossing", "fuel_ok", "no_fuel", "no_signal"].sort(),
    );
  });
});

describe("roadState", () => {
  it("is fresh, then recent, then stale by age", () => {
    expect(roadState(ago(2), [], now).freshness).toBe("fresh");
    expect(roadState(ago(10), [], now).freshness).toBe("recent");
    expect(roadState(ago(30), null, now).freshness).toBe("stale");
  });
  it("a newer Still true makes an old update fresh again", () => {
    const s = roadState(ago(30), [{ user_id: "b", vote: "still_true", created_at: ago(1) }], now);
    expect(s.freshness).toBe("fresh");
    expect(s.confirmedAt).toBe(ago(1));
    expect(s.stillTrue).toBe(1);
  });
  it("a Changed newer than the last confirmation wins", () => {
    const votes = [
      { user_id: "b", vote: "still_true", created_at: ago(5) },
      { user_id: "c", vote: "changed", created_at: ago(1) },
    ];
    expect(roadState(ago(8), votes, now)).toMatchObject({ freshness: "changed", stillTrue: 1, changed: 1 });
  });
  it("an older Changed is outweighed by a newer Still true", () => {
    const votes = [
      { user_id: "c", vote: "changed", created_at: ago(3) },
      { user_id: "b", vote: "still_true", created_at: ago(1) },
    ];
    expect(roadState(ago(8), votes, now).freshness).toBe("fresh");
  });
});

describe("votes and labels", () => {
  const votes = [{ user_id: "b", vote: "changed", created_at: ago(1) }];
  it("finds the rider's own vote", () => {
    expect(myRoadVote(votes, "b")).toBe("changed");
    expect(myRoadVote(votes, "c")).toBeNull();
    expect(myRoadVote(votes, null)).toBeNull();
  });
  it("says how many confirmed", () => {
    expect(confirmedLine(0)).toBeNull();
    expect(confirmedLine(1)).toBe("1 rider confirmed it since");
    expect(confirmedLine(3)).toBe("3 riders confirmed it since");
  });
  it("gives short ages", () => {
    expect(shortAge(new Date(now.getTime() - 20_000).toISOString(), now)).toBe("just now");
    expect(shortAge(ago(0.5), now)).toBe("30m");
    expect(shortAge(ago(5), now)).toBe("5h");
    expect(shortAge(ago(49), now)).toBe("2d");
    expect(shortAge("2026-11-01T12:00:00Z", now)).toBe("1 Nov");
    expect(shortAge("2025-11-01T12:00:00Z", now)).toBe("1 Nov 2025");
  });
});

describe("feeds hide stale road updates", () => {
  it("cuts off a day back, where roadState turns stale", () => {
    expect(roadCutoff(now)).toBe(ago(24));
    expect(roadState(ago(24.01), [], now).freshness).toBe("stale");
    expect(roadState(ago(23.99), [], now).freshness).not.toBe("stale");
  });
  it("keeps other posts, recent road updates and recently confirmed ones", () => {
    expect(freshRoadFilter(ago(24))).toBe(`post_type.neq.road_update,created_at.gte."${ago(24)}"`);
    expect(freshRoadFilter(ago(24), ["a", "b", "a"])).toBe(
      `post_type.neq.road_update,created_at.gte."${ago(24)}",id.in.(a,b)`,
    );
  });
});
