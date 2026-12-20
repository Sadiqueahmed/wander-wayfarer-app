/**
 * N3b: the buttons on a message push, pressed in the phone's tray while the
 * app isn't running (ChatActionReceiver.java).
 *
 *   POST { token, action: "reply", text }  → sends `text` into the chat as that rider
 *   POST { token, action: "read" }         → marks the chat read for that rider
 *
 * No sign-in: the token (from send-message-push, _shared/pushAction.ts) names
 * the rider and the chat and is signed by the server. Every press re-checks
 * that the rider is still in the chat and that nobody blocked anybody, so an
 * old token can't reach a chat the rider left.
 *
 * A reply is an ordinary row in direct_messages, so the other side gets it
 * live and pushed like any message.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { guarded } from "../_shared/guard.ts";
import { verifyPushAction } from "../_shared/pushAction.ts";

const MAX_TEXT = 2000;
/** Replies from the tray: at most this many per rider per window. */
const REPLY_LIMIT = 30;
const REPLY_WINDOW_MINUTES = 10;

// deno-lint-ignore no-explicit-any
type Supabase = any;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Still in the chat, and (1-to-1) nobody blocked anybody. */
async function mayAct(supabase: Supabase, userId: string, conversationId: string): Promise<boolean> {
  const { data: conv } = await supabase.from("conversations").select("*").eq("id", conversationId).maybeSingle();
  if (!conv) return false;
  const direct = conv.participant_1 === userId || conv.participant_2 === userId;
  if (direct) {
    const { data: blocked, error } = await supabase.rpc("is_blocked_between", { _a: conv.participant_1, _b: conv.participant_2 });
    if (error) {
      console.error("[push-action] block check failed:", error.message);
      return false;
    }
    return blocked !== true;
  }
  // Groups (R3): a member row.
  const { data: member, error } = await supabase
    .from("conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();
  return !error && !!member;
}

async function markRead(supabase: Supabase, userId: string, conversationId: string): Promise<void> {
  await supabase
    .from("direct_messages")
    .update({ is_read: true })
    .eq("conversation_id", conversationId)
    .neq("sender_id", userId)
    .eq("is_read", false);
  // Groups count unread from last_read_at. No table yet (before R3) = nothing to do.
  await supabase
    .from("conversation_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("user_id", userId);
}

Deno.serve(guarded({ fn: "push-action", auth: "public", maxBodyBytes: 12_000 }, async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const claims = await verifyPushAction(serviceKey, body?.token);
  if (!claims) return json({ error: "This button has expired. Open the chat instead." }, 401);

  const action = body?.action;
  if (action !== "reply" && action !== "read") return json({ error: "Unknown action" }, 400);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);
  if (!(await mayAct(supabase, claims.u, claims.c))) return json({ error: "You can't send to this chat any more." }, 403);

  if (action === "read") {
    await markRead(supabase, claims.u, claims.c);
    return json({ ok: true });
  }

  const text = typeof body?.text === "string" ? body.text.trim().slice(0, MAX_TEXT) : "";
  if (!text) return json({ error: "Write something first" }, 400);

  const since = new Date(Date.now() - REPLY_WINDOW_MINUTES * 60_000).toISOString();
  const { count } = await supabase
    .from("direct_messages")
    .select("id", { count: "exact", head: true })
    .eq("sender_id", claims.u)
    .gte("created_at", since);
  if ((count ?? 0) >= REPLY_LIMIT) return json({ error: "Slow down a little. Open the chat to keep going." }, 429);

  const { data: sent, error } = await supabase
    .from("direct_messages")
    .insert({ conversation_id: claims.c, sender_id: claims.u, content: text })
    .select("id, created_at")
    .single();
  if (error) {
    console.error("[push-action] reply failed:", error.message);
    return json({ error: "Couldn't send" }, 500);
  }
  // Replying means you've read it.
  await markRead(supabase, claims.u, claims.c);
  return json({ ok: true, id: sent.id, created_at: sent.created_at });
}));
