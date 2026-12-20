/**
 * Push for every bell notification (web and the Android app), so riders hear
 * about replies, joins, club events and convoys while Ridgeloom is closed.
 *
 * Called by the database: an AFTER INSERT trigger on public.notifications
 * posts { id } here through pg_net (migration 20261217120000_notification_push.sql).
 *
 * No secret is needed, because the caller can't choose anything: the row is
 * read with the service role, and it is pushed at most once (pushed_at is
 * claimed atomically) and only while fresh (10 minutes). Calling it with an
 * id only ever sends that notification to its own recipient, once.
 *
 * N1: the rider's settings (notification_prefs) decide whether it goes and how:
 * a switched-off group isn't pushed (the bell still has it), quiet hours make it
 * silent, and repeats of the same thing within 30 minutes replace each other
 * with a count. A missing table or row means "all on".
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { guarded } from "../_shared/guard.ts";
import { pushToUsers } from "../_shared/fcm.ts";
import { isGone, sendWebPush } from "../_shared/webPush.ts";
import { pushButtonFor, pushFor, type NotificationRow } from "../_shared/notificationPush.ts";
import { signPushAction } from "../_shared/pushAction.ts";
import {
  decidePush,
  groupedBody,
  groupKey,
  GROUP_WINDOW_MINUTES,
  type NotificationPrefs,
} from "../_shared/notificationPrefs.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FRESH_MINUTES = 10;

// deno-lint-ignore no-explicit-any
type Supabase = any;

/** The profile photo of whoever caused it (a commenter, a friend), if any. */
async function actorAvatar(supabase: Supabase, actorId: string | null): Promise<string | null> {
  if (!actorId) return null;
  const { data } = await supabase.from("profiles").select("avatar_url").eq("user_id", actorId).maybeSingle();
  return (data?.avatar_url as string | null) ?? null;
}

/** The first photo of the post it's about, if any. */
async function postPhoto(supabase: Supabase, postId: string | null): Promise<string | null> {
  if (!postId) return null;
  const { data } = await supabase
    .from("post_images")
    .select("image_url")
    .eq("post_id", postId)
    .order("display_order", { ascending: true })
    .limit(1)
    .maybeSingle();
  return (data?.image_url as string | null) ?? null;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(guarded({ fn: "send-notification-push", auth: "public", maxBodyBytes: 1_000 }, async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const { id } = await req.json().catch(() => ({}));
  if (typeof id !== "string" || !UUID.test(id)) return json({ error: "id is required" }, 400);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Claim it: only one call ever sends a given notification, and only while fresh.
  const freshSince = new Date(Date.now() - FRESH_MINUTES * 60_000).toISOString();
  const { data: claimed, error } = await supabase
    .from("notifications")
    .update({ pushed_at: new Date().toISOString() })
    .eq("id", id)
    .is("pushed_at", null)
    .gt("created_at", freshSince)
    .select("id, user_id, type, title, body, link, post_id, actor_id")
    .maybeSingle();
  if (error) {
    console.error("[send-notification-push] claim failed:", error.message);
    return json({ error: "Could not send" }, 500);
  }
  if (!claimed) return json({ sent: 0, skipped: "already sent, too old, or not found" });

  const n = claimed as NotificationRow;
  const push = pushFor(n);
  if (!push) return json({ sent: 0, skipped: "bell only" });

  // The rider's settings. Any error (table not there yet) = all on.
  const { data: prefRow } = await supabase
    .from("notification_prefs")
    .select("rides, community, listings, ride_ideas, quiet_start, quiet_end")
    .eq("user_id", n.user_id)
    .maybeSingle();
  const decision = decidePush(n.type, (prefRow ?? null) as NotificationPrefs | null, new Date());
  if (!decision.send) return json({ sent: 0, skipped: "switched off" });

  // Repeats of the same thing within the window: one notification with a count.
  const key = groupKey(n);
  let count = 1;
  if (key) {
    const since = new Date(Date.now() - GROUP_WINDOW_MINUTES * 60_000).toISOString();
    let q = supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", n.user_id)
      .eq("type", n.type)
      .gte("created_at", since);
    q = n.post_id ? q.eq("post_id", n.post_id) : q.eq("link", n.link!);
    const { count: c } = await q;
    count = Math.max(1, c ?? 1);
    push.tag = `g-${key}`;
    push.body = groupedBody(push.body, count);
  }

  // The browser (web push).
  let web = 0;
  const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");
  const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY");
  if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", n.user_id);
    const payload = JSON.stringify({
      title: push.title,
      body: push.body,
      tag: push.tag,
      silent: decision.quiet,
      data: { url: push.url, type: push.type, id: n.id },
    });
    const vapid = { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY, subject: "mailto:hello@ridgeloom.in" };
    const list = (subs ?? []) as { id: string; endpoint: string; p256dh: string; auth: string }[];
    const statuses = await Promise.all(list.map((s) => sendWebPush(s, payload, vapid)));
    web = statuses.filter((s) => s >= 200 && s < 300).length;
    const gone = list.filter((_, i) => isGone(statuses[i])).map((s) => s.id);
    if (gone.length) await supabase.from("push_subscriptions").delete().in("id", gone);
  }

  // The Android app (FCM). N3: who it's from and the post's photo, for phones that build their own.
  const [avatar, image] = await Promise.all([actorAvatar(supabase, n.actor_id), postPhoto(supabase, n.post_id)]);
  // N3b-2: a one-tap button for the tray ("I'm going", "Accept"), signed for this rider only.
  const button = pushButtonFor(n);
  const buttonData: Record<string, string> = button
    ? {
        act: button.action,
        actLabel: button.label,
        actToken: await signPushAction(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, n.user_id, button.target, undefined, button.kind),
      }
    : {};
  const app = await pushToUsers(supabase, [n.user_id], {
    title: push.title,
    body: push.body,
    channel: decision.channel,
    tag: push.tag,
    count,
    url: push.url,
    // The tap marks this one read (src/hooks/useNotifications.ts, `nid`).
    data: { type: push.type, id: n.id, ...buttonData },
    rich: { avatar, image },
  });

  return json({ sent: web + app, web, app });
}));
