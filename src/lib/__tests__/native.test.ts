import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => {
  const state = { native: false, netListener: null as ((s: { connected: boolean }) => void) | null };
  return {
    state,
    geo: {
      getCurrentPosition: vi.fn(),
      watchPosition: vi.fn(),
      clearWatch: vi.fn(() => Promise.resolve()),
      checkPermissions: vi.fn(),
    },
    network: {
      getStatus: vi.fn(() => Promise.resolve({ connected: true })),
      addListener: vi.fn((_e: string, cb: (s: { connected: boolean }) => void) => {
        state.netListener = cb;
        return Promise.resolve({ remove: () => Promise.resolve() });
      }),
    },
    haptics: {
      impact: vi.fn(() => Promise.resolve()),
      notification: vi.fn(() => Promise.resolve()),
      vibrate: vi.fn(() => Promise.resolve()),
    },
  };
});
// One switch for "are we in the app?", read by isNative().
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => m.state.native } }));
vi.mock("@capacitor/geolocation", () => ({ Geolocation: m.geo }));
vi.mock("@capacitor/network", () => ({ Network: m.network }));
vi.mock("@capacitor/haptics", () => ({
  Haptics: m.haptics,
  ImpactStyle: { Heavy: "HEAVY", Light: "LIGHT" },
  NotificationType: { Warning: "WARNING" },
}));
const { geo, network, haptics, state } = m;

import { getPosition, locationAllowed, nativeGeoError, watchPosition, WATCH_RESTART_MS } from "@/lib/native/geo";
import { __resetNetworkForTests, isOnline, onNetworkChange } from "@/lib/native/network";
import { buzz } from "@/lib/native/haptics";
import { PUBLIC_SITE_URL, publicOrigin } from "@/lib/native/platform";
import { joinLink } from "@/lib/liveRide";
import { watchLink } from "@/lib/tellHome";

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  state.native = false;
  vi.clearAllMocks();
  state.netListener = null;
});

describe("nativeGeoError", () => {
  it("maps the plugin's codes to ours", () => {
    expect(nativeGeoError({ code: "OS-PLUG-GLOC-0003" })).toBe("denied");
    expect(nativeGeoError({ code: "OS-PLUG-GLOC-0007" })).toBe("off");
    expect(nativeGeoError({ code: "OS-PLUG-GLOC-0009" })).toBe("off");
    expect(nativeGeoError({ code: "OS-PLUG-GLOC-0010" })).toBe("timeout");
    expect(nativeGeoError({ code: "OS-PLUG-GLOC-0002" })).toBe("unavailable");
  });
  it("falls back to the message, then to unavailable", () => {
    expect(nativeGeoError(new Error("Location permission was denied"))).toBe("denied");
    expect(nativeGeoError(new Error("Location services are not enabled"))).toBe("off");
    expect(nativeGeoError(new Error("Could not obtain location in time"))).toBe("timeout");
    expect(nativeGeoError(null)).toBe("unavailable");
    expect(nativeGeoError("weird")).toBe("unavailable");
  });
});

describe("getPosition", () => {
  it("uses the plugin in the app", async () => {
    state.native = true;
    geo.getCurrentPosition.mockResolvedValue({ timestamp: 5, coords: { latitude: 27.5, longitude: 91.8, accuracy: 12 } });
    await expect(getPosition({ timeout: 1 })).resolves.toEqual({ lat: 27.5, lng: 91.8, accuracy: 12, t: 5 });
    expect(geo.getCurrentPosition).toHaveBeenCalledWith({ timeout: 1 });
  });
  it("rejects with our code when the plugin fails", async () => {
    state.native = true;
    geo.getCurrentPosition.mockRejectedValue({ code: "OS-PLUG-GLOC-0007" });
    await expect(getPosition()).rejects.toBe("off");
  });
  it("uses navigator.geolocation on the website", async () => {
    const getCurrentPosition = vi.fn((ok: PositionCallback) =>
      ok({ timestamp: 9, coords: { latitude: 25.5, longitude: 91.9, accuracy: 30 } } as GeolocationPosition),
    );
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
    await expect(getPosition()).resolves.toEqual({ lat: 25.5, lng: 91.9, accuracy: 30, t: 9 });
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
  it("maps browser errors", async () => {
    const getCurrentPosition = vi.fn((_ok: PositionCallback, fail: PositionErrorCallback) =>
      fail({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError),
    );
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
    await expect(getPosition()).rejects.toBe("denied");
    vi.unstubAllGlobals();
  });
  it("says unsupported when the browser has no geolocation", async () => {
    vi.stubGlobal("navigator", {});
    await expect(getPosition()).rejects.toBe("unsupported");
    vi.unstubAllGlobals();
  });
});

describe("watchPosition in the app", () => {
  it("passes fixes and errors through, and clears the watch", async () => {
    state.native = true;
    let cb: ((p: unknown, e?: unknown) => void) | null = null;
    geo.watchPosition.mockImplementation((_o: unknown, c: typeof cb) => {
      cb = c;
      return Promise.resolve("w1");
    });
    const fixes: unknown[] = [];
    const errors: string[] = [];
    const stop = watchPosition((f) => fixes.push(f), (e) => errors.push(e));
    await flush();
    cb!({ timestamp: 1, coords: { latitude: 1, longitude: 2, accuracy: 3 } });
    cb!(null, { code: "OS-PLUG-GLOC-0003" });
    expect(fixes).toEqual([{ lat: 1, lng: 2, accuracy: 3, t: 1 }]);
    expect(errors).toEqual(["denied"]);
    stop();
    expect(geo.clearWatch).toHaveBeenCalledWith({ id: "w1" });
    cb!({ timestamp: 2, coords: { latitude: 9, longitude: 9, accuracy: 1 } });
    expect(fixes).toHaveLength(1);
  });
  it("clears a watch that was stopped before its id came back", async () => {
    state.native = true;
    geo.watchPosition.mockResolvedValue("late");
    const stop = watchPosition(() => {}, () => {});
    stop();
    await flush();
    expect(geo.clearWatch).toHaveBeenCalledWith({ id: "late" });
  });
  it("starts a fresh watch after a timeout, since the plugin drops the old one", async () => {
    vi.useFakeTimers();
    state.native = true;
    const cbs: ((p: unknown, e?: unknown) => void)[] = [];
    let n = 0;
    geo.watchPosition.mockImplementation((_o: unknown, c: (p: unknown, e?: unknown) => void) => {
      cbs.push(c);
      return Promise.resolve(`w${++n}`);
    });
    const fixes: unknown[] = [];
    const errors: string[] = [];
    const stop = watchPosition((f) => fixes.push(f), (e) => errors.push(e));
    await vi.advanceTimersByTimeAsync(0);
    cbs[0](null, { code: "OS-PLUG-GLOC-0010" });
    expect(errors).toEqual(["timeout"]);
    expect(geo.clearWatch).toHaveBeenCalledWith({ id: "w1" });
    cbs[0](null, { code: "OS-PLUG-GLOC-0010" }); // a late repeat from the dead watch is ignored
    expect(errors).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(WATCH_RESTART_MS);
    expect(geo.watchPosition).toHaveBeenCalledTimes(2);
    cbs[1]({ timestamp: 7, coords: { latitude: 1, longitude: 2, accuracy: 3 } });
    expect(fixes).toEqual([{ lat: 1, lng: 2, accuracy: 3, t: 7 }]);
    stop();
    expect(geo.clearWatch).toHaveBeenCalledWith({ id: "w2" });
    vi.useRealTimers();
  });
  it("doesn't restart after a denial, or once stopped", async () => {
    vi.useFakeTimers();
    state.native = true;
    let cb: ((p: unknown, e?: unknown) => void) | null = null;
    geo.watchPosition.mockImplementation((_o: unknown, c: typeof cb) => {
      cb = c;
      return Promise.resolve("w1");
    });
    const stopDenied = watchPosition(() => {}, () => {});
    await vi.advanceTimersByTimeAsync(0);
    cb!(null, { code: "OS-PLUG-GLOC-0003" });
    await vi.advanceTimersByTimeAsync(WATCH_RESTART_MS * 2);
    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
    stopDenied();

    const stop = watchPosition(() => {}, () => {});
    await vi.advanceTimersByTimeAsync(0);
    cb!(null, { code: "OS-PLUG-GLOC-0010" });
    stop();
    await vi.advanceTimersByTimeAsync(WATCH_RESTART_MS * 2);
    expect(geo.watchPosition).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});

describe("locationAllowed", () => {
  it("asks the plugin in the app", async () => {
    state.native = true;
    geo.checkPermissions.mockResolvedValue({ location: "prompt", coarseLocation: "granted" });
    await expect(locationAllowed()).resolves.toBe(true);
    geo.checkPermissions.mockResolvedValue({ location: "denied", coarseLocation: "denied" });
    await expect(locationAllowed()).resolves.toBe(false);
  });
  it("is false when the check throws", async () => {
    state.native = true;
    geo.checkPermissions.mockRejectedValue(new Error("no"));
    await expect(locationAllowed()).resolves.toBe(false);
  });
});

describe("network", () => {
  afterEach(() => __resetNetworkForTests());
  it("follows the Network plugin in the app", async () => {
    state.native = true;
    __resetNetworkForTests(true);
    network.getStatus.mockResolvedValueOnce({ connected: false });
    const seen: boolean[] = [];
    onNetworkChange((o) => seen.push(o));
    await flush();
    expect(isOnline()).toBe(false);
    state.netListener!({ connected: true });
    state.netListener!({ connected: true }); // no change, no call
    expect(isOnline()).toBe(true);
    expect(seen).toEqual([false, true]);
  });
  it("follows browser events on the website", () => {
    vi.stubGlobal("window", new EventTarget());
    __resetNetworkForTests(true);
    const seen: boolean[] = [];
    const stop = onNetworkChange((o) => seen.push(o));
    window.dispatchEvent(new Event("offline"));
    expect(isOnline()).toBe(false);
    stop();
    window.dispatchEvent(new Event("online"));
    expect(isOnline()).toBe(true);
    expect(seen).toEqual([false]);
    expect(network.addListener).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("buzz", () => {
  it("uses Haptics in the app", () => {
    state.native = true;
    buzz("tap");
    buzz("alert");
    buzz("sos");
    expect(haptics.impact).toHaveBeenCalledWith({ style: "HEAVY" });
    expect(haptics.notification).toHaveBeenCalledWith({ type: "WARNING" });
    expect(haptics.vibrate).toHaveBeenCalledWith({ duration: 1000 });
  });
  it("uses navigator.vibrate on the website, and never throws", () => {
    const vibrate = vi.fn();
    vi.stubGlobal("navigator", { vibrate });
    buzz("alert");
    expect(vibrate).toHaveBeenCalledWith([200, 100, 200]);
    vi.stubGlobal("navigator", {
      vibrate: () => {
        throw new Error("blocked");
      },
    });
    expect(() => buzz("tap")).not.toThrow();
    vi.unstubAllGlobals();
  });
  it("a light buzz is app only: a soft tick in the app, nothing on the website", () => {
    state.native = true;
    buzz("light");
    expect(haptics.impact).toHaveBeenCalledWith({ style: "LIGHT" });
    state.native = false;
    const vibrate = vi.fn();
    vi.stubGlobal("navigator", { vibrate });
    buzz("light");
    expect(vibrate).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("publicOrigin", () => {
  it("is the page on the website and the public site in the app", () => {
    expect(publicOrigin()).toBe(PUBLIC_SITE_URL); // no window (prerender, tests)
    vi.stubGlobal("window", { location: { origin: "https://preview.example" } });
    expect(publicOrigin()).toBe("https://preview.example");
    state.native = true;
    expect(publicOrigin()).toBe(PUBLIC_SITE_URL);
    expect(watchLink("abc")).toBe(`${PUBLIC_SITE_URL}/watch/abc`);
    expect(joinLink("K3X9")).toContain(PUBLIC_SITE_URL);
    expect(joinLink("K3X9")).not.toContain("localhost");
    vi.unstubAllGlobals();
  });
});
