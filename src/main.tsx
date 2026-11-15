import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.tsx'
import './index.css'
import ErrorBoundary from './components/ErrorBoundary'
import { initObservability, recordError } from './lib/observability'
import { initOfflineQueue } from './lib/offlineQueue'
import { isNative } from './lib/native/platform'

// Lets CSS tell the Android app from the website (P11.7).
if (isNative()) document.documentElement.classList.add('native')

// Register service worker with auto-update. Not in the Android app: its files
// ship inside the app already, and a cached copy could outlive an app update.
if (!isNative()) {
  registerSW({
    onNeedRefresh() {
      // Could show a toast here; auto-updates on next load
    },
    onOfflineReady() {
      // Nothing to show yet: the app works offline from here on.
    },
  });
}

// Web Vitals (CLS, FCP, INP, LCP, TTFB) — stored locally for the diagnostics panel
initObservability();
initOfflineQueue();

// Global JS error capture (non-React)
window.addEventListener('error', (e) => {
  console.error('[window.onerror]', e.error || e.message);
  recordError(e.message || String(e.error), e.error?.stack);
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('[unhandledrejection]', e.reason);
  recordError(String(e.reason?.message || e.reason), e.reason?.stack);
});

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
