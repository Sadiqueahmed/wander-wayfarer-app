/**
 * Push to the Android app through Firebase Cloud Messaging, HTTP v1 (P11.3).
 *
 * Secret: FCM_SERVICE_ACCOUNT, the Firebase service account's JSON key (one line).
 * Without it nothing is sent and every send reports 0, so SOS and ride alerts
 * keep working on the website as before.
 *
 * Tokens Google says are gone (the app was uninstalled, or the token rotated)
 * are deleted from push_devices.
 */
import { fcmMessage, type AppPush } from "./fcmMessage.ts";

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export type { AppPush } from "./fcmMessage.ts";

/** One app install. `rich`: its app builds its own notifications (N3). */
export interface PushDevice {
  token: string;
  rich?: boolean;
}

let account: ServiceAccount | null | undefined;
let cached: { token: string; exp: number } | null = null;

function serviceAccount(): ServiceAccount | null {
  if (account !== undefined) return account;
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    account = parsed?.project_id && parsed?.client_email && parsed?.private_key ? parsed : null;
  } catch {
    account = null;
  }
  if (!account) console.warn("[fcm] FCM_SERVICE_ACCOUNT is not set or invalid; app push is off");
  return account ?? null;
}

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlText = (s: string) => b64url(new TextEncoder().encode(s));

async function accessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.token;

  const tokenUri = sa.token_uri || "https://oauth2.googleapis.com/token";
  const header = b64urlText(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64urlText(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: tokenUri,
      iat: now,
      exp: now + 3600,
    }),
  );
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claims}`)));

  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${b64url(sig)}`,
    }),
  });
  if (!res.ok) throw new Error(`FCM auth failed [${res.status}]: ${await res.text()}`);
  const json = await res.json();
  cached = { token: json.access_token, exp: now + (json.expires_in ?? 3600) };
  return cached.token;
}

type Result = "sent" | "gone" | "failed";

async function sendOne(sa: ServiceAccount, bearer: string, device: PushDevice, push: AppPush): Promise<Result> {
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: fcmMessage(device.token, push, device.rich === true) }),
  });
  if (res.ok) {
    await res.body?.cancel();
    return "sent";
  }
  const text = await res.text();
  // 404 UNREGISTERED: the app is gone from that phone. 400 with a bad token looks the same.
  if (res.status === 404 || (res.status === 400 && /registration token|UNREGISTERED/i.test(text))) return "gone";
  console.error(`[fcm] send failed [${res.status}]: ${text.slice(0, 300)}`);
  return "failed";
}

// deno-lint-ignore no-explicit-any
type Supabase = any;

/** Sends to every app install of these users. Returns how many phones it reached. */
export async function pushToUsers(supabase: Supabase, userIds: readonly string[], push: AppPush): Promise<number> {
  if (userIds.length === 0) return 0;
  const ids = [...userIds];
  let { data, error } = await supabase.from("push_devices").select("token, rich").in("user_id", ids);
  // Before the N3 migration there is no `rich` column: every phone gets plain pushes.
  if (error) ({ data, error } = await supabase.from("push_devices").select("token").in("user_id", ids));
  if (error) {
    console.error("[fcm] could not read push_devices:", error.message);
    return 0;
  }
  return pushToTokens(supabase, (data ?? []) as PushDevice[], push);
}

/** Sends to these app installs (a bare token = a plain push). Returns how many phones it reached. */
export async function pushToTokens(supabase: Supabase, devices: readonly (string | PushDevice)[], push: AppPush): Promise<number> {
  const sa = serviceAccount();
  if (!sa || devices.length === 0) return 0;
  let bearer: string;
  try {
    bearer = await accessToken(sa);
  } catch (err) {
    console.error("[fcm]", err instanceof Error ? err.message : err);
    return 0;
  }
  const byToken = new Map<string, PushDevice>();
  for (const d of devices) {
    const dev = typeof d === "string" ? { token: d } : d;
    if (!byToken.has(dev.token)) byToken.set(dev.token, dev);
  }
  const unique = [...byToken.values()];
  const results = await Promise.all(unique.map((d) => sendOne(sa, bearer, d, push).catch((): Result => "failed")));
  const gone = unique.filter((_, i) => results[i] === "gone").map((d) => d.token);
  if (gone.length > 0) await supabase.from("push_devices").delete().in("token", gone);
  return results.filter((r) => r === "sent").length;
}
