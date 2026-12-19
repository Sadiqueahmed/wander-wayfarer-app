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

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export interface AppPush {
  title: string;
  body: string;
  /**
   * Android notification channel (made by the app, src/lib/native/push.ts): "sos", "ride_alerts",
   * "updates" (safety and older builds), or a settings group (N1): "rides", "community",
   * "listings", "ride_ideas", and "quiet" (silent, for quiet hours).
   */
  channel: "sos" | "ride_alerts" | "updates" | "rides" | "community" | "listings" | "ride_ideas" | "quiet";
  /** How many of the same thing this one stands for (shown as a count on the notification). */
  count?: number;
  /** Same tag replaces the older notification on the phone instead of stacking. */
  tag?: string;
  /** Opened when the notification is tapped, e.g. "/road/ride". */
  url: string;
  /** Extra data for the app (strings only). */
  data?: Record<string, string>;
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

async function sendOne(sa: ServiceAccount, bearer: string, token: string, push: AppPush): Promise<Result> {
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token,
        notification: { title: push.title, body: push.body },
        data: { url: push.url, ...(push.data ?? {}) },
        android: {
          priority: "HIGH",
          // An alert about the road an hour later is noise; SOS gets longer.
          // A ride alert is stale in an hour; a reply or a club event still matters tomorrow.
          ttl: push.channel === "sos" ? "21600s" : push.channel === "ride_alerts" ? "3600s" : "86400s",
          notification: {
            channel_id: push.channel,
            ...(push.tag ? { tag: push.tag } : {}),
            // The brand amber behind the small icon, and the count of grouped repeats (N1).
            color: "#F59E0B",
            ...(push.count && push.count > 1 ? { notification_count: push.count } : {}),
            default_sound: push.channel !== "quiet",
            ...(push.channel === "sos" ? { notification_priority: "PRIORITY_MAX", visibility: "PUBLIC" } : {}),
          },
        },
      },
    }),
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
  const { data, error } = await supabase.from("push_devices").select("token").in("user_id", [...userIds]);
  if (error) {
    console.error("[fcm] could not read push_devices:", error.message);
    return 0;
  }
  return pushToTokens(supabase, (data ?? []).map((d: { token: string }) => d.token), push);
}

/** Sends to these app tokens. Returns how many phones it reached. */
export async function pushToTokens(supabase: Supabase, tokens: readonly string[], push: AppPush): Promise<number> {
  const sa = serviceAccount();
  if (!sa || tokens.length === 0) return 0;
  let bearer: string;
  try {
    bearer = await accessToken(sa);
  } catch (err) {
    console.error("[fcm]", err instanceof Error ? err.message : err);
    return 0;
  }
  const unique = [...new Set(tokens)];
  const results = await Promise.all(unique.map((t) => sendOne(sa, bearer, t, push).catch((): Result => "failed")));
  const gone = unique.filter((_, i) => results[i] === "gone");
  if (gone.length > 0) await supabase.from("push_devices").delete().in("token", gone);
  return results.filter((r) => r === "sent").length;
}
