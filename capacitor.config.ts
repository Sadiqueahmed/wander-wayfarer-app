import type { CapacitorConfig } from "@capacitor/cli";

/**
 * TripWeave native shell (iOS / Android) — wraps the Vite build in `dist/`.
 * Native permission strings for GPS, Camera, Network and Haptics are listed in
 * docs/mobile-capacitor.md and must be added after `npx cap add ios|android`.
 */
const config: CapacitorConfig = {
  appId: "com.tripweave.app",
  appName: "TripWeave",
  webDir: "dist",
  // Warm paper canvas, shown behind the WebView while it boots.
  backgroundColor: "#FAF7F2",
  ios: {
    // Safe areas are handled in CSS (.pt-safe / .pb-safe via env(safe-area-inset-*)),
    // so the WebView must extend edge to edge rather than being auto-inset.
    contentInset: "never",
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
