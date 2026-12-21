/**
 * App-only behaviour (P11.7), mounted inside the router. Renders only the pull-to-refresh spinner (P11.8 A2b).
 * - Android back button: closes sheets, goes back, then Home, then "again to exit".
 * - Status and navigation bar icons follow the app's light or dark theme.
 * - Signed out, every screen but sign-in, legal and emergency numbers opens the launch screen (B1b).
 * - Pull to refresh at the top of a screen (`PullToRefresh`).
 * - Opened on Home during a live ride, it goes straight to Ride Mode (RR13).
 */
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { App as CapApp } from "@capacitor/app";
import { SystemBars, SystemBarsStyle } from "@capacitor/core";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { isNative } from "@/lib/native/platform";
import { closeTopOverlay, decideBack, historyIndex, overlayOpen } from "@/lib/native/backButton";
import { isOpenSignedOut, welcomeUrl } from "@/lib/native/signInGate";
import { decideLaunch, readLiveRide } from "@/lib/native/launchRoute";
import { isOnline } from "@/lib/native/network";
import { useCurrentLiveRideId } from "@/hooks/useLiveRide";
import PullToRefresh from "@/components/app/PullToRefresh";

const BACK_DEBOUNCE_MS = 350;
/** How long the launch waits for the server before giving up on moving. */
const LAUNCH_WAIT_MS = 5000;
/** Once per app start: coming back to Home later must not bounce to Ride Mode. */
let launchDecided = false;

/**
 * RR13: opened on Home while in a live ride → Ride Mode. Only while the rider
 * is still on the first screen: a tap, a push or a deep link wins.
 */
function useLaunchToLiveRide() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading } = useAuth();
  const firstKey = useRef(location.key);
  const startedAt = useRef(Date.now());
  const current = useCurrentLiveRideId(launchDecided ? undefined : user?.id);

  useEffect(() => {
    if (launchDecided || loading) return;
    if (!user || location.key !== firstKey.current || Date.now() - startedAt.current > LAUNCH_WAIT_MS) {
      launchDecided = true;
      return;
    }
    const online = isOnline();
    const serverLiveId = current.isSuccess ? current.data : undefined;
    const to = decideLaunch({
      pathname: location.pathname,
      search: location.search,
      online,
      serverLiveId,
      mark: readLiveRide(),
      now: Date.now(),
    });
    // Online with no answer yet: wait for it (or for the timeout below).
    if (!to && online && serverLiveId === undefined && !current.isError) return;
    launchDecided = true;
    if (to) navigate(to, { replace: true });
  }, [loading, user, location, current.isSuccess, current.isError, current.data, navigate]);

  // A slow server never moves the rider after they've started looking around.
  useEffect(() => {
    const t = window.setTimeout(() => {
      launchDecided = true;
    }, LAUNCH_WAIT_MS);
    return () => window.clearTimeout(t);
  }, []);
}

const Shell = () => {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { user, loading } = useAuth();
  const { theme } = useTheme();
  useLaunchToLiveRide();

  // The listener is registered once and reads the latest route and navigate
  // through refs. Re-registering on every route change (navigate changes with
  // the route) briefly left two listeners alive, so one press closed a sheet
  // AND went back AND warned about exiting.
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const lastHomePress = useRef<number | null>(null);
  const lastBack = useRef(0);

  useEffect(() => {
    const sub = CapApp.addListener("backButton", () => {
      const now = Date.now();
      // One press is one action, even if the event arrives twice.
      if (now - lastBack.current < BACK_DEBOUNCE_MS) return;
      lastBack.current = now;
      const navigate = navigateRef.current;
      const action = decideBack({
        pathname: pathRef.current,
        overlayOpen: overlayOpen(),
        historyIndex: historyIndex(),
        lastHomePressAt: lastHomePress.current,
        now,
      });
      switch (action.type) {
        case "close-overlay":
          closeTopOverlay();
          break;
        case "history-back":
          navigate(-1);
          break;
        case "navigate":
          navigate(action.to, { replace: true });
          break;
        case "warn-exit":
          lastHomePress.current = now;
          toast("Press back again to exit", { duration: 2000 });
          break;
        case "exit":
          void CapApp.exitApp();
          break;
      }
    });
    return () => {
      void sub.then((s) => s.remove());
    };
  }, []);

  // Dark theme → light icons on the bars, and the other way round.
  useEffect(() => {
    void SystemBars.setStyle({ style: theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
  }, [theme]);

  useEffect(() => {
    if (!loading && !user && !isOpenSignedOut(pathname)) navigate(welcomeUrl(pathname, search), { replace: true });
  }, [loading, user, pathname, search, navigate]);

  return <PullToRefresh />;
};

export const NativeAppShell = () => (isNative() ? <Shell /> : null);

export default NativeAppShell;
