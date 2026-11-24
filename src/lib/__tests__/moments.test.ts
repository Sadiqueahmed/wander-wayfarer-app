import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  firstUnseenIndex,
  liveMomentsOf,
  momentDurationMs,
  momentRing,
  momentVideoProblem,
  MAX_MOMENT_VIDEO_SECONDS,
  PHOTO_MOMENT_MS,
} from "@/lib/community/moments";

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

describe("moment length", () => {
  it("shows a photo for 5 s and a video to its end, up to 30 s", () => {
    expect(momentDurationMs("image")).toBe(PHOTO_MOMENT_MS);
    expect(momentDurationMs("video", 12.4)).toBe(12400);
    expect(momentDurationMs("video", 95)).toBe(MAX_MOMENT_VIDEO_SECONDS * 1000);
  });

  it("falls back to 5 s when a video's length is unknown or broken", () => {
    expect(momentDurationMs("video")).toBe(PHOTO_MOMENT_MS);
    expect(momentDurationMs("video", Infinity)).toBe(PHOTO_MOMENT_MS);
    expect(momentDurationMs("video", NaN)).toBe(PHOTO_MOMENT_MS);
  });

  it("turns away videos that are too big or too long", () => {
    const MB = 1024 * 1024;
    expect(momentVideoProblem(10 * MB, 20)).toBeNull();
    expect(momentVideoProblem(10 * MB, null)).toBeNull();
    expect(momentVideoProblem(50 * MB, 20)).toMatch(/too big/);
    expect(momentVideoProblem(10 * MB, 45)).toMatch(/too long/);
  });
});

describe("moment views are private", () => {
  const sql = readFileSync("supabase/migrations/20261216120000_moment_views_private.sql", "utf8").replace(/^--.*$/gm, "");

  it("drops the read-by-everyone policy", () => {
    expect(sql).toMatch(/DROP POLICY IF EXISTS "Story views viewable by everyone" ON public\.story_views/);
    expect(sql).not.toMatch(/USING \(true\)/);
  });

  it("lets only the viewer and the moment's author read a view", () => {
    expect(sql).toMatch(/auth\.uid\(\) = viewer_id/);
    expect(sql).toMatch(/s\.user_id = auth\.uid\(\)/);
  });
});
