/**
 * The FCM v1 message for one phone (P11.3, N3). Pure, so unit tests cover it
 * (src/lib/__tests__/fcmMessage.test.ts).
 *
 * Two shapes:
 *  - plain: a `notification` message. Android's FCM code shows it by itself, so
 *    it works in every build of the app. SOS and ride alerts always go this way.
 *  - rich (N3): a data-only message with `rl: "1"`, for phones whose app has
 *    RidgeloomMessagingService (push_devices.rich). The app builds the
 *    notification itself: the sender's photo, a big picture, a summary of the
 *    group. Older builds would show nothing for a data-only message, so they
 *    never get one.
 */

export type PushChannelId = "sos" | "ride_alerts" | "updates" | "rides" | "community" | "listings" | "ride_ideas" | "messages" | "quiet";

export interface AppPush {
  title: string;
  body: string;
  /**
   * Android notification channel (made by the app, src/lib/native/push.ts): "sos", "ride_alerts",
   * "updates" (safety and older builds), or a settings group (N1): "rides", "community",
   * "listings", "ride_ideas", and "quiet" (silent, for quiet hours).
   */
  channel: PushChannelId;
  /** How many of the same thing this one stands for (shown as a count on the notification). */
  count?: number;
  /** Same tag replaces the older notification on the phone instead of stacking. */
  tag?: string;
  /** Opened when the notification is tapped, e.g. "/road/ride". */
  url: string;
  /** Extra data for the app (strings only). */
  data?: Record<string, string>;
  /** N3: extras for phones that build their own notification. Ignored for SOS and ride alerts. */
  rich?: {
    /** The person it's from: shown round, as the large icon. https only. */
    avatar?: string | null;
    /** A photo (the post's, the place's): shown big when the notification is opened out. https only. */
    image?: string | null;
  };
}

export const BRAND_COLOR = "#F59E0B";

/** Safety pushes stay on the plain path: Android shows them even if the app's own code fails. */
export const PLAIN_ONLY: ReadonlySet<PushChannelId> = new Set(["sos", "ride_alerts"]);

/** An image link the phone may fetch: https, no spaces, not huge. */
export function safeImageUrl(url: string | null | undefined): string | null {
  if (typeof url !== "string" || url.length > 1000 || /\s/.test(url)) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function ttl(channel: PushChannelId): string {
  // An alert about the road an hour later is noise; SOS gets longer.
  // A ride alert is stale in an hour; a reply or a club event still matters tomorrow.
  return channel === "sos" ? "21600s" : channel === "ride_alerts" ? "3600s" : "86400s";
}

/** FCM v1 `message` (only the fields we use). */
export interface FcmMessage {
  token: string;
  notification?: { title: string; body: string };
  data: Record<string, string>;
  android: {
    priority: "HIGH";
    ttl: string;
    notification?: Record<string, string | number | boolean>;
  };
}

/** The `message` object for messages:send. `rich` = this phone's app builds its own notifications. */
export function fcmMessage(token: string, push: AppPush, rich: boolean): FcmMessage {
  const count = push.count && push.count > 1 ? push.count : undefined;

  if (rich && !PLAIN_ONLY.has(push.channel)) {
    const avatar = safeImageUrl(push.rich?.avatar);
    const image = safeImageUrl(push.rich?.image);
    const data: Record<string, string> = {
      ...(push.data ?? {}),
      rl: "1",
      title: push.title,
      body: push.body,
      channel: push.channel,
      url: push.url,
      color: BRAND_COLOR,
      ...(push.tag ? { tag: push.tag } : {}),
      ...(count ? { count: String(count) } : {}),
      ...(avatar ? { avatar } : {}),
      ...(image ? { image } : {}),
    };
    // HIGH so the phone wakes the app to build it, even with the app closed.
    return { token, data, android: { priority: "HIGH", ttl: ttl(push.channel) } };
  }

  return {
    token,
    notification: { title: push.title, body: push.body },
    data: { url: push.url, ...(push.data ?? {}) },
    android: {
      priority: "HIGH",
      ttl: ttl(push.channel),
      notification: {
        // Phones on plain pushes run older builds without the Messages channel (N3b).
        channel_id: push.channel === "messages" ? "updates" : push.channel,
        ...(push.tag ? { tag: push.tag } : {}),
        // The brand amber behind the small icon, and the count of grouped repeats (N1).
        color: BRAND_COLOR,
        ...(count ? { notification_count: count } : {}),
        default_sound: push.channel !== "quiet",
        ...(push.channel === "sos" ? { notification_priority: "PRIORITY_MAX", visibility: "PUBLIC" } : {}),
      },
    },
  };
}
