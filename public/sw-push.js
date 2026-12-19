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

  let payload;
  try {
    payload = event.data.json();
  } catch (err) {
    console.error("[SW] Push parse error:", err);
    return;
  }

  const data = payload.data || {};
  const isSos = data.type === "sos" || (payload.title || "").includes("SOS");

  if (isSos) {
    event.waitUntil(
      self.registration.showNotification(payload.title || "⚡ SOS Alert", {
        body: payload.body || "A biker nearby needs help!",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        vibrate: SOS_VIBRATE,
        tag: "sos-alert-urgent",
        renotify: true,
        requireInteraction: true, // SOS stays until dismissed
        silent: false, // Allow the system notification sound to play
        data: { ...data, isSos: true },
        actions: [
          { action: "respond", title: "🏍️ Respond" },
          { action: "open", title: "View on Map" },
          { action: "dismiss", title: "Dismiss" },
        ],
      }),
    );
    return;
  }

  // Everything else (replies, joins, club events, convoys): a plain notification
  // that opens where the bell would. If Ridgeloom is open and in front, the
  // bell already shows it live, so don't buzz the phone as well.
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const inFront = clients.some((c) => c.visibilityState === "visible" && c.focused);
      if (inFront) return undefined;
      return self.registration.showNotification(payload.title || "Ridgeloom", {
        body: payload.body || "",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag: payload.tag || undefined,
        // Quiet hours (N1): it arrives, without sound or buzz.
        renotify: !!payload.tag && !payload.silent,
        silent: !!payload.silent,
        vibrate: payload.silent ? undefined : [120, 60, 120],
        data: { ...data, isSos: false },
      });
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "dismiss") return;

  // SOS pushes open the live list on /road (P7.1). Older pushes carry "/plan".
  const data = event.notification.data || {};
  const base = data.type === "sos" ? "/road#help-nearby" : typeof data.url === "string" && /^\/(?![/\\])/.test(data.url) ? data.url : "/notifications";
  // The page marks that bell notification read on arrival (`nid`), so the
  // bell count drops as soon as the push is opened.
  const url = typeof data.id === "string" ? withNotificationId(base, data.id) : base;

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

/** "/x?a=1#h" + id → "/x?a=1&nid=id#h". Mirrors withNotificationId() in src/lib/notifications.ts. */
function withNotificationId(url, id) {
  const hashAt = url.indexOf("#");
  const path = hashAt < 0 ? url : url.slice(0, hashAt);
  const hash = hashAt < 0 ? "" : url.slice(hashAt);
  return `${path}${path.includes("?") ? "&" : "?"}nid=${encodeURIComponent(id)}${hash}`;
}
