import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { VitePWA } from "vite-plugin-pwa";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { execSync } from "child_process";
import { createHash } from "crypto";
import { existsSync, readFileSync, writeFileSync } from "fs";
import {
  inlineScripts,
  netlifyHeadersFile,
  parseNetlifyHeadersFile,
  securityHeaders,
  type HeaderEnv,
} from "./src/lib/security/headers.ts";

// Crash reports name the build by its git commit (P10.2). Netlify gives
// COMMIT_REF; locally (the Android build) it comes from git.
function gitCommit(): string {
  if (process.env.COMMIT_REF) return process.env.COMMIT_REF.slice(0, 12);
  try {
    return execSync("git rev-parse --short=12 HEAD").toString().trim();
  } catch {
    return "unknown";
  }
}
const RELEASE = gitCommit();

// Source maps go to Sentry only when its keys are set (Netlify builds), and are
// deleted from the output afterwards so they aren't published.
const uploadSourceMaps = !!(process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT);

// Writes dist/_headers (security headers and the CSP) after the build, and
// serves the same headers from `vite preview`, so the e2e tests run under them.
function securityHeadersPlugin(mode: string): Plugin {
  let outDir = "dist";
  return {
    name: "ridgeloom-security-headers",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const indexPath = path.join(outDir, "index.html");
      if (!existsSync(indexPath)) return;
      const hashes = inlineScripts(readFileSync(indexPath, "utf8")).map(
        (body) => `sha256-${createHash("sha256").update(body, "utf8").digest("base64")}`,
      );
      const env = loadEnv(mode, process.cwd(), "VITE_") as HeaderEnv;
      writeFileSync(path.join(outDir, "_headers"), netlifyHeadersFile(securityHeaders(env, hashes)));
    },
    configurePreviewServer(server) {
      const file = path.join(server.config.root, server.config.build.outDir, "_headers");
      if (!existsSync(file)) return;
      const headers = parseNetlifyHeadersFile(readFileSync(file, "utf8"));
      server.middlewares.use((_req, res, next) => {
        for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
        next();
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  define: {
    __APP_RELEASE__: JSON.stringify(RELEASE),
    __BUILD_CONTEXT__: JSON.stringify(process.env.CONTEXT || "local"),
  },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    securityHeadersPlugin(mode),
    VitePWA({
      // "prompt": a new version waits until AppUpdater applies it at a safe
      // moment (Reload, or the next page change), never mid-screen (R1.17).
      registerType: "prompt",
      includeAssets: ["favicon.ico", "icons/apple-touch-icon.png", "robots.txt"],
      manifest: {
        name: "Ridgeloom — Northeast India Travel Planner",
        short_name: "Ridgeloom",
        description: "Plan your Northeast India road trip: routes, permits, local homestays and road conditions. Works offline.",
        theme_color: "#FAF7F2",
        background_color: "#FAF7F2",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        lang: "en-IN",
        categories: ["travel", "navigation"],
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // mjs: MapLibre's worker (P11.4), so the offline map starts with no signal.
        globPatterns: ["**/*.{js,mjs,css,html,ico,png,svg,woff2}"],
        navigateFallbackDenylist: [/^\/~oauth/],
        importScripts: ["/sw-push.js"],
        runtimeCaching: [
          // Cache AI Planner API calls (itinerary generation)
          {
            urlPattern: /\/functions\/v1\/ai-itinerary/,
            handler: "NetworkFirst",
            options: {
              cacheName: "ai-itinerary-cache",
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 7 }, // 7 days
              cacheableResponse: { statuses: [0, 200] },
              networkTimeoutSeconds: 10,
            },
          },
          // Cache AI recommendations
          {
            urlPattern: /\/functions\/v1\/ai-recommend-destinations/,
            handler: "NetworkFirst",
            options: {
              cacheName: "ai-recommendations-cache",
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
              networkTimeoutSeconds: 10,
            },
          },
          // Cache AI budget breakdowns
          {
            urlPattern: /\/functions\/v1\/ai-budget-breakdown/,
            handler: "NetworkFirst",
            options: {
              cacheName: "ai-budget-cache",
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
              networkTimeoutSeconds: 10,
            },
          },
          // Cache Open-Meteo weather API for offline forecasts
          {
            urlPattern: /^https:\/\/api\.open-meteo\.com\//,
            handler: "NetworkFirst",
            options: {
              cacheName: "weather-forecast-cache",
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 6 }, // 6 hours
              cacheableResponse: { statuses: [0, 200] },
              networkTimeoutSeconds: 8,
            },
          },
          // Supabase REST + Realtime must NEVER serve cached responses —
          // they back live data. Only the static `destinations` catalog is
          // safe to cache briefly.
          {
            urlPattern: /\/rest\/v1\/destinations(\?|$)/,
            handler: "NetworkFirst",
            options: {
              cacheName: "supabase-destinations-cache",
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 }, // 1 day
              cacheableResponse: { statuses: [0, 200] },
              networkTimeoutSeconds: 8,
            },
          },
          {
            urlPattern: /\/(rest|realtime|auth|storage)\/v1\//,
            handler: "NetworkOnly",
          },
          // Offline map fonts and icons (P11.4): fetched when a map is saved, then always from the cache.
          {
            urlPattern: /\/map\/(fonts|sprites)\//,
            handler: "CacheFirst",
            options: {
              cacheName: "map-assets-cache",
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Self-hosted place/destination/festival photos (public/images/{places,destinations,festivals}) — cached on first view
          {
            urlPattern: /\/images\/(places|destinations|festivals)\/[^/]+\.webp$/,
            handler: "CacheFirst",
            options: {
              cacheName: "place-photo-cache",
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 }, // 30 days
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Cache Unsplash / external images
          {
            urlPattern: /^https:\/\/images\.unsplash\.com\//,
            handler: "CacheFirst",
            options: {
              cacheName: "unsplash-image-cache",
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 }, // 30 days
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Cache Google Fonts
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\//,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-cache",
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
    uploadSourceMaps &&
      sentryVitePlugin({
        org: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        authToken: process.env.SENTRY_AUTH_TOKEN,
        release: { name: RELEASE },
        sourcemaps: { filesToDeleteAfterUpload: ["./dist/**/*.map"] },
        telemetry: false,
      }),
  ].filter(Boolean),
  build: {
    // "hidden": maps are made for Sentry, and no file points browsers at them.
    sourcemap: uploadSourceMaps ? "hidden" : false,
    rolldownOptions: {
      // Production builds drop console.log/debug/info calls (warn and error stay).
      treeshake:
        mode === "production" ? { manualPureFunctions: ["console.log", "console.debug", "console.info"] } : undefined,
      output: {
        codeSplitting: {
          groups: [
            {
              // Long-lived vendor chunks: they change rarely, so browsers keep them
              // cached across app deploys. Mapbox stays in its own chunk and only
              // loads with the pages that show a map.
              debugName: "vendor",
              priority: 10,
              name(id: string) {
                if (!id.includes("node_modules")) return null;
                // react-dom/server is only used to draw map marker icons; keep it out of the up-front react chunk.
                if (/node_modules\/react-dom\/(server|cjs\/react-dom-server)/.test(id)) return null;
                if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id)) return "react";
                if (id.includes("node_modules/@supabase/")) return "supabase";
                if (/node_modules\/(framer-motion|motion-dom|motion-utils)\//.test(id)) return "motion";
                if (id.includes("node_modules/mapbox-gl/")) return "mapbox";
                // fflate is shared by pmtiles and jsPDF: on its own, so a PDF doesn't load the map.
                if (id.includes("node_modules/fflate/")) return "fflate";
                if (/node_modules\/(maplibre-gl|@maplibre|pmtiles|@protomaps)\//.test(id)) return "maplibre";
                return null;
              },
            },
            // Everything else the first page needs goes in one chunk. Without this,
            // Rolldown (Vite 8) makes ~65 tiny first-load files (one per icon),
            // which is slow on a weak mobile signal.
            { name: "app", tags: ["$initial"] },
          ],
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
}));
