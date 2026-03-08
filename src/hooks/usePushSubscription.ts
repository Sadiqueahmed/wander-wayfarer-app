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

export function usePushSubscription() {
  const subscribed = useRef(false);

  const subscribe = useCallback(async () => {
    if (subscribed.current) return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      console.log("[Push] Not supported in this browser");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const vapidKey = await getVapidPublicKey();
      if (!vapidKey) {
        console.log("[Push] VAPID public key not available");
        return;
      }

      const registration = await navigator.serviceWorker.ready;

      let sub = await registration.pushManager.getSubscription();
      if (!sub) {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          console.log("[Push] Permission denied");
          return;
        }

        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey).buffer as ArrayBuffer,
        });
      }

      const subJson = sub.toJSON();
      if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) return;

      // Get location
      let lat: number | null = null;
      let lng: number | null = null;

      if ("geolocation" in navigator) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              timeout: 10000,
              maximumAge: 300000,
            });
          });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
        } catch {
          // Location unavailable
        }
      }

      const { error } = await supabase.from("push_subscriptions" as any).upsert(
        {
          user_id: user.id,
          endpoint: subJson.endpoint,
          p256dh: subJson.keys.p256dh,
          auth: subJson.keys.auth,
          lat,
          lng,
          updated_at: new Date().toISOString(),
        } as any,
        { onConflict: "user_id,endpoint" }
      );

      if (error) {
        console.error("[Push] Failed to save subscription:", error);
      } else {
        subscribed.current = true;
        console.log("[Push] Subscribed successfully");
      }
    } catch (err) {
      console.error("[Push] Subscription error:", err);
    }
  }, []);

  const updateLocation = useCallback(async () => {
    if (!("geolocation" in navigator)) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 10000,
          maximumAge: 60000,
        });
      });

      await supabase
        .from("push_subscriptions" as any)
        .update({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          updated_at: new Date().toISOString(),
        } as any)
        .eq("user_id", user.id);
    } catch {
      // Silently ignore
    }
  }, []);

  useEffect(() => {
    subscribe();
    const interval = setInterval(updateLocation, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, [subscribe, updateLocation]);

  return { subscribe };
}

/**
 * Trigger push notifications to nearby bikers after SOS creation
 */
export async function triggerSosPush(params: {
  lat: number;
  lng: number;
  sos_type: string;
  message?: string;
}) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase.functions.invoke("send-sos-push", {
      body: {
        sos_lat: params.lat,
        sos_lng: params.lng,
        sos_type: params.sos_type,
        sos_user_id: user.id,
        sos_message: params.message,
        radius_km: 50,
      },
    });

    if (error) {
      console.error("[SOS Push] Error:", error);
    } else {
      console.log("[SOS Push] Result:", data);
    }
  } catch (err) {
    console.error("[SOS Push] Failed:", err);
  }
}
