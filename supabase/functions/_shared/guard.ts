// Shared request guard for edge functions.
//
//   serve(guarded({ fn: "translate", auth: "user", dailyLimit: 100 }, async (req, ctx) => { ... }))
//
// What it does, in order:
//  1. CORS: answers preflight and rejects browser requests from origins that are
//     not on the allow-list; the response's Access-Control-Allow-Origin is set
//     to the caller's (allowed) origin instead of "*".
//  2. Auth (auth: "user"): requires a real signed-in user. The public anon key
//     that ships in the website bundle is NOT enough.
//     auth: "optional": guests are allowed (search on the public planner);
//     a valid token is still resolved so signed-in users get their own quota.
//  3. Body size limit (maxBodyBytes, default 50 KB).
//  4. Per-user daily quota (dailyLimit), counted in public.api_usage through the
//     service-only consume_api_quota() function. Guests on an "optional"
//     function get guestDailyLimit per IP address (public.api_guest_usage,
//     consume_guest_quota()). The IP is stored only as a SHA-256 hash. Per-IP
//     limits are best effort (shared IPs, spoofed headers); the hard ceiling is
//     the provider account's own quota.
//  5. Site-wide daily cap (spendCaps.ts) for paid functions: every caller's
//     calls count against one total per day (public.api_global_usage,
//     consume_global_quota()). Checked after the caller's own quota, so a
//     rider over their own limit doesn't use up everyone's. Sends a Sentry
//     warning at 80% and when the cap is hit.
//
// Allowed origins come from the ALLOWED_ORIGINS secret (comma-separated). The
// defaults cover production (Netlify), deploy previews, local dev and the
// Capacitor app. A custom domain goes in ALLOWED_ORIGINS (added to the defaults).

import { createClient, type User } from "https://esm.sh/@supabase/supabase-js@2.56.0";
import { captureEdgeError, captureUsageAlert, reportInBackground } from "./sentry.ts";
import { capAlert, globalCapFor } from "./spendCaps.ts";

const DEFAULT_ORIGINS = [
  "https://ridgeloom.netlify.app", // production (Netlify site "ridgeloom")
  "https://tripweave.netlify.app", // old address; now a redirect site, kept while links move
  "https://wander-wayfarer-app.vercel.app",
  "http://localhost:8080",
  "http://localhost:5173",
  "capacitor://localhost", // iOS app
  "https://localhost", // Android app
  "http://localhost", // Android app (older Capacitor)
];
// Netlify deploy previews / branch deploys ("deploy-preview-2--ridgeloom.netlify.app")
// and Vercel previews of this project.
const PREVIEW_ORIGIN =
  /^https:\/\/([a-z0-9-]+--(?:ridgeloom|tripweave)\.netlify\.app|wander-wayfarer-app-[a-z0-9-]+\.vercel\.app)$/;

const ALLOW_HEADERS = "authorization, x-client-info, apikey, content-type";

function allowedOrigins(): string[] {
  const env = Deno.env.get("ALLOWED_ORIGINS");
  const extra = env ? env.split(",").map((s) => s.trim()).filter(Boolean) : [];
  return [...DEFAULT_ORIGINS, ...extra];
}

export function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true; // not a browser cross-origin request (curl, server, cron)
  return allowedOrigins().includes(origin) || PREVIEW_ORIGIN.test(origin);
}

export function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin");
  return {
    "Access-Control-Allow-Origin": origin && isAllowedOrigin(origin) ? origin : allowedOrigins()[0],
    "Access-Control-Allow-Headers": ALLOW_HEADERS,
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    Vary: "Origin",
  };
}

function json(req: Request, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsFor(req), "Content-Type": "application/json" },
  });
}

function serviceClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

export interface GuardContext {
  /** The signed-in user (always set when auth is "user"). */
  user: User | null;
  /** The caller's access token, for calling Supabase as that user. */
  token: string | null;
}

export interface GuardOptions {
  /** Function name, used as the quota key. */
  fn: string;
  /**
   * "user" = a real signed-in user is required.
   * "optional" = guests allowed; signed-in users are identified for their quota.
   * "public" = anyone (CORS only).
   */
  auth: "user" | "optional" | "public";
  /** Max calls per signed-in user per UTC day (auth "user" or "optional"). */
  dailyLimit?: number;
  /** Max calls per guest IP per UTC day (auth "optional"). Required with "optional". */
  guestDailyLimit?: number;
  /** Max request body size in bytes (default 50 KB). */
  maxBodyBytes?: number;
}

/** Resolves the bearer token to a real user; null for missing, invalid or anon-key tokens. */
export async function getUserFromRequest(req: Request): Promise<{ user: User; token: string } | null> {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await serviceClient().auth.getUser(token);
  if (error || !data?.user) return null;
  return { user: data.user, token };
}

/** Atomically counts one call; false when the user is over today's limit. */
export async function consumeQuota(userId: string, fn: string, limit: number): Promise<boolean> {
  const { data, error } = await serviceClient().rpc("consume_api_quota", {
    p_user_id: userId,
    p_fn: fn,
    p_limit: limit,
  });
  if (error) {
    // Fail closed: an unmetered paid endpoint is the thing we are preventing.
    console.error(`consume_api_quota failed for ${fn}:`, error.message);
    return false;
  }
  return data === true;
}

/** The caller's IP (first X-Forwarded-For entry), hashed so raw IPs are never stored. */
async function guestKey(req: Request): Promise<string> {
  const ip =
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`tripweave:${ip}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Same as consumeQuota, keyed by a hashed guest IP. Fails closed. */
export async function consumeGuestQuota(key: string, fn: string, limit: number): Promise<boolean> {
  const { data, error } = await serviceClient().rpc("consume_guest_quota", {
    p_key: key,
    p_fn: fn,
    p_limit: limit,
  });
  if (error) {
    console.error(`consume_guest_quota failed for ${fn}:`, error.message);
    return false;
  }
  return data === true;
}

/**
 * Counts one call against the site-wide daily cap for `fn`. True while within
 * the cap (or when `fn` has none). Fails closed, like the per-user quota.
 */
export async function consumeGlobalQuota(fn: string): Promise<boolean> {
  const cap = globalCapFor(fn, Deno.env.get("GLOBAL_DAILY_CAPS"));
  if (cap === null) return true;
  if (cap === 0) return false; // switched off: don't even count
  const { data, error } = await serviceClient().rpc("consume_global_quota", { p_fn: fn });
  if (error || typeof data !== "number") {
    console.error(`consume_global_quota failed for ${fn}:`, error?.message ?? "no count");
    return false;
  }
  const alert = capAlert(data, cap);
  if (alert) reportInBackground(captureUsageAlert({ fn, kind: alert, count: data, cap }));
  return data <= cap;
}

export function guarded(
  opts: GuardOptions,
  handler: (req: Request, ctx: GuardContext) => Response | Promise<Response>,
): (req: Request) => Promise<Response> {
  const maxBody = opts.maxBodyBytes ?? 50_000;

  return async (req: Request) => {
    if (!isAllowedOrigin(req.headers.get("Origin"))) {
      return new Response(JSON.stringify({ error: "Origin not allowed" }), {
        status: 403,
        headers: { "Content-Type": "application/json", Vary: "Origin" },
      });
    }
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsFor(req) });
    }

    let ctx: GuardContext = { user: null, token: null };
    if (opts.auth === "user") {
      const auth = await getUserFromRequest(req);
      if (!auth) return json(req, { error: "Sign in to use this feature", code: "auth_required" }, 401);
      ctx = auth;
    } else if (opts.auth === "optional") {
      ctx = (await getUserFromRequest(req)) ?? ctx;
    }

    // Body size: check the header first, then the real length.
    let forward = req;
    if (req.method !== "GET" && req.method !== "HEAD") {
      const declared = Number(req.headers.get("Content-Length") || 0);
      if (declared > maxBody) return json(req, { error: "Request too large" }, 413);
      const text = await req.text();
      if (new TextEncoder().encode(text).length > maxBody) {
        return json(req, { error: "Request too large" }, 413);
      }
      forward = new Request(req.url, { method: req.method, headers: req.headers, body: text });
    }

    let ok = true;
    if (opts.dailyLimit && ctx.user) {
      ok = await consumeQuota(ctx.user.id, opts.fn, opts.dailyLimit);
    } else if (opts.auth === "optional" && !ctx.user) {
      // Fail closed if a function forgot its guest limit.
      ok = opts.guestDailyLimit
        ? await consumeGuestQuota(await guestKey(req), opts.fn, opts.guestDailyLimit)
        : false;
    }
    if (!ok) {
      return json(
        req,
        { error: "Daily limit reached for this feature. It resets at 05:30 IST.", code: "quota_exceeded" },
        429,
      );
    }
    if (!(await consumeGlobalQuota(opts.fn))) {
      return json(
        req,
        {
          error: "So many riders used this today that it's paused until 05:30 IST. Please try again then.",
          code: "global_cap",
        },
        429,
      );
    }

    let res: Response;
    try {
      res = await handler(forward, ctx);
    } catch (e) {
      // A handler that throws used to give the platform's bare 500. Report it and answer in JSON.
      console.error(`[${opts.fn}] unhandled:`, (e as Error)?.message ?? e);
      reportInBackground(captureEdgeError(e, { fn: opts.fn, status: 500 }));
      return json(req, { error: "Something went wrong. Please try again." }, 500);
    }
    if (res.status >= 500) reportInBackground(reportServerError(opts.fn, res));

    // Replace whatever CORS headers the handler set (often "*") with ours.
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(corsFor(req))) headers.set(k, v);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  };
}

/** A handled 5xx: report it with the error text from its JSON body (read from a copy). */
async function reportServerError(fn: string, res: Response): Promise<void> {
  let message: string | undefined;
  if ((res.headers.get("Content-Type") || "").includes("application/json")) {
    try {
      const body = await res.clone().json();
      if (typeof body?.error === "string") message = body.error;
    } catch {
      /* not JSON after all */
    }
  }
  await captureEdgeError(null, { fn, status: res.status, message });
}
