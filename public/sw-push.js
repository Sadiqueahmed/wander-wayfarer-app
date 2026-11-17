// Push notification handler for Ridgeloom PWA
// This file is injected into the service worker by vite-plugin-pwa

// Urgent SOS vibration: three rapid bursts, pause, three rapid bursts (SOS morse pattern)
const SOS_VIBRATE = [
  100, 50, 100, 50, 100,   // S: three short
  200,                       // pause
  300, 100, 300, 100, 300,  // O: three long
  200,                       // pause
  100, 50, 100, 50, 100,   // S: three short
];

self.addEventListener("push", (event) => {
  if (!event.data) return;

  try {
    const payload = event.data.json();
    const isSos = payload.data?.type === "sos" || (payload.title || "").includes("SOS");
    const title = payload.title || "⚡ SOS Alert";
    const options = {
      body: payload.body || "A biker nearby needs help!",
      icon: "/favicon.ico",
      badge: "/favicon.ico",
      vibrate: isSos ? SOS_VIBRATE : [200, 100, 200],
      tag: isSos ? "sos-alert-urgent" : "sos-alert",
      renotify: true,
      requireInteraction: isSos, // SOS stays until dismissed
      urgency: "high",
      silent: false, // Allow the system notification sound to play
      data: { ...(payload.data || {}), isSos },
      actions: isSos
        ? [
            { action: "respond", title: "🏍️ Respond" },
            { action: "open", title: "View on Map" },
            { action: "dismiss", title: "Dismiss" },
          ]
        : [
            { action: "open", title: "View on Map" },
            { action: "dismiss", title: "Dismiss" },
          ],
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch (err) {
    console.error("[SW] Push parse error:", err);
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "dismiss") return;

  // SOS pushes open the live list on /road (P7.1). Older pushes carry "/plan".
  const data = event.notification.data || {};
  const url = data.type === "sos" ? "/road#help-nearby" : data.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      for (const client of clients) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          // An open tab is taken to the alert, not just focused where it was.
          if ("navigate" in client) {
            try { await client.navigate(url); } catch { /* uncontrolled tab: focus only */ }
          }
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
