/**
 * App-only behaviour (P11.7), mounted inside the router. Renders only the pull-to-refresh spinner (P11.8 A2b).
 * - Android back button: closes sheets, goes back, then Home, then "again to exit".
 * - Status and navigation bar icons follow the app's light or dark theme.
 * - First launch while signed out opens the welcome screen once.
 * - Pull to refresh at the top of a screen (`PullToRefresh`).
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
import { welcomeSeen } from "@/lib/welcome";
import PullToRefresh from "@/components/app/PullToRefresh";

const BACK_DEBOUNCE_MS = 350;

const Shell = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, loading } = useAuth();
  const { theme } = useTheme();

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
    if (!loading && !user && pathname === "/" && !welcomeSeen()) navigate("/welcome", { replace: true });
  }, [loading, user, pathname, navigate]);

  return <PullToRefresh />;
};

export const NativeAppShell = () => (isNative() ? <Shell /> : null);

export default NativeAppShell;
