/**
 * Location for both the website and the Android app (P11.1).
 *
 * In the app it uses the Capacitor Geolocation plugin (Google's fused location
 * provider, the Android permission dialog, and a clear "location is off"
 * error); on the website it uses `navigator.geolocation`. Callers get the same
 * fix shape and the same short error codes either way.
 */
import { Geolocation } from "@capacitor/geolocation";
import { isNative } from "./platform";

export type GeoError = "denied" | "off" | "timeout" | "unavailable" | "unsupported";

export interface GeoFix {
  lat: number;
  lng: number;
  accuracy: number;
  /** When the fix was taken (ms since epoch). */
  t: number;
}

export interface GeoOptions {
  enableHighAccuracy?: boolean;
  timeout?: number;
  maximumAge?: number;
}

type Coords = { latitude: number; longitude: number; accuracy: number };

/** The newest fix this session, kept in memory only (never stored). */
let lastFix: GeoFix | null = null;

const toFix = (pos: { coords: Coords; timestamp?: number }): GeoFix => {
  lastFix = {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: pos.coords.accuracy,
    t: pos.timestamp || Date.now(),
  };
  return lastFix;
};

/**
 * The rider's last known position if we already have one from this session
 * and it's newer than `maxAgeMs`. Never asks for location.
 */
export function lastKnownFix(maxAgeMs = 30 * 60_000): GeoFix | null {
  return lastFix && Date.now() - lastFix.t <= maxAgeMs ? lastFix : null;
}

/** Plugin error codes (see the @capacitor/geolocation README) to ours. */
export function nativeGeoError(err: unknown): GeoError {
  const code = String((err as { code?: unknown } | null)?.code ?? "");
  const message = String((err as { message?: unknown } | null)?.message ?? "");
  if (code === "OS-PLUG-GLOC-0003" || /denied/i.test(message)) return "denied";
  if (code === "OS-PLUG-GLOC-0007" || code === "OS-PLUG-GLOC-0009" || /not enabled|disabled/i.test(message)) return "off";
  if (code === "OS-PLUG-GLOC-0010" || /in time|timed? ?out/i.test(message)) return "timeout";
  return "unavailable";
}

function webGeoError(err: GeolocationPositionError): GeoError {
  if (err.code === err.PERMISSION_DENIED) return "denied";
  if (err.code === err.TIMEOUT) return "timeout";
  return "unavailable";
}

const hasWebGeo = () => typeof navigator !== "undefined" && "geolocation" in navigator;

/** One fix. Rejects with a `GeoError`. */
export async function getPosition(opts: GeoOptions = {}): Promise<GeoFix> {
  if (isNative()) {
    try {
      return toFix(await Geolocation.getCurrentPosition(opts));
    } catch (e) {
      throw nativeGeoError(e);
    }
  }
  if (!hasWebGeo()) throw "unsupported" satisfies GeoError;
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(toFix(pos)),
      (err) => reject(webGeoError(err)),
      opts,
    );
  });
}

/** How long to wait before watching again after a timeout or lost signal. */
export const WATCH_RESTART_MS = 3_000;

/**
 * Follows the phone's position. Returns a function that stops it. The plugin
 * hands back its watch id asynchronously, so stopping early is handled too.
 */
export function watchPosition(
  onFix: (fix: GeoFix) => void,
  onError: (err: GeoError) => void,
  opts: GeoOptions = {},
): () => void {
  if (isNative()) {
    // On Android the plugin drops a watch after its first error ("save": false),
    // so a timeout in a tunnel or in airplane mode would end it for good. After
    // a timeout or a lost signal, clear it and start a fresh one.
    let stopped = false;
    let id: string | null = null;
    let restart: ReturnType<typeof setTimeout> | null = null;
    const clear = () => {
      if (id) void Geolocation.clearWatch({ id });
      id = null;
    };
    const start = () => {
      let dead = false;
      const fail = (e: unknown) => {
        if (stopped || dead) return;
        dead = true;
        clear();
        const err = nativeGeoError(e);
        onError(err);
        if (err === "timeout" || err === "unavailable") restart = setTimeout(start, WATCH_RESTART_MS);
      };
      Geolocation.watchPosition(
        // Android only: ask for a fix about every 5 s, and no faster than every 2 s.
        { ...opts, interval: 5_000, minimumUpdateInterval: 2_000 },
        (pos, err) => {
          if (stopped || dead) return;
          if (pos) onFix(toFix(pos));
          else if (err) fail(err);
        },
      )
        .then((watchId) => {
          if (stopped || dead) void Geolocation.clearWatch({ id: watchId });
          else id = watchId;
        })
        .catch(fail);
    };
    start();
    return () => {
      stopped = true;
      if (restart) clearTimeout(restart);
      clear();
    };
  }
  if (!hasWebGeo()) {
    onError("unsupported");
    return () => {};
  }
  const id = navigator.geolocation.watchPosition(
    (pos) => onFix(toFix(pos)),
    (err) => onError(webGeoError(err)),
    opts,
  );
  return () => navigator.geolocation.clearWatch(id);
}

/** Whether location is already allowed, so it can be read without a prompt. */
export async function locationAllowed(): Promise<boolean> {
  try {
    if (isNative()) {
      const status = await Geolocation.checkPermissions();
      return status.location === "granted" || status.coarseLocation === "granted";
    }
    const status = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
    return status?.state === "granted";
  } catch {
    return false;
  }
}
