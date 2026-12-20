/**
 * N3b: signed tokens for buttons on a push (Reply, Mark as read).
 *
 * A message push carries a token that lets that one rider act on that one chat
 * from the phone's tray, while the app (and its sign-in) isn't running. The
 * phone sends it back to the push-action function, which checks it here.
 *
 *   token = base64url(JSON {u, c, exp}) + "." + base64url(HMAC-SHA256)
 *
 * The HMAC key is derived from the service role key, so no new secret is
 * needed. Rotating that key ends every token. Tokens last 7 days. Even a valid
 * token only lets its rider post into a chat they're still in (push-action
 * checks that again).
 *
 * Pure Web Crypto, so unit tests run it (src/lib/__tests__/pushAction.test.ts).
 */

/**
 * What the token is for (N3b-2). Older tokens have no kind: they're chat tokens.
 *  - chat:   c = conversation (Reply, Mark as read)
 *  - rsvp:   c = event (I'm going)
 *  - friend: c = the rider who sent the friend request (Accept)
 */
export type PushActionKind = "chat" | "rsvp" | "friend";
const KINDS: ReadonlySet<string> = new Set(["chat", "rsvp", "friend"]);

export interface PushActionClaims {
  /** The rider the push went to. */
  u: string;
  /** What it acts on: a conversation, an event, or a rider (see `k`). */
  c: string;
  k: PushActionKind;
  /** Expiry, seconds since epoch. */
  exp: number;
}

export const PUSH_ACTION_TTL_SECONDS = 7 * 24 * 3600;
const LABEL = "push-action-v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
    return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
}

async function hmac(key: Uint8Array | string, data: string): Promise<Uint8Array> {
  const raw = typeof key === "string" ? enc.encode(key) : key;
  const k = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

/** The signing key: HMAC(secret, label), so the raw secret is never the key itself. */
function signingKey(secret: string): Promise<Uint8Array> {
  return hmac(secret, LABEL);
}

/** Constant-time compare. */
function same(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

export async function signPushAction(
  secret: string,
  userId: string,
  targetId: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  kind: PushActionKind = "chat",
): Promise<string> {
  // Chat tokens keep their old shape (no `k`), so tokens already on phones stay valid.
  const claims = kind === "chat"
    ? { u: userId, c: targetId, exp: nowSeconds + PUSH_ACTION_TTL_SECONDS }
    : { u: userId, c: targetId, k: kind, exp: nowSeconds + PUSH_ACTION_TTL_SECONDS };
  const body = b64url(enc.encode(JSON.stringify(claims)));
  const sig = b64url(await hmac(await signingKey(secret), body));
  return `${body}.${sig}`;
}

/** The claims if the token is genuine, unexpired and well-formed; otherwise null. */
export async function verifyPushAction(
  secret: string,
  token: unknown,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<PushActionClaims | null> {
  if (typeof token !== "string" || token.length > 600) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const given = fromB64url(sig);
  if (!given) return null;
  const expected = await hmac(await signingKey(secret), body);
  if (!same(given, expected)) return null;
  const raw = fromB64url(body);
  if (!raw) return null;
  try {
    const c = JSON.parse(new TextDecoder().decode(raw)) as Partial<PushActionClaims>;
    if (typeof c.u !== "string" || !UUID.test(c.u)) return null;
    if (typeof c.c !== "string" || !UUID.test(c.c)) return null;
    if (typeof c.exp !== "number" || c.exp < nowSeconds) return null;
    const k = c.k === undefined ? "chat" : c.k;
    if (typeof k !== "string" || !KINDS.has(k)) return null;
    return { u: c.u, c: c.c, k: k as PushActionKind, exp: c.exp };
  } catch {
    return null;
  }
}
