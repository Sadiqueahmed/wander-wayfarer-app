import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { guarded } from "../_shared/guard.ts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function base64UrlDecode(str: string): Uint8Array {
  const padding = "=".repeat((4 - (str.length % 4)) % 4);
  const base64 = (str + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function toArrayBuffer(value: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (value instanceof ArrayBuffer) return value;
  return value.slice().buffer;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

function base64UrlEncode(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: string,
  vapidPublicKey: string,
  vapidPrivateKey: string,
  vapidSubject: string
): Promise<boolean> {
  try {
    const p256dhRaw = base64UrlDecode(subscription.p256dh);
    const authRaw = base64UrlDecode(subscription.auth);

    const localKeyPair = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]
    );

    const subscriberKey = await crypto.subtle.importKey(
      "raw", toArrayBuffer(p256dhRaw), { name: "ECDH", namedCurve: "P-256" }, false, []
    );

    const sharedSecret = await crypto.subtle.deriveBits(
      { name: "ECDH", public: subscriberKey }, localKeyPair.privateKey, 256
    );

    const localPublicKeyRaw = await crypto.subtle.exportKey("raw", localKeyPair.publicKey);
    const encoder = new TextEncoder();
    const payloadBytes = encoder.encode(payload);

    const authInfo = encoder.encode("Content-Encoding: auth\0");
    const prkKey = await crypto.subtle.importKey("raw", sharedSecret, { name: "HKDF" }, false, ["deriveBits"]);
    const ikm = await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: toArrayBuffer(authRaw), info: toArrayBuffer(authInfo) }, prkKey, 256
    );

    const keyLabel = encoder.encode("P-256");
    const context = new Uint8Array(5 + keyLabel.length + 2 + p256dhRaw.length + 2 + localPublicKeyRaw.byteLength);
    let offset = 0;
    context.set(keyLabel, offset); offset += keyLabel.length;
    context[offset++] = 0;
    context[offset++] = 0; context[offset++] = p256dhRaw.length;
    context.set(p256dhRaw, offset); offset += p256dhRaw.length;
    context[offset++] = 0; context[offset++] = localPublicKeyRaw.byteLength;
    context.set(new Uint8Array(localPublicKeyRaw), offset);

    const cekInfo = new Uint8Array([...encoder.encode("Content-Encoding: aesgcm\0"), ...context]);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const ikmKey = await crypto.subtle.importKey("raw", ikm, { name: "HKDF" }, false, ["deriveBits"]);
    const cekBits = await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: toArrayBuffer(salt), info: toArrayBuffer(cekInfo) }, ikmKey, 128
    );

    const nonceInfo = new Uint8Array([...encoder.encode("Content-Encoding: nonce\0"), ...context]);
    const nonceBits = await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: toArrayBuffer(salt), info: toArrayBuffer(nonceInfo) }, ikmKey, 96
    );

    const cek = await crypto.subtle.importKey("raw", cekBits, { name: "AES-GCM" }, false, ["encrypt"]);
    const padded = new Uint8Array(2 + payloadBytes.length);
    padded[0] = 0; padded[1] = 0;
    padded.set(payloadBytes, 2);

    const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonceBits }, cek, padded);

    const vapidUrl = new URL(subscription.endpoint);
    const audience = `${vapidUrl.protocol}//${vapidUrl.host}`;
    const now = Math.floor(Date.now() / 1000);
    const jwtHeader = base64UrlEncode(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
    const jwtPayload = base64UrlEncode(encoder.encode(JSON.stringify({ aud: audience, exp: now + 86400, sub: vapidSubject })));

    const vapidPrivateRaw = base64UrlDecode(vapidPrivateKey);
    const vapidPublicRaw = base64UrlDecode(vapidPublicKey);
    const x = base64UrlEncode(vapidPublicRaw.slice(1, 33));
    const y = base64UrlEncode(vapidPublicRaw.slice(33, 65));
    const d = base64UrlEncode(vapidPrivateRaw);

    const signingKey = await crypto.subtle.importKey(
      "jwk", { kty: "EC", crv: "P-256", x, y, d },
      { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]
    );

    const sigInput = encoder.encode(`${jwtHeader}.${jwtPayload}`);
    const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, signingKey, sigInput);
    const jwt = `${jwtHeader}.${jwtPayload}.${base64UrlEncode(sig)}`;

    const body = new Uint8Array(encrypted);
    const response = await fetch(subscription.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Encoding": "aesgcm",
        "Content-Length": body.byteLength.toString(),
        TTL: "86400",
        Encryption: `salt=${base64UrlEncode(salt)}`,
        "Crypto-Key": `dh=${base64UrlEncode(localPublicKeyRaw)};p256ecdsa=${vapidPublicKey}`,
        Authorization: `WebPush ${jwt}`,
      },
      body,
    });

    if (!response.ok) {
      const text = await response.text();
      console.error(`Push failed [${response.status}]: ${text}`);
      return false;
    }
    await response.text();
    return true;
  } catch (err) {
    console.error("Push encryption error:", err);
    return false;
  }
}

Deno.serve(guarded({ fn: 'send-friend-push', auth: 'user', dailyLimit: 50 }, async (req, ctx) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");
    const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY");

    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
      return new Response(
        JSON.stringify({ error: "VAPID keys not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // The actor is always the signed-in caller; never trust an id from the body.
    const actor_user_id = ctx.user!.id;
    const { target_user_id, type } = await req.json().catch(() => ({}));

    if (typeof target_user_id !== "string" || (type !== "friend-request" && type !== "friend-accepted")) {
      return new Response(
        JSON.stringify({ error: "target_user_id and a valid type are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // Only notify about a friend request that really exists between these two users:
    //  friend-request:  actor sent it to target and it is still pending
    //  friend-accepted: target sent it to actor and actor accepted it
    const [sender, receiver, status] =
      type === "friend-request"
        ? [actor_user_id, target_user_id, "pending"]
        : [target_user_id, actor_user_id, "accepted"];
    const { data: request } = await supabase
      .from("friend_requests")
      .select("id")
      .eq("sender_id", sender)
      .eq("receiver_id", receiver)
      .eq("status", status)
      .limit(1)
      .maybeSingle();
    if (!request) {
      return new Response(
        JSON.stringify({ error: "No matching friend request" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get actor's name
    const { data: actorProfile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", actor_user_id)
      .single();

    const actorName = actorProfile?.full_name || "Someone";

    // Get target's push subscriptions
    const { data: subscriptions, error } = await supabase
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", target_user_id);

    if (error) throw error;

    if (!subscriptions?.length) {
      return new Response(
        JSON.stringify({ sent: 0, message: "No push subscriptions for target user" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let title: string;
    let body: string;
    let url: string;

    if (type === "friend-request") {
      title = "👋 New Friend Request";
      body = `${actorName} sent you a friend request`;
      url = "/profile?tab=friends";
    } else if (type === "friend-accepted") {
      title = "🎉 Friend Request Accepted";
      body = `${actorName} accepted your friend request`;
      url = `/user/${actor_user_id}`;
    } else {
      return new Response(JSON.stringify({ error: "Unsupported type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const pushPayload = JSON.stringify({ title, body, data: { url, type } });

    let sent = 0;
    let failed = 0;

    for (const sub of subscriptions) {
      const success = await sendWebPush(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        pushPayload,
        VAPID_PUBLIC_KEY,
        VAPID_PRIVATE_KEY,
        "mailto:friends@tripweave.app"
      );
      if (success) sent++;
      else failed++;
    }

    return new Response(
      JSON.stringify({ sent, failed, total: subscriptions.length }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("send-friend-push error:", err);
    return new Response(
      JSON.stringify({ error: "Could not send notification" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}));
