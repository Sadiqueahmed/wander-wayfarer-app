/**
 * Pull to refresh in the app (P11.8 A2b). At the top of a screen, drag down and
 * let go: every query on the screen loads again, with a spinner under the app
 * bar. Not on maps, the planner, Ride Mode, open chats or inside sheets
 * (`pullAllowed`). Renders nothing on the website (mounted by NativeAppShell).
 */
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { overlayOpen } from "@/lib/native/backButton";
import { buzz } from "@/lib/native/haptics";
import { PULL_TRIGGER, isPullGesture, pullAllowed, pullDistance } from "@/lib/native/pullToRefresh";
import { cn } from "@/lib/utils";

const PullToRefresh = () => {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pullRef = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      if (busy.current || e.touches.length !== 1) return;
      const ok = pullAllowed({
        pathname: pathRef.current,
        scrollY: window.scrollY,
        overlayOpen: overlayOpen(),
        target: e.target instanceof Element ? e.target : null,
      });
      start.current = ok ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    };
    const onMove = (e: TouchEvent) => {
      if (!start.current) return;
      const dx = e.touches[0].clientX - start.current.x;
      const dy = e.touches[0].clientY - start.current.y;
      if (!isPullGesture(dx, dy) || window.scrollY > 0) {
        if (dy < 0 || Math.abs(dx) > Math.abs(dy)) start.current = null;
        pullRef.current = 0;
        setPull(0);
        return;
      }
      pullRef.current = pullDistance(dy);
      setPull(pullRef.current);
    };
    const onEnd = () => {
      const reached = pullRef.current >= PULL_TRIGGER;
      start.current = null;
      pullRef.current = 0;
      setPull(0);
      if (!reached) return;
      busy.current = true;
      setRefreshing(true);
      buzz("light");
      void queryClient.refetchQueries({ type: "active" }).finally(() => {
        busy.current = false;
        setRefreshing(false);
      });
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [queryClient]);

  const shown = refreshing || pull > 4;
  const offset = refreshing ? PULL_TRIGGER * 0.75 : pull * 0.75;
  return (
    <div
      aria-hidden={!refreshing}
      role="status"
      className={cn(
        "pointer-events-none fixed left-1/2 z-40 -ml-5 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-popover shadow-lg",
        shown ? "opacity-100" : "opacity-0",
        !pull && "transition-[transform,opacity] duration-200",
      )}
      style={{ top: "calc(3.5rem + env(safe-area-inset-top, 0px))", transform: `translateY(${offset - 8}px)` }}
      data-testid="pull-to-refresh"
    >
      <RefreshCw
        className={cn("h-5 w-5", pull >= PULL_TRIGGER || refreshing ? "text-primary" : "text-muted-foreground", refreshing && "animate-spin")}
        style={refreshing ? undefined : { transform: `rotate(${pull * 4}deg)` }}
        aria-hidden="true"
      />
      {refreshing && <span className="sr-only">Refreshing</span>}
    </div>
  );
};

export default PullToRefresh;
