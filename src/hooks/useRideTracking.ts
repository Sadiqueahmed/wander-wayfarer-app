/**
 * Follows the rider while Ride Mode is open (P7.5): GPS via watchPosition and
 * a screen wake lock so the phone doesn't sleep. Both stop when the screen
 * closes. There is no background tracking on the web (that waits for the
 * Android app, P11.2), and fixes are kept in memory only, never stored or sent.
 *
 * `anchor` is what "ahead" is computed from. It moves every ~1 km, on a new
 * OSM grid cell, or when the direction first becomes known, not on every fix,
 * so lists don't jump around and queries stay cached.
 */
import { useEffect, useRef, useState } from "react";
import { addFix, headingFromFixes, makeAnchor, needsRefresh, type Anchor, type Fix } from "@/lib/ride";

export type TrackingStatus = "starting" | "tracking" | "denied" | "unavailable";
export type WakeStatus = "on" | "unsupported" | "off";

export interface RideTracking {
  status: TrackingStatus;
  /** The latest fix (for accuracy and the "you are here" line). */
  fix: Fix | null;
  anchor: Anchor | null;
  wake: WakeStatus;
}

type WakeLockSentinelLike = { release: () => Promise<void>; addEventListener: (t: "release", f: () => void) => void };
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> } };

export function useRideTracking(): RideTracking {
  const [status, setStatus] = useState<TrackingStatus>("starting");
  const [fix, setFix] = useState<Fix | null>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [wake, setWake] = useState<WakeStatus>("off");
  const fixes = useRef<Fix[]>([]);
  const anchorRef = useRef<Anchor | null>(null);

  // GPS
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unavailable");
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const f: Fix = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          t: pos.timestamp || Date.now(),
          accuracy: pos.coords.accuracy,
        };
        fixes.current = addFix(fixes.current, f);
        setFix(f);
        setStatus("tracking");
        const heading = headingFromFixes(fixes.current);
        if (needsRefresh(anchorRef.current, f, heading)) {
          anchorRef.current = makeAnchor({ lat: f.lat, lng: f.lng }, heading);
          setAnchor(anchorRef.current);
        }
      },
      (err) => {
        // Standing still, some phones stop reporting and time out. A fix from the
        // last 2 minutes is still where the rider is.
        const lastFix = fixes.current[fixes.current.length - 1];
        if (err.code === err.TIMEOUT && lastFix && Date.now() - lastFix.t < 2 * 60_000) return;
        setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 30_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  // Keep the screen on. The browser drops the lock when the tab is hidden, so take it again on return.
  useEffect(() => {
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

  return { status, fix, anchor, wake };
}
