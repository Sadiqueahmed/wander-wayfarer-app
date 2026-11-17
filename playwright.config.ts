import { defineConfig } from "@playwright/test";

/**
 * Smoke tests for the five core flows (P10.4). See docs/e2e.md.
 *
 * They run against a production build served by `vite preview`, with every
 * network call mocked in e2e/fixtures.ts: nothing reaches Supabase, Mapbox or
 * Gemini. The build gets placeholder keys (the same ones CI's Build step uses),
 * so a local `.env` with real keys is never baked into the test build.
 */
const PORT = 4173;
const CI = !!process.env.CI;
// CI reuses the `dist` its Build step just made; locally we build into a
// separate folder so the real `dist` (used for app syncs) isn't overwritten.
const OUT_DIR = CI ? "dist" : ".e2e-dist";

export const E2E_ENV = {
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "ci-placeholder",
  VITE_SUPABASE_PROJECT_ID: "example",
  VITE_MAPBOX_TOKEN: "pk.ci-placeholder",
  VITE_MAP_TILES_URL: "",
  VITE_SENTRY_DSN: "",
  VITE_UMAMI_WEBSITE_ID: "",
};

const serve = `npx vite preview --port ${PORT} --strictPort --outDir ${OUT_DIR}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: "chromium",
    // The app's Workbox worker answers some API calls itself; that would hide
    // them from the mocks.
    serviceWorkers: "block",
    permissions: ["geolocation"],
    geolocation: { latitude: 27.586, longitude: 91.859 }, // Tawang
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
    trace: "on-first-retry",
  },
  projects: [
    { name: "phone", use: { viewport: { width: 384, height: 832 }, isMobile: true, hasTouch: true } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: CI ? serve : `npx vite build --outDir ${OUT_DIR} && ${serve}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: E2E_ENV,
  },
});
