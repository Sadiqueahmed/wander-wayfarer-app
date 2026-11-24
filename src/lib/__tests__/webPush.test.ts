import { describe, expect, it } from "vitest";
import { b64urlDecode, b64urlEncode, encryptPayload, isGone, vapidAuthorization } from "../../../supabase/functions/_shared/webPush";

const enc = new TextEncoder();
const buf = (u: Uint8Array): ArrayBuffer => u.slice().buffer as ArrayBuffer;

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number) {
  const key = await crypto.subtle.importKey("raw", buf(ikm), "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: buf(salt), info: buf(info) }, key, bytes * 8));
}

/** A browser: its own key pair and auth secret, and RFC 8291 decryption. */
async function browser() {
  const keys = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const uaPublic = new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const decrypt = async (body: Uint8Array) => {
    const salt = body.slice(0, 16);
    const rs = new DataView(body.buffer, body.byteOffset).getUint32(16);
    const idlen = body[20];
    const asPublic = body.slice(21, 21 + idlen);
    const ciphertext = body.slice(21 + idlen);
    const asKey = await crypto.subtle.importKey("raw", buf(asPublic), { name: "ECDH", namedCurve: "P-256" }, false, []);
    const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, keys.privateKey, 256));
    const info = new Uint8Array([...enc.encode("WebPush: info\0"), ...uaPublic, ...asPublic]);
    const ikm = await hkdf(auth, secret, info, 32);
    const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
    const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
    const key = await crypto.subtle.importKey("raw", buf(cek), "AES-GCM", false, ["decrypt"]);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf(nonce) }, key, buf(ciphertext)));
    return { rs, idlen, delimiter: plain[plain.length - 1], text: new TextDecoder().decode(plain.slice(0, -1)) };
  };
  return { sub: { p256dh: b64urlEncode(uaPublic), auth: b64urlEncode(auth) }, decrypt };
}

describe("web push encryption (RFC 8291, aes128gcm)", () => {
  it("a browser can decrypt what we send", async () => {
    const b = await browser();
    const payload = JSON.stringify({ title: "Tenzin commented", body: "See you at Sela 🏍️", data: { url: "/community/post/1" } });
    const out = await b.decrypt(await encryptPayload(b.sub, payload));
    expect(out).toEqual({ rs: 4096, idlen: 65, delimiter: 2, text: payload });
  });

  it("uses a fresh key each time", async () => {
    const b = await browser();
    const [one, two] = await Promise.all([encryptPayload(b.sub, "x"), encryptPayload(b.sub, "x")]);
    expect(b64urlEncode(one)).not.toBe(b64urlEncode(two));
  });

  it("refuses a payload too large for one record", async () => {
    const b = await browser();
    await expect(encryptPayload(b.sub, "a".repeat(5000))).rejects.toThrow(/too large/);
  });
});

describe("VAPID (RFC 8292)", () => {
  it("signs a JWT for the push service's origin that the public key verifies", async () => {
    const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
    const publicKey = b64urlEncode(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
    const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const vapid = { publicKey, privateKey: jwk.d!, subject: "mailto:hello@ridgeloom.in" };

    const header = await vapidAuthorization("https://fcm.googleapis.com/fcm/send/abc", vapid, 1_000_000);
    const [, jwt, k] = header.match(/^vapid t=([^,]+), k=(.+)$/)!;
    expect(k).toBe(publicKey);
    const [h, c, s] = jwt.split(".");
    expect(JSON.parse(new TextDecoder().decode(b64urlDecode(c)))).toEqual({
      aud: "https://fcm.googleapis.com",
      exp: 1_000_000 + 12 * 3600,
      sub: "mailto:hello@ridgeloom.in",
    });
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pair.publicKey,
      buf(b64urlDecode(s)),
      buf(enc.encode(`${h}.${c}`)),
    );
    expect(ok).toBe(true);
  });

  it("treats 404 and 410 as an unsubscribed browser", () => {
    expect(isGone(410)).toBe(true);
    expect(isGone(404)).toBe(true);
    expect(isGone(201)).toBe(false);
    expect(isGone(0)).toBe(false);
  });
});
