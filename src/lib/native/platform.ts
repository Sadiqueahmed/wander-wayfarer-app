import { Capacitor } from "@capacitor/core";

/** True inside the Android (or iOS) app, false on the website. */
export const isNative = (): boolean => Capacitor.isNativePlatform();

/** The public website, for links that leave the phone (share, Tell home, invites, email). */
export const PUBLIC_SITE_URL = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined) || "https://ridgeloom.netlify.app";

/**
 * The origin to put in links other people open. On the website that's the page
 * itself; in the app the page is `https://localhost`, so it's the public site.
 */
export const publicOrigin = (): string =>
  typeof window === "undefined" || isNative() ? PUBLIC_SITE_URL : window.location.origin;
