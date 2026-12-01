/**
 * Security headers for the website (Netlify serves them from `dist/_headers`).
 *
 * The build writes that file (vite.config.ts, `securityHeadersPlugin`), because
 * the CSP depends on build-time values: the Supabase project, the map tiles
 * host, the Sentry and Umami hosts, and the hashes of index.html's two inline
 * scripts. `vite preview` serves the same file, so the e2e tests run under it
 * and fail on any CSP violation (e2e/fixtures.ts).
 *
 * The Android app loads its files locally (Capacitor), so none of this applies
 * there.
 */

/**
 * The CSP shipped as Report-Only first (R1.22). The owner's console check on
 * 2026-12-01 (signed in, maps, planner, Ride Together, Community, profile,
 * stays) showed no violations, so it is enforced now. Set back to true only
 * to debug a new third-party host; add hosts in contentSecurityPolicy().
 */
export const CSP_REPORT_ONLY = false;

export interface HeaderEnv {
  VITE_SUPABASE_URL?: string;
  VITE_MAP_TILES_URL?: string;
  VITE_SENTRY_DSN?: string;
  VITE_UMAMI_SRC?: string;
}

/** "https://a.b/c?d" → "https://a.b"; anything that isn't an http(s) URL → null. */
export function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null;
  } catch {
    return null;
  }
}

const UMAMI_DEFAULT_SRC = "https://cloud.umami.is/script.js";
// Google Identity Services: its script, the button's iframe and its styles.
const GSI = "https://accounts.google.com/gsi/";

export function contentSecurityPolicy(env: HeaderEnv, inlineScriptHashes: string[]): string {
  const supabase = originOf(env.VITE_SUPABASE_URL);
  const supabaseWs = supabase?.replace(/^http/, "ws") ?? null;
  const tiles = originOf(env.VITE_MAP_TILES_URL);
  // The DSN carries a key before the host ("https://key@o1.ingest.sentry.io/2"); origin drops it.
  const sentry = originOf(env.VITE_SENTRY_DSN);
  const umamiSrc = env.VITE_UMAMI_SRC?.trim() || UMAMI_DEFAULT_SRC;
  const umami = originOf(umamiSrc);
  // Umami Cloud's script sends its counts to a separate gateway.
  const umamiApi = umami === "https://cloud.umami.is" ? "https://api-gateway.umami.dev" : null;

  const list = (...items: (string | null | undefined)[]) =>
    [...new Set(items.filter((s): s is string => !!s))].join(" ");

  const directives: Record<string, string> = {
    "default-src": "'self'",
    "script-src": list("'self'", ...inlineScriptHashes.map((h) => `'${h}'`), `${GSI}client`, umami),
    // 'unsafe-inline' for styles: React style props, Radix and the map libraries set inline styles.
    "style-src": list("'self'", "'unsafe-inline'", "https://fonts.googleapis.com", `${GSI}style`),
    "font-src": list("'self'", "data:", "https://fonts.gstatic.com"),
    // Photos come from many hosts (Storage, Commons, Unsplash, avatars); images can't run code.
    "img-src": list("'self'", "data:", "blob:", "https:"),
    "media-src": list("'self'", "blob:", supabase),
    "connect-src": list(
      "'self'",
      supabase,
      supabaseWs,
      "https://api.mapbox.com",
      "https://events.mapbox.com",
      tiles,
      "https://api.open-meteo.com",
      "https://overpass-api.de",
      "https://maps.mail.ru",
      GSI,
      sentry,
      umami,
      umamiApi,
      // The service worker re-fetches these to cache them (vite.config.ts runtimeCaching).
      "https://fonts.googleapis.com",
      "https://fonts.gstatic.com",
      "https://images.unsplash.com",
    ),
    // Mapbox GL runs its worker from a blob; MapLibre's comes from our own files.
    "worker-src": list("'self'", "blob:"),
    "child-src": list("'self'", "blob:"),
    "frame-src": GSI,
    "frame-ancestors": "'none'",
    "object-src": "'none'",
    "base-uri": "'self'",
    "form-action": "'self'",
    "manifest-src": "'self'",
  };
  return Object.entries(directives)
    .map(([k, v]) => `${k} ${v}`)
    .join("; ");
}

export function securityHeaders(env: HeaderEnv, inlineScriptHashes: string[]): Record<string, string> {
  return {
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    // frame-ancestors is ignored while the CSP is Report-Only; this one blocks framing now.
    "X-Frame-Options": "DENY",
    // Share and watch links carry tokens in the path: other sites get our origin only.
    "Referrer-Policy": "strict-origin-when-cross-origin",
    // Location for Ride Together, SOS and the planner; nothing else is used.
    "Permissions-Policy": "geolocation=(self), camera=(), microphone=(), payment=(), usb=()",
    // Google sign-in may open a popup that has to talk back to the page.
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    [CSP_REPORT_ONLY ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy"]: contentSecurityPolicy(
      env,
      inlineScriptHashes,
    ),
  };
}

/** Netlify's `_headers` format: every path gets the same set. */
export function netlifyHeadersFile(headers: Record<string, string>): string {
  const lines = Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`);
  return `# Written by the build (src/lib/security/headers.ts). Don't edit dist/_headers by hand.\n/*\n${lines.join("\n")}\n`;
}

/** Reads a `_headers` file written by netlifyHeadersFile back into a map (for `vite preview`). */
export function parseNetlifyHeadersFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = /^\s+([A-Za-z-]+):\s*(.+)$/.exec(line);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

/**
 * The bodies of index.html's inline <script>s that the browser runs (no src,
 * no JSON-LD type), so the CSP can allow exactly them by hash.
 */
export function inlineScripts(html: string): string[] {
  const out: string[] = [];
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const attrs = m[1] ?? "";
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1]?.toLowerCase();
    if (type && type !== "module" && type !== "text/javascript") continue;
    out.push(m[2]);
  }
  return out;
}
