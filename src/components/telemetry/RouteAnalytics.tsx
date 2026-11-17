import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { trackPageview } from "@/lib/telemetry/analytics";

/** Counts a page view on every route change (P10.2). Renders nothing. */
export default function RouteAnalytics() {
  const { pathname } = useLocation();
  useEffect(() => {
    trackPageview();
  }, [pathname]);
  return null;
}
