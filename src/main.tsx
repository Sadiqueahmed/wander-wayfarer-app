import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.tsx'
import './index.css'
import ErrorBoundary from './components/ErrorBoundary'
import { initObservability } from './lib/observability'

// Register service worker with auto-update
registerSW({
  onNeedRefresh() {
    // Could show a toast here; auto-updates on next load
  },
  onOfflineReady() {
    console.log('[TripWeave] App is ready to work offline');
  },
});

// Web Vitals (CLS, FCP, INP, LCP, TTFB) — stored locally for the diagnostics panel
initObservability();

// Global JS error capture (non-React)
window.addEventListener('error', (e) => {
  console.error('[window.onerror]', e.error || e.message);
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('[unhandledrejection]', e.reason);
});

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
