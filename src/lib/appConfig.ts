/**
 * RR1: the server's app config (public.app_config), read when the app opens.
 * A minimum Android build (older builds are sent to "Update Ridgeloom") and
 * kill switches the owner flips without a release. Everything here fails
 * open: no config, a bad value or no signal means every feature is on and
 * nobody is sent to the update screen.
 */

/** Features that can be paused. SOS, road help and what's ahead have no switch. */
export const FEATURES = ["community", "messages", "convoys", "stays", "cafes", "stories", "live_sharing"] as const;
export type Feature = (typeof FEATURES)[number];

export interface AppConfig {
  minAndroidBuild: number;
  updateNote: string | null;
  /** Only the paused ones; anything not listed is on. */
  paused: Feature[];
}

export const OPEN_CONFIG: AppConfig = { minAndroidBuild: 0, updateNote: null, paused: [] };

const isFeature = (k: string): k is Feature => (FEATURES as readonly string[]).includes(k);

/** Reads an app_config row (untyped) into a safe AppConfig. */
export function parseAppConfig(row: unknown): AppConfig {
  if (!row || typeof row !== "object") return OPEN_CONFIG;
  const r = row as { min_android_build?: unknown; update_note?: unknown; flags?: unknown };
  const min = typeof r.min_android_build === "number" && Number.isInteger(r.min_android_build) && r.min_android_build > 0 ? r.min_android_build : 0;
  const note = typeof r.update_note === "string" && r.update_note.trim() ? r.update_note.trim() : null;
  const flags = r.flags && typeof r.flags === "object" && !Array.isArray(r.flags) ? (r.flags as Record<string, unknown>) : {};
  // Only an explicit false pauses a feature.
  const paused = Object.entries(flags)
    .filter(([k, v]) => isFeature(k) && v === false)
    .map(([k]) => k as Feature);
  return { minAndroidBuild: min, updateNote: note, paused };
}

/** True when this build is older than the server's minimum. An unknown build is never blocked. */
export const buildTooOld = (build: number | null, min: number): boolean => build !== null && min > 0 && build < min;

/** The installed app's versionCode from Capacitor's App.getInfo().build, or null. */
export function parseBuild(build: unknown): number | null {
  const n = typeof build === "number" ? build : typeof build === "string" ? Number(build.trim()) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Paths the update screen never covers: Ride Mode, SOS and road help work on any build. */
export const OPEN_ON_OLD_BUILD = (pathname: string): boolean => pathname === "/road" || pathname.startsWith("/road/") || pathname.startsWith("/watch/");

/** Which feature a page belongs to, for the "Paused for now" screen. */
export function featureForPath(pathname: string): Feature | null {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/community" || p.startsWith("/community/") || p.startsWith("/user/") || p === "/saved") return "community";
  if (p === "/messages") return "messages";
  if (p.startsWith("/convoys/")) return "convoys";
  if (p === "/stays" || p.startsWith("/stays/") || p === "/rentals" || p === "/host" || p.startsWith("/host/")) return "stays";
  if (p === "/cafes") return "cafes";
  if (p === "/stories" || p.startsWith("/stories/")) return "stories";
  if (p.startsWith("/ride/join/")) return "live_sharing";
  return null;
}

/** What the rider reads when a feature is paused. */
export const FEATURE_LABEL: Record<Feature, string> = {
  community: "Community",
  messages: "Messages",
  convoys: "Convoys",
  stays: "Stays",
  cafes: "Cafe rides",
  stories: "Stories",
  live_sharing: "Ride sharing",
};

export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.ridgeloom.app";
