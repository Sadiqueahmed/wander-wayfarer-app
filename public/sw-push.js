// Push notification handler for TripWeave PWA
// This file is injected into the service worker by vite-plugin-pwa

self.addEventListener("push", (event) => {
  if (!event.data) return;

  try {
    const payload = event.data.json();
    const title = payload.title || "⚡ SOS Alert";
    const options = {
      body: payload.body || "A biker nearby needs help!",
      icon: "/favicon.ico",
      badge: "/favicon.ico",
      vibrate: [200, 100, 200, 100, 200],
      tag: "sos-alert",
      renotify: true,
      requireInteraction: true,
      data: payload.data || {},
      actions: [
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

  const url = event.notification.data?.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      // Focus existing window or open new
      for (const client of clients) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
