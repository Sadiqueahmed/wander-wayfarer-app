/**
 * Keeps the website on the latest version (R1.17). Registers the service
 * worker, looks for a new version every hour and whenever the page comes back
 * to the screen, and when one is ready: offers "Reload" and applies it by
 * itself on the next page change (not in Ride Mode). Renders nothing; does
 * nothing in the Android app, whose files ship inside the app.
 */
import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { registerSW } from "virtual:pwa-register";
import { createUpdateThrottle, safeToApplyUpdate, UPDATE_CHECK_EVERY_MS } from "@/lib/appUpdate";
import { isNative } from "@/lib/native/platform";

/** Set once a new version has downloaded; calling it reloads into it. */
let applyUpdate: (() => void) | null = null;
let started = false;

function start() {
  if (started || isNative() || !("serviceWorker" in navigator)) return;
  started = true;
  const shouldCheck = createUpdateThrottle();
  const updateSW = registerSW({
    onNeedRefresh() {
      applyUpdate = () => void updateSW(true);
      toast("A new version of Ridgeloom is ready", {
        description: "Reload to get it. It also switches over on your next page change.",
        duration: Infinity,
        action: { label: "Reload", onClick: () => applyUpdate?.() },
      });
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => {
        if (applyUpdate || !navigator.onLine || !shouldCheck(Date.now())) return;
        registration.update().catch(() => undefined);
      };
      setInterval(check, UPDATE_CHECK_EVERY_MS);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
      });
    },
  });
}

const AppUpdater = () => {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(start, []);

  useEffect(() => {
    const from = previous.current;
    previous.current = pathname;
    if (applyUpdate && safeToApplyUpdate(from, pathname)) applyUpdate();
  }, [pathname]);

  return null;
};

export default AppUpdater;
