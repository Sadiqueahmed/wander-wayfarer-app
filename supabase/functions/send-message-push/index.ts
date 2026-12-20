/**
 * N3b: push for every chat message (1-to-1 now; groups and convoy chats once
 * their migrations are live), to everyone in the chat but the sender.
 *
 * Called by the database: an AFTER INSERT trigger on public.direct_messages
 * posts { id } here through pg_net (migration 20270112120000_message_push.sql).
 *
 * Same trust model as send-notification-push: the caller only gives an id. The
 * row is read with the service role, sent at most once (pushed_at is claimed
 * atomically) and only while fresh (10 minutes), and only to the people in
 * that chat.
 *
 * Each rider's settings apply: the Messages switch, and quiet hours (silent).
 * Rich phones get a conversation notification with Reply and Mark as read
 * (a signed token, see _shared/pushAction.ts and push-action).
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { guarded } from "../_shared/guard.ts";
import { pushToUsers } from "../_shared/fcm.ts";
import { isGone, sendWebPush } from "../_shared/webPush.ts";
import { decidePush, type NotificationPrefs } from "../_shared/notificationPrefs.ts";
import { messagePush, messageWebPush, type ChatMessageRow } from "../_shared/messagePush.ts";
import { signPushAction } from "../_shared/pushAction.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FRESH_MINUTES = 10;
const MAX_RECIPIENTS = 60;

// deno-lint-ignore no-explicit-any
type Supabase = any;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Who is in the chat, and its group title. Works before and after the group chats migration. */
async function chatPeople(supabase: Supabase, conversationId: string): Promise<{ people: string[]; title: string | null } | null> {
  const { data: conv } = await supabase.from("conversations").select("*").eq("id", conversationId).maybeSingle();
  if (!conv) return null;
  const people = new Set<string>();
  if (conv.participant_1) people.add(conv.participant_1);
  if (conv.participant_2) people.add(conv.participant_2);
  // Groups and convoy chats (R3): the members table. Missing table = 1-to-1 only.
  const { data: members, error } = await supabase.from("conversation_members").select("user_id").eq("conversation_id", conversationId);
  if (!error) for (const m of (members ?? []) as { user_id: string }[]) people.add(m.user_id);
  const title = conv.kind && conv.kind !== "direct" && typeof conv.title === "string" ? conv.title : null;
  return { people: [...people], title };
}

/** Recipients who blocked the sender, or whom the sender blocked: they get nothing. */
async function blockedWith(supabase: Supabase, senderId: string, others: string[]): Promise<Set<string>> {
  if (others.length === 0) return new Set();
  const { data, error } = await supabase
    .from("user_blocks")
    .select("blocker_id, blocked_id")
    .or(`and(blocker_id.eq.${senderId},blocked_id.in.(${others.join(",")})),and(blocked_id.eq.${senderId},blocker_id.in.(${others.join(",")}))`);
  if (error) {
    console.warn("[send-message-push] block check failed:", error.message);
    return new Set();
  }
  const out = new Set<string>();
  for (const b of (data ?? []) as { blocker_id: string; blocked_id: string }[]) {
    out.add(b.blocker_id === senderId ? b.blocked_id : b.blocker_id);
  }
  return out;
}

Deno.serve(guarded({ fn: "send-message-push", auth: "public", maxBodyBytes: 1_000 }, async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const { id } = await req.json().catch(() => ({}));
  if (typeof id !== "string" || !UUID.test(id)) return json({ error: "id is required" }, 400);

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);

  // Claim it: only one call ever sends a given message, and only while fresh.
  const freshSince = new Date(Date.now() - FRESH_MINUTES * 60_000).toISOString();
  const { data: claimed, error } = await supabase
    .from("direct_messages")
    .update({ pushed_at: new Date().toISOString() })
    .eq("id", id)
    .is("pushed_at", null)
    .gt("created_at", freshSince)
    .select("id, conversation_id, sender_id, content, created_at")
    .maybeSingle();
  if (error) {
    console.error("[send-message-push] claim failed:", error.message);
    return json({ error: "Could not send" }, 500);
  }
  if (!claimed) return json({ sent: 0, skipped: "already sent, too old, or not found" });
  const m = claimed as ChatMessageRow;

  const chat = await chatPeople(supabase, m.conversation_id);
  if (!chat) return json({ sent: 0, skipped: "no chat" });
  let recipients = chat.people.filter((u) => u !== m.sender_id).slice(0, MAX_RECIPIENTS);
  const blocked = await blockedWith(supabase, m.sender_id, recipients);
  recipients = recipients.filter((u) => !blocked.has(u));
  if (recipients.length === 0) return json({ sent: 0, skipped: "nobody to tell" });

  const [{ data: sender }, { data: prefRows, error: prefErr }] = await Promise.all([
    supabase.from("profiles").select("full_name, avatar_url").eq("user_id", m.sender_id).maybeSingle(),
    // `*`: before the N3b migration there is no `messages` column (missing = on).
    supabase.from("notification_prefs").select("*").in("user_id", recipients),
  ]);
  if (prefErr) console.warn("[send-message-push] prefs unreadable, treating all as on:", prefErr.message);
  const prefsBy = new Map<string, NotificationPrefs>();
  for (const p of (prefRows ?? []) as (NotificationPrefs & { user_id: string })[]) prefsBy.set(p.user_id, p);

  const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");
  const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY");
  const now = new Date();

  const results = await Promise.all(recipients.map(async (userId) => {
    const decision = decidePush("message", prefsBy.get(userId) ?? null, now);
    if (!decision.send) return { web: 0, app: 0 };

    const push = messagePush({
      message: m,
      senderName: (sender?.full_name as string | null) ?? null,
      senderAvatar: (sender?.avatar_url as string | null) ?? null,
      groupTitle: chat.title,
      channel: decision.channel,
      replyToken: await signPushAction(serviceKey, userId, m.conversation_id),
    });

    let web = 0;
    if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
      const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
      const list = (subs ?? []) as { id: string; endpoint: string; p256dh: string; auth: string }[];
      const payload = JSON.stringify(messageWebPush(push, decision.quiet));
      const vapid = { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY, subject: "mailto:hello@ridgeloom.in" };
      const statuses = await Promise.all(list.map((s) => sendWebPush(s, payload, vapid)));
      web = statuses.filter((s) => s >= 200 && s < 300).length;
      const gone = list.filter((_, i) => isGone(statuses[i])).map((s) => s.id);
      if (gone.length) await supabase.from("push_subscriptions").delete().in("id", gone);
    }

    const app = await pushToUsers(supabase, [userId], push);
    return { web, app };
  }));

  const web = results.reduce((a, r) => a + r.web, 0);
  const app = results.reduce((a, r) => a + r.app, 0);
  return json({ sent: web + app, web, app });
}));
