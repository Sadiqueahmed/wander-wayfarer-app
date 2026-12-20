/**
 * App push through Firebase Cloud Messaging (P11.3). Android app only; the
 * website keeps its own web push (hooks/usePushSubscription.ts).
 *
 *  - `startPush` (once, at app start): makes the notification channels, listens
 *    for the token, taps and pushes that arrive while the app is open.
 *  - `syncPush` (signed in): registers silently if notifications are already
 *    allowed, and saves this phone's token with a rough location (~1 km, for
 *    "SOS nearby").
 *  - `askForPush`: asks for the notification permission, in context (Ride Mode).
 *  - `forgetPush` (before signing out): this phone stops getting that account's pushes.
 *
 * Every call is a no-op on the website, and in a build without Firebase
 * (no google-services.json): the plugin's register() would crash the app there.
 */
import { registerPlugin } from "@capacitor/core";
import { PushNotifications, type PushNotificationSchema } from "@capacitor/push-notifications";
import { supabase } from "@/integrations/supabase/client";
import { getPosition, locationAllowed } from "./geo";
import { isNative } from "./platform";
import { withNotificationId } from "@/lib/notifications";

/** `rich`: this build has RidgeloomMessagingService and builds its own notifications (N3). */
const PushSetup = registerPlugin<{ isConfigured(): Promise<{ configured: boolean; rich?: boolean }> }>("PushSetup");

export interface AppPushData {
  /** Where tapping it goes, e.g. "/road/ride". */
  url?: string;
  /** "sos" or "ride_alert". */
  type?: string;
  /** The bell notification this push came from (send-notification-push). */
  id?: string;
  /** N3b: a chat message (send-message-push) and its conversation. */
  kind?: string;
  conv?: string;
}

export interface ForegroundPush {
  title: string;
  body: string;
  data: AppPushData;
}

let ready: Promise<boolean> | null = null;
let rich = false;
let token: string | null = null;
let signedIn = false;
let saving: Promise<void> | null = null;

/** Firebase is set up in this build and we're in the app. */
function available(): Promise<boolean> {
  if (!isNative()) return Promise.resolve(false);
  ready ??= PushSetup.isConfigured()
    .then((r) => {
      rich = r.rich === true;
      return r.configured;
    })
    .catch(() => false);
  return ready;
}

async function saveToken(): Promise<void> {
  if (!token || !signedIn) return;
  let lat: number | undefined;
  let lng: number | undefined;
  // A rough location for "SOS nearby", only if it's already allowed: never a prompt here.
  if (await locationAllowed()) {
    try {
      const fix = await getPosition({ enableHighAccuracy: false, maximumAge: 15 * 60_000, timeout: 10_000 });
      lat = fix.lat;
      lng = fix.lng;
    } catch {
      /* the last known location stays */
    }
  }
  const args = { p_token: token, p_platform: "android", p_lat: lat, p_lng: lng };
  let { error } = await supabase.rpc("register_push_device", { ...args, p_rich: rich });
  // Before the N3 migration the function has no p_rich: save the phone anyway (plain pushes).
  if (error?.code === "PGRST202") ({ error } = await supabase.rpc("register_push_device", args));
  if (error) console.warn("[push] could not save this phone:", error.message);
}

/** Once, at app start. `onTap` gets the url of a tapped notification. */
export async function startPush(handlers: { onTap: (url: string) => void; onForeground: (p: ForegroundPush) => void }): Promise<void> {
  if (!(await available())) return;
  await PushNotifications.createChannel({
    id: "sos",
    name: "SOS",
    description: "Someone in your group, or a rider nearby, needs help",
    importance: 5,
    visibility: 1,
    vibration: true,
  }).catch(() => undefined);
  await PushNotifications.createChannel({
    id: "ride_alerts",
    name: "Ride together",
    description: "Gaps, stops, no signal and regroup points in your group ride",
    importance: 4,
    visibility: 1,
    vibration: true,
  }).catch(() => undefined);
  await PushNotifications.createChannel({
    id: "updates",
    name: "Replies and updates",
    description: "Comments, mentions, ride joins, club events and convoys (R1.12)",
    importance: 3,
    visibility: 0,
    vibration: true,
  }).catch(() => undefined);

  // N1: one channel per settings group, so riders can also tune each kind in Android's settings.
  for (const c of [
    // N3b: chat messages, with Reply in the notification. Heads-up, like any messenger.
    { id: "messages", name: "Messages", description: "New messages in your chats and groups", importance: 4 as const },
    { id: "rides", name: "Rides and convoys", description: "Ride joins, club events, convoys going live", importance: 4 as const },
    { id: "community", name: "Community", description: "Replies, mentions, friend requests, clubs", importance: 3 as const },
    { id: "listings", name: "Your listings", description: "Enquiries and reviews for stays you host", importance: 3 as const },
    { id: "ride_ideas", name: "Ride ideas", description: "Festivals, open roads and rides worth planning", importance: 2 as const },
    { id: "quiet", name: "During quiet hours", description: "Arrives without sound while your quiet hours are on", importance: 2 as const },
  ]) {
    await PushNotifications.createChannel({ ...c, visibility: 0, vibration: c.importance > 2 }).catch(() => undefined);
  }

  await PushNotifications.addListener("registration", ({ value }) => {
    token = value;
    saving = saveToken();
  });
  await PushNotifications.addListener("registrationError", (err) => console.warn("[push] registration failed:", err.error));
  await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
    const data = notification.data as AppPushData | undefined;
    const url = data?.url;
    if (url?.startsWith("/")) handlers.onTap(data?.id ? withNotificationId(url, data.id) : url);
  });
  // With the app open Android doesn't show the notification; the app does.
  await PushNotifications.addListener("pushNotificationReceived", (n: PushNotificationSchema) => {
    // A rich push (N3) is data-only: its title and body are in the data.
    const data = (n.data ?? {}) as AppPushData & { title?: string; body?: string };
    handlers.onForeground({ title: n.title ?? data.title ?? "", body: n.body ?? data.body ?? "", data });
  });
}

/** Signed in or out. Registers silently when notifications are already allowed. */
export async function syncPush(isSignedIn: boolean): Promise<void> {
  signedIn = isSignedIn;
  if (!isSignedIn || !(await available())) return;
  const perm = await PushNotifications.checkPermissions();
  if (perm.receive !== "granted") return;
  if (token) saving = saveToken();
  else await PushNotifications.register();
}

/** The phone's notification permission, in the browser's words; null outside the app. */
export async function appPushPermission(): Promise<NotificationPermission | null> {
  if (!(await available())) return null;
  const perm = await PushNotifications.checkPermissions();
  return perm.receive === "granted" ? "granted" : perm.receive === "denied" ? "denied" : "default";
}

/** Asks for the notification permission (Android 13+) and registers. True when allowed. */
export async function askForPush(): Promise<boolean> {
  if (!(await available())) return false;
  let perm = await PushNotifications.checkPermissions();
  if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") perm = await PushNotifications.requestPermissions();
  if (perm.receive !== "granted") return false;
  if (token) saving = saveToken();
  else await PushNotifications.register();
  return true;
}

/** Before signing out: this phone stops getting that account's pushes. */
export async function forgetPush(): Promise<void> {
  if (!token) return;
  await saving?.catch(() => undefined);
  const { error } = await supabase.rpc("unregister_push_device", { p_token: token });
  if (error) console.warn("[push] could not forget this phone:", error.message);
  signedIn = false;
}
