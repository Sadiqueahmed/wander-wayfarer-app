// Page views and a few product events, with Umami (P10.2). Off unless
// VITE_UMAMI_WEBSITE_ID is set.
//
// Privacy: Umami sets no cookies and stores no IP address. Do Not Track is
// respected. Paths go through scrubPath (no share or watch tokens, no ids, no
// query strings); page titles and referrer paths are not sent. Event data is
// limited to plain labels (never names, places typed in, or coordinates).
// See /privacy#sharing.

import { isNative } from "@/lib/native/platform";
import { scrubPath } from "./scrub";

const WEBSITE_ID = import.meta.env.VITE_UMAMI_WEBSITE_ID as string | undefined;
const SCRIPT_URL = (import.meta.env.VITE_UMAMI_SRC as string | undefined) || "https://cloud.umami.is/script.js";

interface UmamiPayload {
  hostname?: string;
  url?: string;
  title?: string;
  referrer?: string;
  [key: string]: unknown;
}
interface Umami {
  track: {
    (fn: (props: UmamiPayload) => UmamiPayload): void;
    (event: string, data?: Record<string, string | number | boolean>): void;
  };
}
declare global {
  interface Window {
    umami?: Umami;
  }
}

/**
 * The events we count. Keep the list short: each one should answer "is this used?".
 *
 * RR3 funnel, in order (set up as a Funnel report in Umami):
 *   signup → trip_saved (a new trip planned) → offline_saved → ride_started →
 *   rider_invited → ride_arrived.
 */
export type AnalyticsEvent =
  | "trip_saved"
  | "trip_shared"
  | "stay_contact" // Call or WhatsApp on a stay
  | "post_published"
  | "ride_started" // a group ride was created or joined
  | "ride_arrived" // "I've arrived safe" (R1.57c)
  | "ride_rerouted" // the leader shared a new route with the group (R2.0)
  | "ride_stop_added" // the leader added a pump or dhaba to the route (R2.4)
  | "ride_stop_suggested" // a rider asked the leader to add one (R2.4)
  | "signup" // data: method (email | google)
  | "offline_saved" // a trip was saved for offline (RR3 funnel)
  | "rider_invited" // a ride or convoy invite was shared; data: via (ride | convoy)
  | "suggestion_opened" // a "For you" card was opened; data: the kind of reason only
  | "suggestion_dismissed"; // "Not interested" on a "For you" card

type EventData = Record<string, string | number | boolean>;

let started = false;
const queue: (() => void)[] = [];

export const analyticsEnabled = (): boolean => !!WEBSITE_ID && import.meta.env.PROD;

/** Where a visit comes from: another site's address only, never its path. */
function referrerOrigin(ref: string | undefined): string {
  if (!ref) return "";
  try {
    const u = new URL(ref);
    return u.origin === window.location.origin ? "" : u.origin;
  } catch {
    return "";
  }
}

export function initAnalytics(): void {
  if (started || !analyticsEnabled()) return;
  started = true;
  const s = document.createElement("script");
  s.src = SCRIPT_URL;
  s.defer = true;
  s.dataset.websiteId = WEBSITE_ID;
  s.dataset.autoTrack = "false";
  s.dataset.doNotTrack = "true";
  s.onload = () => {
    for (const run of queue.splice(0)) run();
  };
  document.head.appendChild(s);
}

function run(fn: () => void) {
  if (!analyticsEnabled()) return;
  if (window.umami) {
    try {
      fn();
    } catch {
      /* never break the app over analytics */
    }
  } else if (queue.length < 20) queue.push(fn);
}

const withPage = (props: UmamiPayload): UmamiPayload => ({
  ...props,
  // The app's pages live on https://localhost; count them apart from the website.
  hostname: isNative() ? "android-app" : props.hostname,
  url: scrubPath(window.location.pathname),
  title: "",
  referrer: referrerOrigin(props.referrer),
});

/** Counts a page view for the current path. Called on every route change. */
export function trackPageview(): void {
  run(() => window.umami!.track(withPage));
}

/** Counts a product event. */
export function track(event: AnalyticsEvent, data?: EventData): void {
  run(() => window.umami!.track((props) => ({ ...withPage(props), name: event, data })));
}
