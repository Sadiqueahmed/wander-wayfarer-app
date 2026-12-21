/**
 * N1: a rider's notification settings, applied to one push. Pure, so unit
 * tests cover it (src/lib/__tests__/notificationPrefs.test.ts).
 *
 *  - Each bell type belongs to a group the rider can switch off, except safety
 *    (moderation results, and anything we don't know yet), which always comes.
 *  - Quiet hours (India time): the push still arrives, but silently.
 *  - Repeats of the same thing within 30 minutes replace each other on the
 *    phone, with a count ("+3 more"), instead of buzzing once each.
 */

export type PrefGroup = "safety" | "rides" | "community" | "listings" | "ride_ideas" | "messages";

export interface NotificationPrefs {
  rides: boolean;
  community: boolean;
  listings: boolean;
  ride_ideas: boolean;
  /** N3b: new messages in your chats. Missing before migration 20270112120000 = on. */
  messages: boolean;
  /** Minutes after midnight, India time; both or neither. */
  quiet_start: number | null;
  quiet_end: number | null;
}

/** No row yet: everything on, no quiet hours. */
export const DEFAULT_PREFS: NotificationPrefs = {
  rides: true,
  community: true,
  listings: true,
  ride_ideas: true,
  messages: true,
  quiet_start: null,
  quiet_end: null,
};

const GROUPS: Record<string, PrefGroup> = {
  "trip-join-request": "rides",
  "club-event": "rides",
  "event-changed": "rides",
  "event-cancelled": "rides",
  "convoy-live": "rides",
  // F2: the festival reminder a rider asked for.
  "festival-reminder": "rides",
  comment: "community",
  "cost-sharing-reply": "community",
  mention: "community",
  "new-post": "community",
  "friend-request": "community",
  "friend-accepted": "community",
  "club-request": "community",
  "club-approved": "community",
  "review-reply": "community",
  host: "listings",
  enquiry: "listings",
  review: "listings",
  "ride-idea": "ride_ideas",
  "report-actioned": "safety",
  // N3b: a chat message (send-message-push), not a bell row.
  message: "messages",
};

/** The switch a notification type answers to. Unknown types are treated as safety: never silenced by a switch. */
export function prefGroup(type: string): PrefGroup {
  return GROUPS[type] ?? (/convoy|ride|event|trip/.test(type) ? "rides" : "safety");
}

/** The Android channel for a group (made by the app in src/lib/native/push.ts). */
export type PushChannel = "updates" | "rides" | "community" | "listings" | "ride_ideas" | "messages" | "quiet";

const CHANNELS: Record<PrefGroup, PushChannel> = {
  safety: "updates",
  rides: "rides",
  community: "community",
  listings: "listings",
  ride_ideas: "ride_ideas",
  messages: "messages",
};

/** Minutes after midnight in India (UTC+5:30, no daylight saving). */
export function indiaMinutes(now: Date): number {
  return (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;
}

/** Inside quiet hours? Handles a window across midnight (22:00–07:00). */
export function inQuietHours(prefs: Pick<NotificationPrefs, "quiet_start" | "quiet_end">, now: Date): boolean {
  const { quiet_start: a, quiet_end: b } = prefs;
  if (a == null || b == null || a === b) return false;
  const m = indiaMinutes(now);
  return a < b ? m >= a && m < b : m >= a || m < b;
}

export interface PushDecision {
  send: boolean;
  /** Arrives without sound or vibration. */
  quiet: boolean;
  channel: PushChannel;
}

/** Should this type be pushed to this rider now, and how? `prefs` null = no row (all on). */
export function decidePush(type: string, prefs: NotificationPrefs | null, now: Date): PushDecision {
  const p = { ...DEFAULT_PREFS, ...(prefs ?? {}) };
  // A row from before the messages column: null/undefined = on.
  if (p.messages == null) p.messages = true;
  const group = prefGroup(type);
  if (group !== "safety" && !p[group]) return { send: false, quiet: false, channel: CHANNELS[group] };
  const quiet = group !== "safety" && inQuietHours(p, now);
  return { send: true, quiet, channel: quiet ? "quiet" : CHANNELS[group] };
}

/** Repeats within this window share one notification on the phone. */
export const GROUP_WINDOW_MINUTES = 30;

/** What makes two notifications "the same thing": the type and what it's about. */
export function groupKey(n: { type: string; post_id: string | null; link: string | null }): string | null {
  const about = n.post_id ?? n.link;
  return about ? `${n.type}:${about}` : null;
}

/** The push's body when `count` of the same thing came within the window. */
export function groupedBody(body: string, count: number): string {
  if (count <= 1) return body;
  const more = `+${count - 1} more`;
  return body ? `${body} · ${more}` : more;
}
