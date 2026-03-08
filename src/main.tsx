import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.tsx'
import './index.css'

// Register service worker with auto-update
registerSW({
  onNeedRefresh() {
    // Could show a toast here; auto-updates on next load
  },
  onOfflineReady() {
    console.log('[TripWeave] App is ready to work offline');
  },
});

createRoot(document.getElementById("root")!).render(<App />);
