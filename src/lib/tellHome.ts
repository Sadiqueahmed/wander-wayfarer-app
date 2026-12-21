/**
 * "Tell home" (P7.6b): family watch links, check-ins and texting home.
 * Pure helpers, tested, so the watch page says the right thing about silence.
 *
 * Silence in the Northeast hills is normal (no signal for hours), so the
 * watch page explains before it alarms: it only suggests calling for help
 * after a long silence, and always says the rider may simply have no signal.
 */
import { publicOrigin } from "@/lib/native/platform";
import { LOW_BATTERY_PCT, durationText } from "@/lib/liveRide";
import { clockLabel, overdueMin } from "@/lib/safeArrival";

/** Mirrors live_watch_links.token. */
export const WATCH_TOKEN_RE = /^[0-9a-f]{40}$/;

export const watchLink = (token: string, origin = publicOrigin()) =>
  `${origin}/watch/${token}`;

export const LABEL_MAX = 40;
export const CHECKIN_MAX = 120;

/** One-tap check-ins. `{stop}` is filled with the next stop when there is one. */
export const CHECKIN_PRESETS = ["All good, riding on", "Stopped for food", "Stopping for the night"] as const;

export const reachedText = (place: string) => `Reached ${place}`;

export interface WatchPosition {
  lat: number;
  lng: number;
  recorded_at: string;
  moved_at: string;
  /** The phone's battery at that update (RR5a); null when it didn't say or the server is older. */
  battery?: number | null;
  charging?: boolean | null;
}

export interface WatchCheckin {
  text: string;
  lat: number | null;
  lng: number | null;
  at: string;
}

export interface WatchData {
  name: string;
  label: string;
  riding: boolean;
  ride?: {
    title: string;
    route: Array<{ lat: number; lng: number }>;
    started_at: string;
    /** Where they said they're going, and by when (R1.57a); older servers send neither. */
    destination?: string | null;
    expected_at?: string | null;
  };
  position?: WatchPosition | null;
  checkins?: WatchCheckin[];
  /** "I've arrived safe" in the last 12 hours (R1.57c). */
  arrived?: { at: string; place: string | null; title: string } | null;
}

/** Parses get_live_watch's JSON defensively (it's shown to people without an account). */
export function parseWatch(json: unknown): WatchData | null {
  const w = json as Partial<WatchData> | null;
  if (!w || typeof w !== "object" || typeof w.name !== "string") return null;
  const route = Array.isArray(w.ride?.route)
    ? w.ride!.route.filter((p) => typeof p?.lat === "number" && typeof p?.lng === "number")
    : [];
  const pos = w.position;
  return {
    name: w.name,
    label: typeof w.label === "string" ? w.label : "",
    riding: w.riding === true,
    ride: w.ride
      ? {
          title: String(w.ride.title ?? "A ride"),
          route,
          started_at: String(w.ride.started_at ?? ""),
          destination: typeof w.ride.destination === "string" && w.ride.destination ? w.ride.destination : null,
          expected_at: typeof w.ride.expected_at === "string" && !Number.isNaN(Date.parse(w.ride.expected_at)) ? w.ride.expected_at : null,
        }
      : undefined,
    position:
      pos && typeof pos.lat === "number" && typeof pos.lng === "number" && typeof pos.recorded_at === "string"
        ? {
            lat: pos.lat,
            lng: pos.lng,
            recorded_at: pos.recorded_at,
            moved_at: String(pos.moved_at ?? pos.recorded_at),
            battery: typeof pos.battery === "number" && pos.battery >= 0 && pos.battery <= 100 ? Math.round(pos.battery) : null,
            charging: pos.charging === true,
          }
        : null,
    checkins: Array.isArray(w.checkins)
      ? w.checkins.filter((c) => typeof c?.text === "string" && typeof c?.at === "string")
      : [],
    arrived:
      w.arrived && typeof w.arrived.at === "string" && !Number.isNaN(Date.parse(w.arrived.at))
        ? {
            at: w.arrived.at,
            place: typeof w.arrived.place === "string" && w.arrived.place ? w.arrived.place : null,
            title: String(w.arrived.title ?? "A ride"),
          }
        : null,
  };
}

export type WatchLevel = "arrived" | "not_riding" | "waiting" | "fresh" | "quiet" | "long_quiet" | "worry";

/** No update for this long: just "quiet" (hills, tunnels, phone in a pocket). */
export const QUIET_MIN = 15;
/** This long: explain that no signal for hours is normal on these roads. */
export const LONG_QUIET_MIN = 3 * 60;
/** This long: suggest what to do. */
export const WORRY_MIN = 8 * 60;

export interface WatchStatus {
  level: WatchLevel;
  headline: string;
  detail: string | null;
}

/** What the watch page says, from the rider's last update. */
export function watchStatus(w: WatchData, now = Date.now()): WatchStatus {
  if (w.arrived) {
    const at = new Date(w.arrived.at);
    const time = at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
    const ageMin = Math.max(0, (now - at.getTime()) / 60_000);
    return {
      level: "arrived",
      headline: `${w.name} arrived safe${w.arrived.place ? ` at ${w.arrived.place}` : ""}`,
      detail: `At ${time}${ageMin >= 1 ? ` (${durationText(ageMin)} ago)` : ""}, at the end of "${w.arrived.title}". They've stopped sharing their location.`,
    };
  }
  if (!w.riding) {
    return {
      level: "not_riding",
      headline: `${w.name} isn't on a live ride right now`,
      detail: "This page will show where they are while they're riding with Ride Mode open.",
    };
  }
  // The last word from them: a position or a check-in, whichever is newer.
  const times = [w.position?.recorded_at, w.checkins?.[0]?.at].filter(Boolean).map((t) => Date.parse(t!));
  if (times.length === 0) {
    return {
      level: "waiting",
      headline: `${w.name} has started a ride`,
      detail: "Their location shows here once their phone sends it.",
    };
  }
  const ageMin = Math.max(0, (now - Math.max(...times)) / 60_000);
  const ago = ageMin < 1 ? "just now" : `${durationText(ageMin)} ago`;
  if (ageMin < QUIET_MIN) return { level: "fresh", headline: `${w.name} was here ${ago}`, detail: null };
  if (ageMin < LONG_QUIET_MIN) {
    return {
      level: "quiet",
      headline: `Last update from ${w.name} ${ago}`,
      detail: "Many roads here have no signal. Updates come back when they do.",
    };
  }
  if (ageMin < WORRY_MIN) {
    return {
      level: "long_quiet",
      headline: `No update from ${w.name} for ${durationText(ageMin)}`,
      detail:
        "That's common in the hills: long stretches have no signal, and Ride Mode stops when their phone locks. Try calling them; a missed call often gets through before data does.",
    };
  }
  return {
    level: "worry",
    headline: `No update from ${w.name} for ${durationText(ageMin)}`,
    detail:
      "They may simply have no signal or have put their phone away for the night. If you can't reach them and you're worried, call 112 and give the last place shown here.",
  };
}

/**
 * The rider's phone battery for family (RR5a). After a quiet spell a nearly
 * flat phone is the likeliest reason, so that's said plainly; otherwise it's
 * one calm fact. Null when not riding or the phone didn't say.
 */
export function watchBatteryLine(w: WatchData, now = Date.now()): { text: string; low: boolean } | null {
  const p = w.riding ? w.position : null;
  if (!p || typeof p.battery !== "number") return null;
  const low = p.battery < LOW_BATTERY_PCT && !p.charging;
  const ageMin = Math.max(0, (now - Date.parse(p.recorded_at)) / 60_000);
  if (ageMin >= QUIET_MIN) {
    return low
      ? { low, text: `Their phone was at ${p.battery}% at the last update, so it may simply have run out of battery.` }
      : { low, text: `Their phone was at ${p.battery}% at the last update.` };
  }
  return { low, text: `Phone battery ${p.battery}%${p.charging ? ", charging" : ""}.` };
}

/**
 * "Expected in Shillong by 6:00 pm", from the ride's "arrive by" (R1.57c).
 * Late is said calmly: it's common on these roads, and never an alarm alone.
 */
export function expectedLine(w: WatchData, now = Date.now()): { text: string; late: boolean } | null {
  const at = w.riding ? w.ride?.expected_at : null;
  if (!at) return null;
  const where = w.ride?.destination ? ` in ${w.ride.destination}` : "";
  const clock = clockLabel(at, new Date(now));
  if (overdueMin(at, now) !== null) {
    return {
      late: true,
      text: `${w.name} planned to be${where} by ${clock}. Running late is common here: weather, roadworks, long stops. This page says "arrived safe" when they tap it.`,
    };
  }
  return { late: false, text: `Expected${where} by ${clock}.` };
}

/** A text home with a map link. Works with no data, only SMS signal. */
export function homeSmsBody(lat: number, lng: number, now = new Date()): string {
  const time = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
  return `I'm here at ${time}: https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)} (sent from Ridgeloom)`;
}

export const homeSmsHref = (lat: number, lng: number, now = new Date()) => `sms:?&body=${encodeURIComponent(homeSmsBody(lat, lng, now))}`;
