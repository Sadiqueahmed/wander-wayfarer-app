import { describe, expect, it } from "vitest";
import {
  contentSecurityPolicy,
  inlineScripts,
  netlifyHeadersFile,
  originOf,
  parseNetlifyHeadersFile,
  securityHeaders,
} from "./headers";

const directive = (csp: string, name: string) =>
  csp
    .split("; ")
    .find((d) => d.startsWith(`${name} `))
    ?.slice(name.length + 1)
    .split(" ") ?? [];

describe("originOf", () => {
  it("keeps the origin only, and drops a DSN's key", () => {
    expect(originOf("https://abc.supabase.co/rest/v1")).toBe("https://abc.supabase.co");
    expect(originOf("https://key123@o1.ingest.us.sentry.io/42")).toBe("https://o1.ingest.us.sentry.io");
  });
  it("ignores empty, relative and non-http values", () => {
    expect(originOf("")).toBeNull();
    expect(originOf(undefined)).toBeNull();
    expect(originOf("/tiles/ne.pmtiles")).toBeNull();
    expect(originOf("javascript:alert(1)")).toBeNull();
  });
});

describe("contentSecurityPolicy", () => {
  const env = {
    VITE_SUPABASE_URL: "https://abc.supabase.co",
    VITE_MAP_TILES_URL: "https://tiles.example.com/ne.pmtiles",
    VITE_SENTRY_DSN: "https://k@o1.ingest.sentry.io/2",
  };
  const csp = contentSecurityPolicy(env, ["sha256-AAA="]);

  it("lets the app reach its own services, including realtime", () => {
    const connect = directive(csp, "connect-src");
    expect(connect).toEqual(
      expect.arrayContaining([
        "https://abc.supabase.co",
        "wss://abc.supabase.co",
        "https://tiles.example.com",
        "https://o1.ingest.sentry.io",
        "https://api.mapbox.com",
      ]),
    );
  });

  it("runs only our scripts, the hashed inline ones, Google sign-in and Umami", () => {
    expect(directive(csp, "script-src")).toEqual([
      "'self'",
      "'sha256-AAA='",
      "https://accounts.google.com/gsi/client",
      "https://cloud.umami.is",
    ]);
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
  });

  it("follows a self-hosted Umami", () => {
    const own = contentSecurityPolicy({ VITE_UMAMI_SRC: "https://stats.example.com/u.js" }, []);
    expect(directive(own, "script-src")).toContain("https://stats.example.com");
    expect(own).not.toContain("cloud.umami.is");
  });

  it("blocks plugins, framing and base-tag tricks", () => {
    expect(directive(csp, "object-src")).toEqual(["'none'"]);
    expect(directive(csp, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(csp, "base-uri")).toEqual(["'self'"]);
  });

  it("leaves out unset services instead of writing 'null'", () => {
    const bare = contentSecurityPolicy({}, []);
    expect(bare).not.toContain("null");
    expect(bare).not.toContain("undefined");
  });
});

describe("the _headers file", () => {
  it("round-trips through the preview server's parser", () => {
    const headers = securityHeaders({ VITE_SUPABASE_URL: "https://abc.supabase.co" }, ["sha256-AAA="]);
    const file = netlifyHeadersFile(headers);
    expect(file).toMatch(/^# .*\n\/\*\n/);
    expect(parseNetlifyHeadersFile(file)).toEqual(headers);
  });
});

describe("inlineScripts", () => {
  it("finds inline scripts the browser runs, not external or JSON-LD ones", () => {
    const html = `<script>a()</script><script type="module" src="/x.js"></script>
      <script type="application/ld+json">{"a":1}</script><script type="module">b()</script>`;
    expect(inlineScripts(html)).toEqual(["a()", "b()"]);
  });
});
