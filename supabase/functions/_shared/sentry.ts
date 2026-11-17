// Error reports from edge functions to Sentry (P10.2). Off unless the
// SENTRY_DSN secret is set.
//
// No SDK: one fetch to Sentry's envelope endpoint, so cold starts stay fast.
// `guarded()` calls this for anything a handler throws and for every 5xx it
// returns. Nothing about the caller is sent: no IP, user, token or request body.

interface Dsn {
  url: string;
  key: string;
  raw: string;
}

let parsed: Dsn | null | undefined;

function dsn(): Dsn | null {
  if (parsed !== undefined) return parsed;
  const raw = Deno.env.get("SENTRY_DSN");
  parsed = null;
  if (!raw) return null;
  try {
    // https://<key>@o123.ingest.sentry.io/<project>
    const u = new URL(raw);
    const project = u.pathname.replace(/^\//, "");
    parsed = { url: `${u.protocol}//${u.host}/api/${project}/envelope/`, key: u.username, raw };
  } catch {
    console.error("[sentry] SENTRY_DSN is not a valid DSN");
  }
  return parsed;
}

/** Posts one event envelope. Never throws, and gives up after 2 seconds. */
async function postEvent(d: Dsn, id: string, event: Record<string, unknown>): Promise<void> {
  const body =
    JSON.stringify({ event_id: id, sent_at: new Date().toISOString(), dsn: d.raw }) +
    "\n" +
    JSON.stringify({ type: "event" }) +
    "\n" +
    JSON.stringify(event);
  try {
    await fetch(d.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=ridgeloom-edge/1.0, sentry_key=${d.key}`,
      },
      body,
      signal: AbortSignal.timeout(2000),
    });
  } catch (e) {
    console.error("[sentry] send failed:", (e as Error).message);
  }
}

function eventId(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

export interface EdgeErrorInfo {
  fn: string;
  /** HTTP status the function returned (500 for a throw). */
  status: number;
  /** For a returned 5xx: our own error text from the JSON body, if any. */
  message?: string;
}

/** Sends one error event. Never throws, and gives up after 2 seconds. */
export async function captureEdgeError(error: unknown, info: EdgeErrorInfo): Promise<void> {
  const d = dsn();
  if (!d) return;
  const err = error instanceof Error ? error : null;
  const type = err ? err.name : `HTTP ${info.status}`;
  const value = (err ? err.message : info.message || `${info.fn} returned ${info.status}`).slice(0, 500);
  const id = eventId();
  const event = {
    event_id: id,
    timestamp: Date.now() / 1000,
    platform: "javascript",
    level: "error",
    logger: "edge-function",
    server_name: info.fn,
    environment: Deno.env.get("SENTRY_ENVIRONMENT") || "production",
    tags: { fn: info.fn, status: String(info.status), runtime: "supabase-edge" },
    exception: { values: [{ type, value }] },
    extra: err?.stack ? { stack: err.stack.slice(0, 4000) } : undefined,
    // Group by function and error, not by the (changing) message details.
    fingerprint: [info.fn, type, err ? "{{ default }}" : String(info.status)],
  };
  await postEvent(d, id, event);
}

/** Runs the report after the response is sent when the runtime allows it. */
export function reportInBackground(p: Promise<void>): void {
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(p);
  else p.catch(() => {});
}

export interface UsageAlertInfo {
  fn: string;
  /** "warn" at 80% of the day's cap, "reached" at 100%. */
  kind: "warn" | "reached";
  count: number;
  cap: number;
}

/**
 * Sends one warning when a paid function nears or hits its site-wide daily cap
 * (spendCaps.ts). The fingerprint includes the day, so each day's crossing is a
 * new Sentry issue and triggers the "new issue" email. Never throws.
 */
export async function captureUsageAlert(info: UsageAlertInfo): Promise<void> {
  const d = dsn();
  if (!d) return;
  const day = new Date().toISOString().slice(0, 10);
  const message =
    info.kind === "reached"
      ? `${info.fn} hit its daily cap (${info.cap}). It answers "busy" until 05:30 IST.`
      : `${info.fn} is at 80% of its daily cap (${info.count} of ${info.cap}).`;
  const id = eventId();
  const event = {
    event_id: id,
    timestamp: Date.now() / 1000,
    platform: "javascript",
    level: info.kind === "reached" ? "error" : "warning",
    logger: "spend-caps",
    server_name: info.fn,
    environment: Deno.env.get("SENTRY_ENVIRONMENT") || "production",
    tags: { fn: info.fn, runtime: "supabase-edge", alert: `usage-${info.kind}` },
    message: { formatted: message },
    extra: { count: info.count, cap: info.cap, day },
    fingerprint: ["usage", info.fn, info.kind, day],
  };
  await postEvent(d, id, event);
}
