import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

Deno.serve(async (req) => {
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

    const { sos_lat, sos_lng, sos_type, sos_user_id, sos_message, radius_km = 50 } = await req.json();

    if (!sos_lat || !sos_lng) {
      return new Response(
        JSON.stringify({ error: "sos_lat and sos_lng are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use service role to bypass RLS and read all push subscriptions
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    const { data: subscriptions, error } = await supabase
      .from("push_subscriptions")
      .select("*")
      .not("lat", "is", null)
      .not("lng", "is", null);

    if (error) throw error;

    // Filter to within radius and exclude the SOS sender
    const nearby = (subscriptions || []).filter((sub: any) => {
      if (sub.user_id === sos_user_id) return false;
      const dist = haversineKm(sos_lat, sos_lng, sub.lat, sub.lng);
      return dist <= radius_km;
    });

    console.log(`Found ${nearby.length} subscribers within ${radius_km}km`);

    const typeLabels: Record<string, string> = {
      breakdown: "Breakdown", accident: "Accident", fuel: "Out of Fuel",
      flat_tire: "Flat Tire", lost: "Lost/Stranded", other: "Other",
    };

    const pushPayload = JSON.stringify({
      title: `⚡ SOS: ${typeLabels[sos_type] || sos_type}`,
      body: sos_message || "A fellow biker needs help nearby!",
      data: { url: "/plan", lat: sos_lat, lng: sos_lng, type: "sos" },
    });

    let sent = 0;
    let failed = 0;

    for (const sub of nearby) {
      const success = await sendWebPush(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        pushPayload,
        VAPID_PUBLIC_KEY,
        VAPID_PRIVATE_KEY,
        "mailto:sos@tripweave.app"
      );
      if (success) sent++;
      else failed++;
    }

    return new Response(
      JSON.stringify({ sent, failed, total_nearby: nearby.length }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("send-sos-push error:", err);
    return new Response(
      JSON.stringify({ error: getErrorMessage(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
