import { useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

let cachedVapidKey: string | null = null;

async function getVapidPublicKey(): Promise<string | null> {
  if (cachedVapidKey) return cachedVapidKey;
  try {
    const { data, error } = await supabase.functions.invoke("vapid-public-key");
    if (error || !data?.publicKey) return null;
    cachedVapidKey = data.publicKey;
    return cachedVapidKey;
  } catch {
    return null;
  }
}

/** The browser can do web push (a service worker and PushManager). */
export const webPushSupported = (): boolean =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Location without a prompt: only when the rider already allowed it. */
async function quietLocation(maximumAge: number): Promise<{ lat: number; lng: number } | null> {
  if (!("geolocation" in navigator)) return null;
  try {
    const state = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
    if (state && state.state !== "granted") return null;
  } catch {
    // No Permissions API (older Safari): don't risk a prompt.
    return null;
  }
  return askLocation(maximumAge);
}

function askLocation(maximumAge: number): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { timeout: 10000, maximumAge },
    );
  });
}

/**
 * Saves this browser's push subscription for the signed-in rider. Never asks
 * for anything unless `ask` is true (the rider tapped "Turn on"). The rough
 * location lets SOS calls reach riders nearby.
 */
async function saveSubscription(ask: boolean): Promise<boolean> {
  if (!webPushSupported()) return false;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) return false;

    if (Notification.permission !== "granted") {
      if (!ask || Notification.permission === "denied") return false;
      if ((await Notification.requestPermission()) !== "granted") return false;
    }

    const vapidKey = await getVapidPublicKey();
    if (!vapidKey) {
      console.warn("[Push] VAPID public key not available");
      return false;
    }
    const registration = await navigator.serviceWorker.ready;
    const sub =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey).buffer as ArrayBuffer,
      }));

    const subJson = sub.toJSON();
    if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) return false;

    // Asked once, right after the rider turned notifications on; otherwise only if already allowed.
    const where = ask ? await askLocation(300000) : await quietLocation(300000);

    const { error } = await supabase.from("push_subscriptions" as any).upsert(
      {
        user_id: user.id,
        endpoint: subJson.endpoint,
        p256dh: subJson.keys.p256dh,
        auth: subJson.keys.auth,
        ...(where ? { lat: where.lat, lng: where.lng } : {}),
        updated_at: new Date().toISOString(),
      } as any,
      { onConflict: "user_id,endpoint" },
    );
    if (error) {
      console.error("[Push] Failed to save subscription:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[Push] Subscription error:", err);
    return false;
  }
}

/** The "Turn on" button: asks for permission, then saves the subscription. True when on. */
export const enableWebPush = (): Promise<boolean> => saveSubscription(true);

/**
 * At app start: keeps an existing subscription fresh, without asking for
 * anything (R1.12: we never prompt on page load). Riders turn push on from the
 * card in the bell or on the notifications page.
 */
export function usePushSubscription() {
  const synced = useRef(false);

  const sync = useCallback(async () => {
    if (synced.current || !webPushSupported() || Notification.permission !== "granted") return;
    synced.current = await saveSubscription(false);
  }, []);

  const updateLocation = useCallback(async () => {
    if (!webPushSupported() || Notification.permission !== "granted") return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;
    const where = await quietLocation(60000);
    if (!where) return;
    await supabase
      .from("push_subscriptions" as any)
      .update({ lat: where.lat, lng: where.lng, updated_at: new Date().toISOString() } as any)
      .eq("user_id", session.user.id);
  }, []);

  useEffect(() => {
    sync();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") sync();
      if (event === "SIGNED_OUT") synced.current = false;
    });
    const interval = setInterval(updateLocation, 15 * 60 * 1000);
    return () => {
      subscription.unsubscribe();
      clearInterval(interval);
    };
  }, [sync, updateLocation]);
}

/**
 * Trigger push notifications to nearby riders after SOS creation.
 * The server reads location, type and message from the caller's own
 * sos_requests row, so only its id is sent.
 */
export async function triggerSosPush(sosId: string) {
  try {
    const { error } = await supabase.functions.invoke("send-sos-push", {
      body: { sos_id: sosId },
    });

    if (error) {
      console.error("[SOS Push] Error:", error);
    }
  } catch (err) {
    console.error("[SOS Push] Failed:", err);
  }
}
