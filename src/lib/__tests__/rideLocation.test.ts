import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => {
  const listeners = new Map<string, (d: unknown) => void>();
  return {
    listeners,
    plugin: {
      start: vi.fn(() => Promise.resolve({ notifications: true })),
      update: vi.fn(() => Promise.resolve()),
      stop: vi.fn(() => Promise.resolve()),
      card: vi.fn(() => Promise.resolve()),
      addListener: vi.fn((event: string, cb: (d: unknown) => void) => {
        listeners.set(event, cb);
        return Promise.resolve({ remove: vi.fn(() => Promise.resolve()) });
      }),
    },
    geo: {
      checkPermissions: vi.fn(() => Promise.resolve({ location: "granted", coarseLocation: "granted" })),
      requestPermissions: vi.fn(() => Promise.resolve({ location: "granted", coarseLocation: "granted" })),
    },
  };
});
vi.mock("@capacitor/core", () => ({ registerPlugin: () => m.plugin }));
vi.mock("@capacitor/geolocation", () => ({ Geolocation: m.geo }));

import { isMoving, onRideCardSos, samePlan, showRideCard, startBackgroundWatch, trackingPlan } from "@/lib/native/rideLocation";
import { rideCard } from "@/lib/rideCard";

const flush = () => new Promise((r) => setTimeout(r, 0));
const handlers = () => ({
  onFix: vi.fn(),
  onAvailability: vi.fn(),
  onStarted: vi.fn(),
  onStopped: vi.fn(),
  onError: vi.fn(),
});
const OPTS = { title: "T", text: "X", plan: { intervalMs: 10_000, minIntervalMs: 5_000 } };

beforeEach(() => {
  vi.clearAllMocks();
  m.listeners.clear();
});

describe("trackingPlan", () => {
  const base = { moving: true, visible: true, battery: 80, charging: false };

  it("asks often while moving with the screen on, less with it off", () => {
    expect(trackingPlan(base).intervalMs).toBe(5_000);
    expect(trackingPlan({ ...base, visible: false }).intervalMs).toBe(10_000);
  });

  it("stretches the interval on a low or critical battery", () => {
    expect(trackingPlan({ ...base, battery: 25 }).intervalMs).toBe(15_000);
    expect(trackingPlan({ ...base, battery: 10 }).intervalMs).toBe(30_000);
  });

  it("ignores the battery level while charging or when it's unknown", () => {
    expect(trackingPlan({ ...base, battery: 10, charging: true }).intervalMs).toBe(5_000);
    expect(trackingPlan({ ...base, battery: null }).intervalMs).toBe(5_000);
  });

  it("asks every 30 s when stopped, every minute on a critical battery", () => {
    expect(trackingPlan({ ...base, moving: false }).intervalMs).toBe(30_000);
    expect(trackingPlan({ ...base, moving: false, battery: 12 }).intervalMs).toBe(60_000);
  });

  it("never asks faster than the minimum interval allows", () => {
    for (const battery of [80, 25, 10]) {
      for (const moving of [true, false]) {
        const p = trackingPlan({ ...base, battery, moving });
        expect(p.minIntervalMs).toBeLessThanOrEqual(p.intervalMs);
      }
    }
  });

  it("compares plans", () => {
    expect(samePlan(null, trackingPlan(base))).toBe(false);
    expect(samePlan(trackingPlan(base), trackingPlan(base))).toBe(true);
  });
});

describe("isMoving", () => {
  const at = (sec: number, northM: number) => ({ lat: 27 + northM / 111_000, lng: 92, t: sec * 1000 });

  it("is moving when the phone reports speed", () => {
    expect(isMoving([at(0, 0), at(200, 0)], 5)).toBe(true);
  });

  it("assumes moving until there are 90 s of fixes", () => {
    expect(isMoving([], null)).toBe(true);
    expect(isMoving([at(0, 0), at(60, 0)], null)).toBe(true);
  });

  it("is stopped after 2 minutes within 100 m, and moving again after 100 m", () => {
    expect(isMoving([at(0, 0), at(60, 20), at(120, 30)], 0)).toBe(false);
    expect(isMoving([at(0, 0), at(60, 20), at(120, 150)], 0)).toBe(true);
  });

  it("only looks at the last 2 minutes", () => {
    // Moved 500 m long ago, then still for 2 minutes.
    expect(isMoving([at(0, 0), at(10, 500), at(100, 520), at(220, 530)], null)).toBe(false);
  });
});

describe("startBackgroundWatch", () => {
  it("starts the service with the plan and passes fixes on", async () => {
    const h = handlers();
    startBackgroundWatch(h, OPTS);
    await flush();
    expect(m.plugin.start).toHaveBeenCalledWith({ title: "T", text: "X", intervalMs: 10_000, minIntervalMs: 5_000 });
    expect(h.onStarted).toHaveBeenCalled();
    m.listeners.get("fix")!({ lat: 27, lng: 92, accuracy: 8, t: 1000, speed: -1, battery: 40, charging: false });
    expect(h.onFix).toHaveBeenCalledWith({ lat: 27, lng: 92, accuracy: 8, t: 1000, speed: null, battery: 40, charging: false });
    m.listeners.get("fix")!({ lat: 27, lng: 92, accuracy: 8, t: 1000, speed: 3, battery: -1, charging: true });
    expect(h.onFix).toHaveBeenLastCalledWith(expect.objectContaining({ speed: 3, battery: null, charging: true }));
  });

  it("asks for location first if Ride Mode doesn't have it", async () => {
    m.geo.checkPermissions.mockResolvedValueOnce({ location: "prompt", coarseLocation: "prompt" });
    startBackgroundWatch(handlers(), OPTS);
    await flush();
    expect(m.geo.requestPermissions).toHaveBeenCalled();
    expect(m.plugin.start).toHaveBeenCalled();
  });

  it("reports why it couldn't start", async () => {
    for (const [code, want] of [["denied", "denied"], ["off", "off"], ["unavailable", "unavailable"], [undefined, "unavailable"]]) {
      m.plugin.start.mockRejectedValueOnce({ code });
      const h = handlers();
      startBackgroundWatch(h, OPTS);
      await flush();
      expect(h.onError).toHaveBeenCalledWith(want);
      expect(h.onStarted).not.toHaveBeenCalled();
    }
  });

  it("tells when the rider stopped it from the notification, once", async () => {
    const h = handlers();
    startBackgroundWatch(h, OPTS);
    await flush();
    m.listeners.get("stopped")!({ reason: "user" });
    m.listeners.get("stopped")!({ reason: "user" });
    expect(h.onStopped).toHaveBeenCalledTimes(1);
    expect(h.onStopped).toHaveBeenCalledWith("user");
    m.listeners.get("fix")!({ lat: 27, lng: 92, accuracy: 8, t: 1, speed: 0, battery: 50, charging: false });
    expect(h.onFix).not.toHaveBeenCalled();
  });

  it("changes the plan, and stops the service and its listeners", async () => {
    const h = handlers();
    const w = startBackgroundWatch(h, OPTS);
    await flush();
    w.update({ intervalMs: 30_000, minIntervalMs: 15_000 });
    expect(m.plugin.update).toHaveBeenCalledWith({ intervalMs: 30_000, minIntervalMs: 15_000 });
    w.stop();
    await flush();
    expect(m.plugin.stop).toHaveBeenCalled();
    m.listeners.get("availability")!({ available: false });
    expect(h.onAvailability).not.toHaveBeenCalled();
    w.update({ intervalMs: 5_000, minIntervalMs: 2_000 });
    expect(m.plugin.update).toHaveBeenCalledTimes(1);
  });

  it("stops the service if Ride Mode closed before it started", async () => {
    const h = handlers();
    const w = startBackgroundWatch(h, OPTS);
    w.stop();
    await flush();
    expect(h.onStarted).not.toHaveBeenCalled();
    expect(m.plugin.stop).toHaveBeenCalled();
  });
});

describe("live ride card (N4)", () => {
  it("sends the card to the service", () => {
    const card = rideCard({ rideTitle: "R", riders: 2, kmLeft: 5, totalKm: 10, nextStop: null, alerts: [], fuel: null });
    showRideCard(card);
    expect(m.plugin.card).toHaveBeenCalledWith(card);
  });

  it("hears the SOS button until unsubscribed", async () => {
    const cb = vi.fn();
    const off = onRideCardSos(cb);
    m.listeners.get("sos")!(undefined);
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    await flush();
    const handle = await (m.plugin.addListener.mock.results.at(-1)!.value as Promise<{ remove: ReturnType<typeof vi.fn> }>);
    expect(handle.remove).toHaveBeenCalled();
  });
});
