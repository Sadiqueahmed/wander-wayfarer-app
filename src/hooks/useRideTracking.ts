/**
 * Follows the rider while Ride Mode is open (P7.5): GPS via watchPosition and
 * a screen wake lock so the phone doesn't sleep. In the Android app, GPS comes
 * from the Capacitor plugin and the screen is kept on natively (P11.1). Fixes
 * are kept in memory only; Ride together decides what the group gets.
 *
 * In a live ride in the app (`background`), GPS comes from the RideLocation
 * foreground service instead (P11.2), so the group and family keep getting
 * positions with the screen off or Google Maps in front. Its notification has
 * a "Stop sharing" button; after that (or if Android refuses to start it)
 * Ride Mode follows the rider on screen only until they turn it back on.
 * Everything stops when Ride Mode closes. The website has no background
 * tracking.
 *
 * `anchor` is what "ahead" is computed from. It moves every ~1 km, on a new
 * OSM grid cell, or when the direction first becomes known, not on every fix,
 * so lists don't jump around and queries stay cached.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { KeepAwake } from "@capacitor-community/keep-awake";
import { watchPosition, type GeoError } from "@/lib/native/geo";
import { isNative } from "@/lib/native/platform";
import { isMoving, samePlan, startBackgroundWatch, trackingPlan, type Plan } from "@/lib/native/rideLocation";
import { setPower, watchBrowserBattery } from "@/lib/native/phonePower";
import { addFix, headingFromFixes, makeAnchor, needsRefresh, type Anchor, type Fix } from "@/lib/ride";

export type TrackingStatus = "starting" | "tracking" | "denied" | "off" | "unavailable";
export type WakeStatus = "on" | "unsupported" | "off";
/**
 * Sharing with the screen off (app, live ride only). "none": not asked for
 * (website, or not in a ride). "stopped": the rider tapped Stop sharing.
 * "failed": Android wouldn't start it.
 */
export type BackgroundStatus = "none" | "starting" | "on" | "stopped" | "failed";

export interface RideTracking {
  status: TrackingStatus;
  /** The latest fix (for accuracy and the "you are here" line). */
  fix: Fix | null;
  anchor: Anchor | null;
  wake: WakeStatus;
  background: BackgroundStatus;
  /** Turn screen-off sharing back on after "stopped" or "failed". */
  resumeBackground: () => void;
}

type WakeLockSentinelLike = { release: () => Promise<void>; addEventListener: (t: "release", f: () => void) => void };
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> } };

const NOTIFICATION = {
  title: "Sharing your location with your group",
  text: "Your group and anyone you told at home can see where you are until you end or leave the ride, or tap Stop sharing.",
};

export function useRideTracking({ background = false }: { background?: boolean } = {}): RideTracking {
  const [status, setStatus] = useState<TrackingStatus>("starting");
  const [fix, setFix] = useState<Fix | null>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [wake, setWake] = useState<WakeStatus>("off");
  const [bg, setBg] = useState<BackgroundStatus>("none");
  // Set when the rider stopped screen-off sharing, or Android refused it.
  const [paused, setPaused] = useState<"stopped" | "failed" | null>(null);
  const fixes = useRef<Fix[]>([]);
  const anchorRef = useRef<Anchor | null>(null);
  /** When the last fix of any accuracy arrived (the buffer drops poor ones). */
  const lastAt = useRef(0);

  const onFix = useRef((f: Fix) => {
    lastAt.current = Date.now();
    fixes.current = addFix(fixes.current, f);
    setFix(f);
    setStatus("tracking");
    const heading = headingFromFixes(fixes.current);
    if (needsRefresh(anchorRef.current, f, heading)) {
      anchorRef.current = makeAnchor({ lat: f.lat, lng: f.lng }, heading);
      setAnchor(anchorRef.current);
    }
  }).current;

  const onError = useRef((err: GeoError) => {
    // Standing still, some phones stop reporting and time out. A fix from the
    // last 2 minutes is still where the rider is.
    const lastFix = fixes.current[fixes.current.length - 1];
    if ((err === "timeout" || err === "unavailable") && lastFix && Date.now() - lastFix.t < 2 * 60_000) return;
    setStatus(err === "denied" ? "denied" : err === "off" ? "off" : "unavailable");
  }).current;

  const useService = background && isNative() && paused === null;

  // GPS
  useEffect(() => {
    if (!useService) {
      setBg(background && isNative() && paused ? paused : "none");
      return watchPosition(onFix, onError, { enableHighAccuracy: true, maximumAge: 5_000, timeout: 30_000 });
    }

    setBg("starting");
    let battery: number | null = null;
    let charging = false;
    let speed: number | null = null;
    let plan: Plan | null = null;
    const nextPlan = () =>
      trackingPlan({ moving: isMoving(fixes.current, speed), visible: document.visibilityState === "visible", battery, charging });
    plan = nextPlan();

    const watch = startBackgroundWatch(
      {
        onFix: (f) => {
          battery = f.battery;
          charging = f.charging;
          // The group sees it too (RR5a).
          setPower(f.battery, f.charging);
          speed = f.speed;
          onFix({ lat: f.lat, lng: f.lng, accuracy: f.accuracy, t: f.t });
          const next = nextPlan();
          if (!samePlan(plan, next)) {
            plan = next;
            watch.update(next);
          }
        },
        onAvailability: (ok) => {
          if (!ok) onError("unavailable");
        },
        onStarted: () => setBg("on"),
        onStopped: (reason) => setPaused(reason === "user" ? "stopped" : "failed"),
        onError: (err) => {
          if (err === "denied" || err === "off") onError(err);
          setPaused("failed");
        },
      },
      { ...NOTIFICATION, plan },
    );

    // Screen on or off changes how often a fix is worth asking for.
    const onVisibility = () => {
      const next = nextPlan();
      if (!samePlan(plan, next)) {
        plan = next;
        watch.update(next);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // The service doesn't time out like watchPosition does: after 2 minutes
    // without a fix (a tunnel, a deep valley), say so, and the group heartbeat stops.
    const startedAt = Date.now();
    const quiet = setInterval(() => {
      if (Date.now() - Math.max(lastAt.current, startedAt) > 2 * 60_000) onError("timeout");
    }, 30_000);

    return () => {
      clearInterval(quiet);
      document.removeEventListener("visibilitychange", onVisibility);
      watch.stop();
    };
  }, [useService, background, paused, onFix, onError]);

  // A new ride starts with screen-off sharing on again.
  useEffect(() => {
    if (!background) setPaused(null);
  }, [background]);

  const resumeBackground = useCallback(() => setPaused(null), []);

  // The phone's battery for the group (RR5a), where the browser can read it.
  useEffect(() => watchBrowserBattery(), []);

  // Keep the screen on. The browser drops the lock when the tab is hidden, so take it again on return.
  useEffect(() => {
    // The Android WebView has no Wake Lock API: the app keeps the screen on natively.
    if (isNative()) {
      let cancelled = false;
      KeepAwake.keepAwake()
        .then(() => !cancelled && setWake("on"))
        .catch(() => !cancelled && setWake("unsupported"));
      return () => {
        cancelled = true;
        void KeepAwake.allowSleep().catch(() => {});
      };
    }
    const nav = navigator as WakeLockNavigator;
    if (!nav.wakeLock) {
      setWake("unsupported");
      return;
    }
    let lock: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const take = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const l = await nav.wakeLock!.request("screen");
        if (cancelled) {
          void l.release();
          return;
        }
        lock = l;
        setWake("on");
        l.addEventListener("release", () => setWake("off"));
      } catch {
        setWake("off");
      }
    };
    void take();
    const onVisible = () => void take();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, []);

  return { status, fix, anchor, wake, background: bg, resumeBackground };
}
