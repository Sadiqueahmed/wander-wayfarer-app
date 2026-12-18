/**
 * Shared setup for the smoke tests (docs/e2e.md).
 *
 * Every test gets a network fence: a request either goes to the local preview
 * server, is answered by a mock, or is aborted. Nothing reaches Supabase,
 * Mapbox, Gemini or WhatsApp. Supabase calls nobody mocked get an empty answer
 * so unrelated page queries don't hang, and are listed in `api.unmocked` for
 * debugging.
 */
import { test as base, expect, type BrowserContext, type Page, type Request, type Route } from "@playwright/test";

export const SUPABASE = "https://example.supabase.co";
const AUTH_KEY = "sb-example-auth-token";

export const RIDER = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  aud: "authenticated",
  role: "authenticated",
  email: "rider@example.com",
  app_metadata: { provider: "email" },
  user_metadata: { full_name: "Test Rider" },
  created_at: "2026-01-01T00:00:00Z",
};

export type Call = { method: string; url: URL; body: unknown; headers: Record<string, string> };
type Reply = { status?: number; json?: unknown; headers?: Record<string, string> };
type Handler = (call: Call) => Reply | unknown | Promise<Reply | unknown>;

const isReply = (v: unknown): v is Reply =>
  !!v && typeof v === "object" && !Array.isArray(v) && ("status" in v || "json" in v);

function parseBody(req: Request): unknown {
  const raw = req.postData();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/** Mocks for one test. Register handlers before `page.goto`. */
export class Api {
  readonly calls: Call[] = [];
  readonly unmocked: string[] = [];
  private handlers: { method: string; match: (u: URL) => boolean; fn: Handler }[] = [];

  /** A PostgREST table: `/rest/v1/<table>`. */
  rest(method: string, table: string, fn: Handler) {
    this.on(method, (u) => u.origin === SUPABASE && u.pathname === `/rest/v1/${table}`, fn);
  }

  /** A Postgres function: `/rest/v1/rpc/<name>`. */
  rpc(name: string, fn: Handler) {
    this.on("POST", (u) => u.origin === SUPABASE && u.pathname === `/rest/v1/rpc/${name}`, fn);
  }

  /** An edge function: `/functions/v1/<name>`. */
  fn(name: string, fn: Handler) {
    this.on("POST", (u) => u.origin === SUPABASE && u.pathname === `/functions/v1/${name}`, fn);
  }

  /** An auth endpoint: `/auth/v1/<path>`. */
  auth(method: string, path: string, fn: Handler) {
    this.on(method, (u) => u.origin === SUPABASE && u.pathname === `/auth/v1/${path}`, fn);
  }

  on(method: string, match: (u: URL) => boolean, fn: Handler) {
    // Later registrations win, so a test can override a default.
    this.handlers.unshift({ method: method.toUpperCase(), match, fn });
  }

  /** Requests a test made to one table (or rpc/function path), for assertions. */
  sent(method: string, path: string): Call[] {
    return this.calls.filter((c) => c.method === method.toUpperCase() && c.url.pathname.endsWith(path));
  }

  async handle(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    const call: Call = { method: req.method(), url, body: parseBody(req), headers: req.headers() };

    if (url.origin === SUPABASE) {
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors() });
      this.calls.push(call);
      const h = this.handlers.find((x) => x.method === call.method && x.match(url));
      if (h) {
        const out = await h.fn(call);
        const reply: Reply = isReply(out) ? out : { json: out };
        return fulfillPostgrest(route, call, reply);
      }
      this.unmocked.push(`${call.method} ${url.pathname}${url.search}`);
      // Lists are empty, single rows are "not found", writes succeed quietly.
      if (call.method === "GET" && url.pathname.startsWith("/rest/v1/")) {
        return fulfillPostgrest(route, call, { json: [] });
      }
      return route.fulfill({ status: 200, json: {}, headers: cors() });
    }

    // Mapbox directions: a tiny straight route so the planner has a line to draw.
    if (url.hostname === "api.mapbox.com" && url.pathname.startsWith("/directions/")) {
      return route.fulfill({ json: DIRECTIONS, headers: cors() });
    }
    // Everything else off-site (tiles, fonts, styles, wa.me, analytics): blocked.
    return route.abort("blockedbyclient");
  }
}

function cors(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "*",
    "access-control-expose-headers": "content-range",
  };
}

/**
 * PostgREST answers a `.single()`/`.maybeSingle()` request (Accept contains
 * vnd.pgrst.object) with one object, and everything else with an array.
 */
function fulfillPostgrest(route: Route, call: Call, reply: Reply) {
  const status = reply.status ?? 200;
  let json = reply.json;
  const wantsObject = (call.headers["accept"] ?? "").includes("vnd.pgrst.object");
  const isRest = call.url.pathname.startsWith("/rest/v1/") && !call.url.pathname.startsWith("/rest/v1/rpc/");
  if (isRest && status < 300) {
    if (wantsObject && Array.isArray(json)) {
      if (json.length === 0) {
        // .maybeSingle() turns this into `null`; .single() into an error.
        return route.fulfill({
          status: 406,
          json: { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: "The result contains 0 rows", hint: null },
          headers: cors(),
        });
      }
      json = json[0];
    } else if (!wantsObject && json !== null && json !== undefined && !Array.isArray(json)) {
      json = [json];
    }
  }
  return route.fulfill({
    status,
    body: json === undefined ? "" : JSON.stringify(json),
    headers: { "content-type": "application/json", ...cors(), ...reply.headers },
  });
}

const DIRECTIONS = {
  code: "Ok",
  routes: [
    {
      distance: 120000,
      duration: 14400,
      weight: 14400,
      weight_name: "auto",
      geometry: { type: "LineString", coordinates: [[92.79, 26.63], [92.3, 27.1], [91.86, 27.59]] },
      legs: [{ distance: 120000, duration: 14400, summary: "", steps: [], weight: 14400 }],
    },
  ],
  waypoints: [],
};

/** Put a signed-in rider into the browser before any page script runs. */
export async function signIn(context: BrowserContext, api: Api, user = RIDER) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const jwt = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, role: "authenticated", email: user.email, exp: 4102444800 })}.sig`;
  const session = { access_token: jwt, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: 4102444800, user };
  await context.addInitScript(([k, v]) => window.localStorage.setItem(k, v), [AUTH_KEY, JSON.stringify(session)] as const);
  api.auth("GET", "user", () => user);
  api.rest("GET", "profiles", () => [
    { id: user.id, user_id: user.id, full_name: user.user_metadata.full_name, username: "testrider", avatar_url: null, created_at: user.created_at },
  ]);
}

/** Text of known, harmless headless noise. Keep this list short. */
const IGNORED_ERRORS = [/WebGL/i, /Failed to initialize WebGL/i];

type Fixtures = { api: Api; pageErrors: string[]; cspViolations: string[] };

export const test = base.extend<Fixtures>({
  api: async ({ context }, use) => {
    const api = new Api();
    await context.route(/^https?:\/\/(?!localhost:4173\/)/, (r) => api.handle(r));
    // Realtime and anything else over websockets: closed straight away.
    await context.routeWebSocket(/.*/, (ws) => ws.close());
    await use(api);
  },
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => {
        if (!IGNORED_ERRORS.some((re) => re.test(e.message))) errors.push(e.message);
      });
      await use(errors);
      expect(errors, "uncaught errors on the page").toEqual([]);
    },
    { auto: true },
  ],
  // The preview server sends the site's real CSP (dist/_headers). Anything it
  // would block (Report-Only included) fails the test: a new third-party host
  // must be added in src/lib/security/headers.ts first. A Permissions-Policy
  // feature the browser doesn't know fails it too.
  cspViolations: [
    async ({ page }, use) => {
      const violations: string[] = [];
      page.on("console", (msg) => {
        if (/Content Security Policy|Permissions-Policy/i.test(msg.text())) violations.push(msg.text());
      });
      await use(violations);
      expect(violations, "CSP violations").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** The toast region: both sonner and the Radix toaster render into the page. */
export function toast(page: Page, text: string | RegExp) {
  return page.getByText(text).first();
}

/**
 * "YYYY-MM-DD" in India time, the timezone the test browser runs in
 * (playwright.config timezoneId). Not the runner's local time: CI runs in
 * UTC, a day behind the browser between 00:00 and 05:30 IST.
 */
const istDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
export const localDate = (d: Date) => istDate.format(d);

/**
 * Run the page as the Android app (P11.8): Capacitor reports "android", so
 * isNative() is true and html gets `native`. Plugins have no native side here;
 * use it for layout and look, not for device features.
 */
export async function asApp(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { CapacitorCustomPlatform: unknown }).CapacitorCustomPlatform = { name: "android", plugins: {} };
  });
}
