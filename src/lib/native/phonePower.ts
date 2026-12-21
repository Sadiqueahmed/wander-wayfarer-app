/**
 * This phone's battery during a live ride (RR5a), so the group sees
 * "Battery 8%" next to a rider instead of guessing why they went quiet.
 *
 * Two sources, newest wins:
 *  - the app's RideLocation service, which reads Android's BatteryManager
 *    with every background fix (fed in by useRideTracking);
 *  - the browser's Battery Status API (Chrome, Android WebView). Safari and
 *    Firefox don't have it: then the level stays unknown, never guessed.
 *
 * Kept in memory only; it goes out with the position and nowhere else.
 */

export interface PhonePower {
  /** 0–100, or null when the phone doesn't say. */
  level: number | null;
  charging: boolean;
}

let current: PhonePower = { level: null, charging: false };

export const getPower = (): PhonePower => current;

/** A reading from either source. Junk (NaN, out of range) is ignored. */
export function setPower(level: number | null | undefined, charging: boolean | null | undefined): void {
  if (typeof level !== "number" || !Number.isFinite(level) || level < 0 || level > 100) return;
  current = { level: Math.round(level), charging: Boolean(charging) };
}

/** For tests. */
export function resetPower(): void {
  current = { level: null, charging: false };
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener(type: "levelchange" | "chargingchange", f: () => void): void;
  removeEventListener(type: "levelchange" | "chargingchange", f: () => void): void;
}

/** Follows the browser's battery while it runs; returns a stop function. */
export function watchBrowserBattery(): () => void {
  const nav = (typeof navigator !== "undefined" ? navigator : null) as (Navigator & { getBattery?: () => Promise<BatteryManagerLike> }) | null;
  if (!nav?.getBattery) return () => {};
  let battery: BatteryManagerLike | null = null;
  let stopped = false;
  const read = () => battery && setPower(battery.level * 100, battery.charging);
  nav
    .getBattery()
    .then((b) => {
      if (stopped) return;
      battery = b;
      read();
      b.addEventListener("levelchange", read);
      b.addEventListener("chargingchange", read);
    })
    .catch(() => {});
  return () => {
    stopped = true;
    battery?.removeEventListener("levelchange", read);
    battery?.removeEventListener("chargingchange", read);
  };
}
