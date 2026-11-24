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
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { guarded } from "../_shared/guard.ts";
import { pushToUsers } from "../_shared/fcm.ts";
import { isGone, sendWebPush } from "../_shared/webPush.ts";
import { pushFor, type NotificationRow } from "../_shared/notificationPush.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FRESH_MINUTES = 10;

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

  // The browser (web push).
  let web = 0;
  const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");
  const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY");
  if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", n.user_id);
    const payload = JSON.stringify({ title: push.title, body: push.body, tag: push.tag, data: { url: push.url, type: push.type, id: n.id } });
    const vapid = { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY, subject: "mailto:hello@ridgeloom.in" };
    const list = (subs ?? []) as { id: string; endpoint: string; p256dh: string; auth: string }[];
    const statuses = await Promise.all(list.map((s) => sendWebPush(s, payload, vapid)));
    web = statuses.filter((s) => s >= 200 && s < 300).length;
    const gone = list.filter((_, i) => isGone(statuses[i])).map((s) => s.id);
    if (gone.length) await supabase.from("push_subscriptions").delete().in("id", gone);
  }

  // The Android app (FCM).
  const app = await pushToUsers(supabase, [n.user_id], {
    title: push.title,
    body: push.body,
    channel: "updates",
    tag: push.tag,
    url: push.url,
    // The tap marks this one read (src/hooks/useNotifications.ts, `nid`).
    data: { type: push.type, id: n.id },
  });

  return json({ sent: web + app, web, app });
}));
