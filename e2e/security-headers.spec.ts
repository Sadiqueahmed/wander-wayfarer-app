/**
 * The site's security headers reach the browser (src/lib/security/headers.ts).
 * The preview server serves the same dist/_headers file Netlify does.
 */
import { test, expect } from "./fixtures";

test("pages carry the security headers and a CSP", async ({ page, api }) => {
  void api; // network fence on
  const res = await page.goto("/");
  const h = res!.headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["permissions-policy"]).toContain("geolocation=(self)");
  const csp = h["content-security-policy"] ?? h["content-security-policy-report-only"];
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("https://example.supabase.co");
  // Both inline scripts in index.html are allowed by hash, not 'unsafe-inline'.
  expect(csp?.match(/'sha256-/g)?.length).toBe(2);
});
