/**
 * Location with the screen off, for a live ride in the Android app (P11.2).
 *
 * The app's own plugin, `RideLocation` (android/app/src/main/java/com/ridgeloom/app/ridelocation/),
 * runs a foreground service with an ongoing "Sharing your location with your
 * group" notification and a "Stop sharing" button. It is started only while
 * Ride Mode is on screen, so Android keeps "while in use" location and the app
 * never asks for background location.
 *
 * How often it asks for a fix is chosen here (`trackingPlan`): often while
 * moving with the screen on, less with the screen off, less again when the
 * battery is low or the rider has stopped. Accuracy is always high: a
 * network-only fix in the hills can be kilometres off.
 */
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { haversineKm } from "@/lib/geo/corridor";
import type { RideCard } from "@/lib/rideCard";
import type { GeoError, GeoFix } from "./geo";

export interface BackgroundFix extends GeoFix {
  /** m/s, or null when the phone didn't say. */
  speed: number | null;
  /** 0–100, or null when unknown. */
  battery: number | null;
  charging: boolean;
}

/** "user": the rider tapped Stop sharing. "closed": the app was swiped away. "error": Android refused. */
export type StopReason = "user" | "closed" | "error";

export interface Plan {
  intervalMs: number;
  minIntervalMs: number;
}

interface NativeFix {
  lat: number;
  lng: number;
  accuracy: number;
  t: number;
  speed: number;
  battery: number;
  charging: boolean;
}

interface RideLocationPlugin {
  start(opts: { title: string; text: string } & Plan): Promise<{ notifications: boolean }>;
  update(opts: Plan): Promise<void>;
  stop(): Promise<void>;
  card(card: RideCard): Promise<void>;
  sent(): Promise<void>;
  interrupted(): Promise<{ interrupted: boolean; at: number }>;
  batteryHelp(): Promise<{ exempt: boolean; manufacturer: string; brand: string }>;
  askBatteryExemption(): Promise<{ exempt: boolean }>;
  openBatterySettings(): Promise<{ opened: "autostart" | "app" | "none" }>;
  addListener(event: "sos", cb: () => void): Promise<PluginListenerHandle>;
  addListener(event: "fix", cb: (f: NativeFix) => void): Promise<PluginListenerHandle>;
  addListener(event: "availability", cb: (a: { available: boolean }) => void): Promise<PluginListenerHandle>;
  addListener(event: "stopped", cb: (s: { reason: StopReason }) => void): Promise<PluginListenerHandle>;
}

const RideLocation = registerPlugin<RideLocationPlugin>("RideLocation");

/* ------------------------------------------------------------------ */
/* How often to ask for a fix                                          */

export const LOW_BATTERY = 30;
export const CRITICAL_BATTERY = 15;
/** Faster than this (m/s, about 7 km/h) is moving. */
export const MOVING_SPEED = 2;
/** Moved this far within MOVING_WINDOW_MS is moving. */
export const MOVING_KM = 0.1;
export const MOVING_WINDOW_MS = 2 * 60_000;

/**
 * The group only gets a position every 30 s or 200 m (`shouldSend`), so with
 * the screen off a fix every 10 s is plenty (200 m at 70 km/h is 10 s).
 * Stopped, every 30 s keeps "last seen" fresh. Low battery stretches both.
 */
export function trackingPlan(i: { moving: boolean; visible: boolean; battery: number | null; charging: boolean }): Plan {
  const level = i.charging || i.battery == null ? 100 : i.battery;
  if (!i.moving) return level <= CRITICAL_BATTERY ? { intervalMs: 60_000, minIntervalMs: 30_000 } : { intervalMs: 30_000, minIntervalMs: 15_000 };
  if (level <= CRITICAL_BATTERY) return { intervalMs: 30_000, minIntervalMs: 15_000 };
  if (level <= LOW_BATTERY) return { intervalMs: 15_000, minIntervalMs: 10_000 };
  return i.visible ? { intervalMs: 5_000, minIntervalMs: 2_000 } : { intervalMs: 10_000, minIntervalMs: 5_000 };
}

/**
 * Moving: the phone says so (speed), or the rider covered 100 m in the last
 * 2 minutes. Until there are 90 s of fixes to judge by, assume moving, so a
 * ride starts with frequent fixes rather than slow ones.
 */
export function isMoving(fixes: readonly { lat: number; lng: number; t: number }[], speed: number | null): boolean {
  if (speed != null && speed >= MOVING_SPEED) return true;
  const last = fixes[fixes.length - 1];
  if (!last) return true;
  const recent = fixes.filter((f) => last.t - f.t <= MOVING_WINDOW_MS);
  if (last.t - recent[0].t < 90_000) return true;
  return recent.some((f) => haversineKm(f, last) >= MOVING_KM);
}

export const samePlan = (a: Plan | null, b: Plan) => a?.intervalMs === b.intervalMs && a?.minIntervalMs === b.minIntervalMs;

/* ------------------------------------------------------------------ */
/* The watch                                                           */

export interface BackgroundWatch {
  update(plan: Plan): void;
  stop(): void;
}

const toFix = (f: NativeFix): BackgroundFix => ({
  lat: f.lat,
  lng: f.lng,
  accuracy: f.accuracy,
  t: f.t || Date.now(),
  speed: f.speed >= 0 ? f.speed : null,
  battery: f.battery >= 0 ? f.battery : null,
  charging: Boolean(f.charging),
});

const startError = (err: unknown): GeoError => {
  const code = String((err as { code?: unknown } | null)?.code ?? "");
  return code === "denied" || code === "off" ? code : "unavailable";
};

/**
 * Starts the service and follows the phone through it. Location permission is
 * asked for first if Ride Mode doesn't have it yet (the service can't ask).
 * `onError` means it didn't start; `onStopped` means it stopped later.
 */
export function startBackgroundWatch(
  h: {
    onFix: (fix: BackgroundFix) => void;
    onAvailability: (available: boolean) => void;
    onStarted: () => void;
    onStopped: (reason: StopReason) => void;
    onError: (err: GeoError) => void;
  },
  opts: { title: string; text: string; plan: Plan },
): BackgroundWatch {
  let stopped = false;
  const handles: Promise<PluginListenerHandle>[] = [
    RideLocation.addListener("fix", (f) => !stopped && h.onFix(toFix(f))),
    RideLocation.addListener("availability", (a) => !stopped && h.onAvailability(a.available)),
    RideLocation.addListener("stopped", (s) => {
      if (stopped) return;
      stopped = true;
      h.onStopped(s.reason);
    }),
  ];

  void (async () => {
    try {
      const perm = await Geolocation.checkPermissions();
      if (perm.location !== "granted" && perm.coarseLocation !== "granted") await Geolocation.requestPermissions();
    } catch {
      // Location services off makes checkPermissions throw on some phones; start() reports it.
    }
    if (stopped) return;
    try {
      await RideLocation.start({ title: opts.title, text: opts.text, ...opts.plan });
      if (stopped) void RideLocation.stop();
      else h.onStarted();
    } catch (e) {
      if (!stopped) h.onError(startError(e));
    }
  })();

  return {
    update: (plan) => {
      if (!stopped) void RideLocation.update(plan).catch(() => {});
    },
    stop: () => {
      stopped = true;
      void RideLocation.stop().catch(() => {});
      for (const p of handles) void p.then((x) => x.remove()).catch(() => {});
    },
  };
}

/* ------------------------------------------------------------------ */
/* The live ride card (N4)                                             */

/** Redraws the sharing notification as the ride card. Ignored when the service isn't running. */
export function showRideCard(card: RideCard): void {
  void RideLocation.card(card).catch(() => {});
}

/**
 * The card's SOS button was pressed: the app comes to the front and Ride Mode
 * opens its SOS screen. Nothing is sent from the notification itself, so a
 * pocket press can't raise an SOS. Returns the unsubscribe.
 */
export function onRideCardSos(cb: () => void): () => void {
  const handle = RideLocation.addListener("sos", cb);
  return () => void handle.then((h) => h.remove()).catch(() => {});
}

/* ------------------------------------------------------------------ */
/* RR4: phones that kill ride sharing                                  */

/**
 * A position reached the group. The service's watchdog warns (notification +
 * buzz) when none has for 5 min while the phone has signal.
 */
export function noteSent(): void {
  void RideLocation.sent().catch(() => {});
}

/**
 * Was sharing cut off by the phone last time (the app was killed, not
 * stopped)? `at` = when the last position got out (ms, 0 = unknown).
 * Asking clears it, so it's said once.
 */
export async function takeInterrupted(): Promise<{ at: number } | null> {
  try {
    const r = await RideLocation.interrupted();
    return r.interrupted ? { at: r.at } : null;
  } catch {
    return null;
  }
}

export interface BatteryHelp {
  /** Left out of battery optimisation already. */
  exempt: boolean;
  manufacturer: string;
  brand: string;
}

export async function batteryHelp(): Promise<BatteryHelp | null> {
  try {
    return await RideLocation.batteryHelp();
  } catch {
    return null;
  }
}

/** Android's own dialog. Resolves whether the app is left out now. */
export async function askBatteryExemption(): Promise<boolean> {
  try {
    return (await RideLocation.askBatteryExemption()).exempt;
  } catch {
    return false;
  }
}

/** The phone maker's autostart screen when known, else the app's settings. */
export async function openBatterySettings(): Promise<void> {
  await RideLocation.openBatterySettings().catch(() => {});
}
