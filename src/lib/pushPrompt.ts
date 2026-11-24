/**
 * The "Get notified when Ridgeloom is closed" card (R1.12): when to show it,
 * and what it offers. We never ask for notification permission on page load;
 * a rider taps "Turn on" in the bell or on the notifications page.
 */

export type PushPromptState =
  /** Show "Turn on". */
  | "ask"
  /** iPhone/iPad Safari outside the Home Screen: web push needs the site added there first. */
  | "ios-home-screen"
  /** Already on, blocked, dismissed, not signed in, or the browser can't do it. */
  | "hidden";

export interface PushPromptInput {
  signedIn: boolean;
  /** The Android app: permission is asked with askForPush, not the browser. */
  native: boolean;
  /** "granted" | "denied" | "default", or null when the browser has no Notification API. */
  permission: NotificationPermission | null;
  /** The browser has a service worker and PushManager. */
  pushSupported: boolean;
  isIos: boolean;
  /** Opened from the Home Screen (display-mode: standalone). */
  standalone: boolean;
  dismissed: boolean;
}

export function pushPromptState(i: PushPromptInput): PushPromptState {
  if (!i.signedIn || i.dismissed) return "hidden";
  if (i.native) return i.permission === "granted" ? "hidden" : "ask";
  if (i.isIos && !i.standalone) return "ios-home-screen";
  if (!i.pushSupported || i.permission === null) return "hidden";
  return i.permission === "default" ? "ask" : "hidden";
}

/** iPhone, iPad (including iPadOS that says it's a Mac), iPod. */
export function isIosDevice(ua: string, maxTouchPoints = 0): boolean {
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
}

export const PUSH_PROMPT_DISMISSED_KEY = "tripweave-push-prompt-dismissed";
