// Localhost only: ?sample-cafes=1 previews the cafe screens (src/dev/sampleCafes.ts).
// First import, so it's in place before the Supabase client is created.
import './dev/boot'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import ErrorBoundary from './components/ErrorBoundary'
import { initObservability, recordError } from './lib/observability'
import { initOfflineQueue } from './lib/offlineQueue'
import { isNative } from './lib/native/platform'
import { initSentry, reportEarlyError } from './lib/telemetry/sentry'
import { initAnalytics } from './lib/telemetry/analytics'

// Lets CSS tell the Android app from the website (P11.7).
if (isNative()) {
  document.documentElement.classList.add('native')
  // The app's own fonts (P11.8), bundled so they work offline.
  void import('./styles/app-fonts.css')
}

// The service worker (website only) is registered and kept up to date by
// components/AppUpdater.tsx.

// Web Vitals (CLS, FCP, INP, LCP, TTFB) — stored locally for the diagnostics panel
initObservability();
initOfflineQueue();

// Crash reports and privacy-friendly analytics (P10.2); both off without their keys.
initSentry();
initAnalytics();

// Global JS error capture (non-React)
window.addEventListener('error', (e) => {
  console.error('[window.onerror]', e.error || e.message);
  recordError(e.message || String(e.error), e.error?.stack);
  reportEarlyError(e.error || e.message);
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('[unhandledrejection]', e.reason);
  recordError(String(e.reason?.message || e.reason), e.reason?.stack);
  reportEarlyError(e.reason);
});

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
