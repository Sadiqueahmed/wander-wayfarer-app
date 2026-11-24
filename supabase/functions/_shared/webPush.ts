/**
 * Web push to browsers, standard encryption (RFC 8291 "aes128gcm") and VAPID
 * (RFC 8292). Plain WebCrypto, so it runs in edge functions and in unit tests.
 *
 * Why not the old sender in send-friend-push: it used the draft "aesgcm"
 * encoding, which Safari (iPhone and Mac web push) doesn't accept.
 */

export interface WebPushSubscription {
  endpoint: string;
  /** The browser's public key, base64url (65 bytes, uncompressed P-256). */
  p256dh: string;
  /** The browser's auth secret, base64url (16 bytes). */
  auth: string;
}

export interface Vapid {
  publicKey: string;
  privateKey: string;
  /** "mailto:…" or an https URL, so push services can reach us. */
  subject: string;
}

export interface WebPushOptions {
  /** Seconds the push service keeps it for an offline browser. */
  ttl?: number;
  urgency?: "very-low" | "low" | "normal" | "high";
}

const enc = new TextEncoder();

export function b64urlDecode(str: string): Uint8Array {
  const padding = "=".repeat((4 - (str.length % 4)) % 4);
  const raw = atob((str + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function b64urlEncode(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A copy as a plain ArrayBuffer (WebCrypto's typings want exactly that). */
const buf = (u: Uint8Array): ArrayBuffer => u.slice().buffer as ArrayBuffer;

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", buf(ikm), { name: "HKDF" }, false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: buf(salt), info: buf(info) }, key, bytes * 8);
  return new Uint8Array(bits);
}

/** The record size written in the header; one record holds the whole payload. */
const RECORD_SIZE = 4096;

/** RFC 8291: encrypts a payload for one browser. Returns the request body. */
export async function encryptPayload(
  sub: Pick<WebPushSubscription, "p256dh" | "auth">,
  payload: string,
  salt: Uint8Array = crypto.getRandomValues(new Uint8Array(16)),
): Promise<Uint8Array> {
  const uaPublic = b64urlDecode(sub.p256dh);
  const authSecret = b64urlDecode(sub.auth);

  const local = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", buf(uaPublic), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey } as EcdhKeyDeriveParams, local.privateKey, 256),
  );

  const keyInfo = concat(enc.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);

  // One record: the payload, then the 0x02 "last record" delimiter.
  const plaintext = concat(enc.encode(payload), new Uint8Array([2]));
  if (plaintext.length + 16 > RECORD_SIZE) throw new Error("Push payload too large");
  const key = await crypto.subtle.importKey("raw", buf(cek), { name: "AES-GCM" }, false, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: buf(nonce) }, key, buf(plaintext)));

  const header = new Uint8Array(16 + 4 + 1);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = asPublic.length;
  return concat(header, asPublic, ciphertext);
}

/** RFC 8292: the VAPID Authorization header for one push service. */
export async function vapidAuthorization(endpoint: string, vapid: Vapid, now = Math.floor(Date.now() / 1000)): Promise<string> {
  const url = new URL(endpoint);
  const header = b64urlEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  // At most 24 h by the spec; 12 h leaves room for clock drift.
  const claims = b64urlEncode(enc.encode(JSON.stringify({ aud: `${url.protocol}//${url.host}`, exp: now + 12 * 3600, sub: vapid.subject })));

  const pub = b64urlDecode(vapid.publicKey);
  const signingKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x: b64urlEncode(pub.slice(1, 33)), y: b64urlEncode(pub.slice(33, 65)), d: vapid.privateKey, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, signingKey, buf(enc.encode(`${header}.${claims}`)));
  return `vapid t=${header}.${claims}.${b64urlEncode(signature)}, k=${vapid.publicKey}`;
}

/**
 * Sends one push. Returns the push service's status: 201 means delivered to
 * the service; 404 or 410 mean the browser unsubscribed (delete the row).
 * Network errors come back as 0.
 */
export async function sendWebPush(sub: WebPushSubscription, payload: string, vapid: Vapid, opts: WebPushOptions = {}): Promise<number> {
  try {
    const body = await encryptPayload(sub, payload);
    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Encoding": "aes128gcm",
        TTL: String(opts.ttl ?? 86400),
        Urgency: opts.urgency ?? "normal",
        Authorization: await vapidAuthorization(sub.endpoint, vapid),
      },
      body: buf(body),
    });
    await res.text().catch(() => "");
    return res.status;
  } catch (err) {
    console.error("[webPush] send failed:", err instanceof Error ? err.message : err);
    return 0;
  }
}

/** The browser unsubscribed or the subscription expired. */
export const isGone = (status: number) => status === 404 || status === 410;
