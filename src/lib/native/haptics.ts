/**
 * A buzz you can feel through a glove or a tank bag (P11.1). In the app it uses
 * the Capacitor Haptics plugin; on the website, `navigator.vibrate` where the
 * browser has it (Android Chrome does, iPhones don't). Never throws.
 *
 * - `light`: a small confirmation in the app (save, refresh). App only: on the
 *   website a phone buzz for every save would be noise.
 * - `tap`: a firm press on a big Ride Mode button.
 * - `alert`: something needs a look (a rider fell behind).
 * - `sos`: an SOS went out.
 */
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { isNative } from "./platform";

export type Buzz = "light" | "tap" | "alert" | "sos";

const WEB_PATTERN: Record<Exclude<Buzz, "light">, number | number[]> = {
  tap: 30,
  alert: [200, 100, 200],
  sos: [400, 150, 400, 150, 400],
};

export function buzz(kind: Buzz): void {
  try {
    if (isNative()) {
      if (kind === "light") void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      else if (kind === "tap") void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
      else if (kind === "alert") void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
      else void Haptics.vibrate({ duration: 1_000 }).catch(() => {});
      return;
    }
    if (kind === "light") return;
    if (typeof navigator !== "undefined") navigator.vibrate?.(WEB_PATTERN[kind]);
  } catch {
    // No vibration motor, or the browser refused: nothing to do.
  }
}
