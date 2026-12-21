import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearLiveRide,
  decideLaunch,
  markLiveRide,
  MARK_MAX_AGE_MS,
  readLiveRide,
  RIDE_MODE_PATH,
  type LaunchState,
} from "./launchRoute";

const NOW = 1_800_000_000_000;
const base: LaunchState = { pathname: "/", search: "", online: true, serverLiveId: undefined, mark: null, now: NOW };

describe("decideLaunch", () => {
  it("opens Ride Mode when the server says a ride is live", () => {
    expect(decideLaunch({ ...base, serverLiveId: "r1" })).toBe(RIDE_MODE_PATH);
  });

  it("stays on Home when the server says no ride, even with an old mark", () => {
    expect(decideLaunch({ ...base, serverLiveId: null, mark: { id: "r1", at: NOW - 1000 } })).toBeNull();
  });

  it("waits for the server while online (no answer yet = no move)", () => {
    expect(decideLaunch({ ...base, mark: { id: "r1", at: NOW - 1000 } })).toBeNull();
  });

  it("offline, trusts a fresh mark", () => {
    expect(decideLaunch({ ...base, online: false, mark: { id: "r1", at: NOW - 60_000 } })).toBe(RIDE_MODE_PATH);
  });

  it("offline, ignores a stale mark or none", () => {
    expect(decideLaunch({ ...base, online: false, mark: { id: "r1", at: NOW - MARK_MAX_AGE_MS } })).toBeNull();
    expect(decideLaunch({ ...base, online: false, mark: null })).toBeNull();
  });

  it("never overrides a deep link or a push tap", () => {
    expect(decideLaunch({ ...base, pathname: "/messages/abc", serverLiveId: "r1" })).toBeNull();
    expect(decideLaunch({ ...base, pathname: "/ride/join/ABC", serverLiveId: "r1" })).toBeNull();
    expect(decideLaunch({ ...base, search: "?tab=x", serverLiveId: "r1" })).toBeNull();
  });
});

describe("live ride mark", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });
  });

  it("round-trips and clears", () => {
    markLiveRide("r1", NOW);
    expect(readLiveRide()).toEqual({ id: "r1", at: NOW });
    clearLiveRide();
    expect(readLiveRide()).toBeNull();
  });

  it("reads junk as none", () => {
    localStorage.setItem("ridgeloom-live-ride", "{not json");
    expect(readLiveRide()).toBeNull();
  });
});
