import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { FRIEND_QUERY_ROOTS, refreshFriendViews } from "@/lib/community/friendQueries";
import { createCatchUpTracker } from "@/lib/realtimeCatchUp";

describe("refreshFriendViews", () => {
  it("refreshes every friend view, rider search included", () => {
    const qc = new QueryClient();
    const spy = vi.spyOn(qc, "invalidateQueries");
    refreshFriendViews(qc);
    const roots = spy.mock.calls.map(([f]) => (f as { queryKey: string[] }).queryKey[0]);
    expect(roots).toEqual([...FRIEND_QUERY_ROOTS]);
    expect(roots).toContain("rider-search");
  });
});

describe("createCatchUpTracker", () => {
  it("does nothing on the first connect", () => {
    const t = createCatchUpTracker();
    expect(t.onStatus("SUBSCRIBED")).toBe(false);
    expect(t.wasLive).toBe(true);
  });

  it("ignores failures before it was ever live", () => {
    const t = createCatchUpTracker();
    expect(t.onStatus("CHANNEL_ERROR")).toBe(false);
    expect(t.onStatus("SUBSCRIBED")).toBe(false);
  });

  it("catches up once after a drop", () => {
    const t = createCatchUpTracker();
    t.onStatus("SUBSCRIBED");
    expect(t.onStatus("TIMED_OUT")).toBe(false);
    expect(t.onStatus("CHANNEL_ERROR")).toBe(false);
    expect(t.onStatus("SUBSCRIBED")).toBe(true);
    expect(t.onStatus("SUBSCRIBED")).toBe(false);
  });

  it("treats a closed socket as a drop", () => {
    const t = createCatchUpTracker();
    t.onStatus("SUBSCRIBED");
    t.onStatus("CLOSED");
    expect(t.onStatus("SUBSCRIBED")).toBe(true);
  });
});
