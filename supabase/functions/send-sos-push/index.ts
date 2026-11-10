import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { guarded } from "../_shared/guard.ts";
import { pushToTokens, pushToUsers } from "../_shared/fcm.ts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Haversine distance in km
function haversineKm(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Web Push helpers using Web Crypto API
async function importVapidKeys(publicKeyB64: string, privateKeyB64: string) {
  return { publicKeyB64, privateKeyB64 };
}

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
    // Import subscriber keys
    const p256dhRaw = base64UrlDecode(subscription.p256dh);
    const authRaw = base64UrlDecode(subscription.auth);

    // Create ECDH key pair for encryption
    const localKeyPair = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"]
    );

    const subscriberKey = await crypto.subtle.importKey(
      "raw",
      toArrayBuffer(p256dhRaw),
      { name: "ECDH", namedCurve: "P-256" },
      false,
      []
    );

    // Derive shared secret
    const sharedSecret = await crypto.subtle.deriveBits(
      { name: "ECDH", public: subscriberKey },
      localKeyPair.privateKey,
      256
    );

    const localPublicKeyRaw = await crypto.subtle.exportKey("raw", localKeyPair.publicKey);

    // Build encryption info
    const encoder = new TextEncoder();
    const payloadBytes = encoder.encode(payload);

    // IKM = HKDF(sharedSecret, auth, "Content-Encoding: auth\0", 32)
    const authInfo = encoder.encode("Content-Encoding: auth\0");
    const prkKey = await crypto.subtle.importKey("raw", sharedSecret, { name: "HKDF" }, false, ["deriveBits"]);
    const ikm = await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: toArrayBuffer(authRaw), info: toArrayBuffer(authInfo) },
      prkKey,
      256
    );

    // Build context for key/nonce derivation
    const keyLabel = encoder.encode("P-256");
    const context = new Uint8Array(5 + keyLabel.length + 2 + p256dhRaw.length + 2 + localPublicKeyRaw.byteLength);
    let offset = 0;
    context.set(keyLabel, offset); offset += keyLabel.length;
    context[offset++] = 0;
    // Recipient (subscriber) public key length + key
    context[offset++] = 0; context[offset++] = p256dhRaw.length;
    context.set(p256dhRaw, offset); offset += p256dhRaw.length;
    // Sender (local) public key length + key
    context[offset++] = 0; context[offset++] = localPublicKeyRaw.byteLength;
    context.set(new Uint8Array(localPublicKeyRaw), offset);

    // Derive CEK
    const cekInfo = new Uint8Array([...encoder.encode("Content-Encoding: aesgcm\0"), ...context]);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const ikmKey = await crypto.subtle.importKey("raw", ikm, { name: "HKDF" }, false, ["deriveBits"]);
    const cekBits = await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: toArrayBuffer(salt), info: toArrayBuffer(cekInfo) },
      ikmKey,
      128
    );

    // Derive nonce
    const nonceInfo = new Uint8Array([...encoder.encode("Content-Encoding: nonce\0"), ...context]);
    const nonceBits = await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: toArrayBuffer(salt), info: toArrayBuffer(nonceInfo) },
      ikmKey,
      96
    );

    // Encrypt
    const cek = await crypto.subtle.importKey("raw", cekBits, { name: "AES-GCM" }, false, ["encrypt"]);
    // Pad payload (2-byte padding length + padding + payload)
    const paddingLength = 0;
    const padded = new Uint8Array(2 + paddingLength + payloadBytes.length);
    padded[0] = (paddingLength >> 8) & 0xff;
    padded[1] = paddingLength & 0xff;
    padded.set(payloadBytes, 2 + paddingLength);

    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonceBits },
      cek,
      padded
    );

    // Build VAPID JWT
    const vapidUrl = new URL(subscription.endpoint);
    const audience = `${vapidUrl.protocol}//${vapidUrl.host}`;
    const now = Math.floor(Date.now() / 1000);
    const jwtHeader = base64UrlEncode(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
    const jwtPayload = base64UrlEncode(
      encoder.encode(
        JSON.stringify({ aud: audience, exp: now + 86400, sub: vapidSubject })
      )
    );

    // Import VAPID private key for signing
    const vapidPrivateRaw = base64UrlDecode(vapidPrivateKey);
    // Build JWK for P-256 private key
    const vapidPublicRaw = base64UrlDecode(vapidPublicKey);
    // Public key is 65 bytes uncompressed (0x04 + 32 bytes x + 32 bytes y)
    const x = base64UrlEncode(vapidPublicRaw.slice(1, 33));
    const y = base64UrlEncode(vapidPublicRaw.slice(33, 65));
    const d = base64UrlEncode(vapidPrivateRaw);

    const signingKey = await crypto.subtle.importKey(
      "jwk",
      { kty: "EC", crv: "P-256", x, y, d },
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["sign"]
    );

    const sigInput = encoder.encode(`${jwtHeader}.${jwtPayload}`);
    const sig = await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      signingKey,
      sigInput
    );

    const jwt = `${jwtHeader}.${jwtPayload}.${base64UrlEncode(sig)}`;
    const vapidPublicB64Url = vapidPublicKey;

    // Send push
    const body = new Uint8Array(encrypted);
    const response = await fetch(subscription.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Encoding": "aesgcm",
        "Content-Length": body.byteLength.toString(),
        TTL: "86400",
        Encryption: `salt=${base64UrlEncode(salt)}`,
        "Crypto-Key": `dh=${base64UrlEncode(localPublicKeyRaw)};p256ecdsa=${vapidPublicB64Url}`,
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

/** Other members of the user's active live ride (P7.6a), if any. */
async function liveRideMates(supabase: any, userId: string): Promise<string[]> {
  const { data: mine } = await supabase.from("live_ride_members").select("ride_id").eq("user_id", userId);
  const rideIds = (mine || []).map((m: any) => m.ride_id);
  if (rideIds.length === 0) return [];
  const since = new Date(Date.now() - 12 * 3600_000).toISOString();
  const { data: active } = await supabase
    .from("live_rides")
    .select("id")
    .in("id", rideIds)
    .eq("status", "active")
    .gt("last_activity_at", since);
  const activeIds = (active || []).map((r: any) => r.id);
  if (activeIds.length === 0) return [];
  const { data: mates } = await supabase.from("live_ride_members").select("user_id").in("ride_id", activeIds).neq("user_id", userId);
  return [...new Set<string>((mates || []).map((m: any) => m.user_id))];
}

const SOS_RADIUS_KM = 50;
const SOS_MAX_AGE_MIN = 30; // only broadcast for a freshly created SOS
const SOS_COOLDOWN_MIN = 10; // at most one broadcast per user per 10 minutes
const MAX_MESSAGE_CHARS = 200;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(guarded({ fn: 'send-sos-push', auth: 'public' }, async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");
    const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY");

    // Website push needs the VAPID keys; app push (FCM, P11.3) works without them.
    const webPush = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // 1. The caller must be a signed-in user (the public anon key is not enough).
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Unauthorized" }, 401);
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    const user = userData?.user;
    if (userError || !user) return json({ error: "Unauthorized" }, 401);

    // 2. The SOS must exist, belong to the caller, be active and recent.
    //    Location, type and message come from that row, never from the request.
    let body: { sos_id?: unknown } = {};
    try { body = await req.json(); } catch { /* handled below */ }
    const sosId = typeof body.sos_id === "string" ? body.sos_id : "";
    if (!/^[0-9a-f-]{36}$/i.test(sosId)) return json({ error: "sos_id is required" }, 400);

    const { data: sos, error: sosError } = await supabase
      .from("sos_requests")
      .select("id, user_id, lat, lng, sos_type, message, is_active, created_at")
      .eq("id", sosId)
      .maybeSingle();
    if (sosError) throw sosError;
    if (!sos || sos.user_id !== user.id) return json({ error: "SOS not found" }, 404);
    if (!sos.is_active) return json({ error: "SOS is no longer active" }, 409);
    const ageMin = (Date.now() - new Date(sos.created_at).getTime()) / 60000;
    if (ageMin > SOS_MAX_AGE_MIN) return json({ error: "SOS is too old to broadcast" }, 409);

    // 3. Rate limit: one broadcast per user per 10 minutes.
    const since = new Date(Date.now() - SOS_COOLDOWN_MIN * 60000).toISOString();
    const { count: recent, error: recentError } = await supabase
      .from("sos_push_log")
      .select("sos_id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("sent_at", since);
    if (recentError) throw recentError;
    if ((recent ?? 0) > 0) {
      return json({ error: "An SOS alert was already sent in the last 10 minutes" }, 429);
    }

    // 4. One broadcast per SOS: the primary key on sos_id rejects a second send.
    const { error: logError } = await supabase
      .from("sos_push_log")
      .insert({ sos_id: sos.id, user_id: user.id });
    if (logError) {
      if (logError.code === "23505") return json({ error: "Alert already sent for this SOS" }, 409);
      throw logError;
    }

    // 5. The sender's live-ride group first (P7.6b), wherever they are: they're
    //    the people riding with them. Then riders nearby who aren't in the group.
    const groupIds = await liveRideMates(supabase, user.id);

    const { data: groupSubs, error: groupError } = groupIds.length && webPush
      ? await supabase.from("push_subscriptions").select("user_id, endpoint, p256dh, auth").in("user_id", groupIds)
      : { data: [], error: null };
    if (groupError) throw groupError;

    const { data: subscriptions, error } = webPush
      ? await supabase
        .from("push_subscriptions")
        .select("user_id, endpoint, p256dh, auth, lat, lng")
        .not("lat", "is", null)
        .not("lng", "is", null)
      : { data: [], error: null };
    if (error) throw error;

    const inGroup = new Set(groupIds);
    const nearby = (subscriptions || []).filter((sub: any) =>
      sub.user_id !== user.id &&
      !inGroup.has(sub.user_id) &&
      haversineKm(sos.lat, sos.lng, sub.lat, sub.lng) <= SOS_RADIUS_KM
    );

    const typeLabels: Record<string, string> = {
      breakdown: "Breakdown", accident: "Accident", medical: "Medical", fuel: "Out of fuel",
      flat_tire: "Flat tyre", lost: "Lost or stranded", other: "Rider needs help",
    };

    const message = (sos.message || "").slice(0, MAX_MESSAGE_CHARS);
    const pushPayload = JSON.stringify({
      title: `SOS: ${typeLabels[sos.sos_type] || "Rider needs help"}`,
      body: message || "A fellow rider needs help nearby!",
      data: { url: "/road#help-nearby", lat: sos.lat, lng: sos.lng, type: "sos" },
    });

    let sent = 0;
    const sosData = { type: "sos", sos_id: sos.id, lat: String(sos.lat), lng: String(sos.lng) };

    // The group first: the app (FCM), then the website.
    if (groupIds.length > 0) {
      const { data: me } = await supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
      const first = (me?.full_name || "").trim().split(/\s+/)[0] || "A rider";
      const groupTitle = `SOS from your group: ${first}`;
      const groupBody = `${typeLabels[sos.sos_type] || "Needs help"}${message ? `: ${message}` : ""}`;
      sent += await pushToUsers(supabase, groupIds, {
        title: groupTitle,
        body: groupBody,
        channel: "sos",
        tag: `sos:${sos.id}`,
        url: "/road/ride",
        data: sosData,
      });
      const groupPayload = JSON.stringify({
        title: groupTitle,
        body: groupBody,
        data: { url: "/road/ride", lat: sos.lat, lng: sos.lng, type: "sos" },
      });
      for (const sub of groupSubs || []) {
        const ok = await sendWebPush(
          { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
          groupPayload,
          VAPID_PUBLIC_KEY!,
          VAPID_PRIVATE_KEY!,
          "mailto:sos@tripweave.app"
        );
        if (ok) sent++;
      }
    }

    // Then riders nearby who aren't in the group: app phones within 50 km...
    const { data: devices, error: devicesError } = await supabase
      .from("push_devices")
      .select("token, user_id, lat, lng")
      .not("lat", "is", null)
      .not("lng", "is", null);
    if (devicesError) console.error("send-sos-push: push_devices:", devicesError.message);
    const nearbyTokens = (devices || [])
      .filter((d: any) =>
        d.user_id !== user.id &&
        !inGroup.has(d.user_id) &&
        haversineKm(sos.lat, sos.lng, d.lat, d.lng) <= SOS_RADIUS_KM
      )
      .map((d: any) => d.token);
    sent += await pushToTokens(supabase, nearbyTokens, {
      title: `SOS: ${typeLabels[sos.sos_type] || "Rider needs help"}`,
      body: message || "A fellow rider needs help nearby!",
      channel: "sos",
      tag: `sos:${sos.id}`,
      url: "/road#help-nearby",
      data: sosData,
    });

    // ...and website subscriptions.
    for (const sub of nearby) {
      const ok = await sendWebPush(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        pushPayload,
        VAPID_PUBLIC_KEY!,
        VAPID_PRIVATE_KEY!,
        "mailto:sos@tripweave.app"
      );
      if (ok) sent++;
    }

    // Only the number delivered: never how many people are nearby.
    return json({ sent });
  } catch (err) {
    console.error("send-sos-push error:", getErrorMessage(err));
    return json({ error: "Could not send SOS alerts" }, 500);
  }
}));
