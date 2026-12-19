/**
 * The app's tab bar (P11.8 A2a, v2 mockup): Home · Explore · Ride · Community · Me.
 * The active tab gets an amber pill behind its icon (it slides between tabs) and
 * a bold label; Me shows your photo when signed in. A long press on Ride opens
 * SOS from any screen (the v2.1 rule), with a buzz you feel through a glove.
 *
 * R1.60 (owner's pick): only the active tab shows its name, under the pill;
 * the other four are icons, like Instagram, while you still see where you are.
 * Every tab keeps its name for screen readers (aria-label), and the name's line
 * is always reserved so the icons never jump when you switch.
 */
import { useRef, useState, type PointerEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { APP_TABS, RIDE, isNavActive } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { useAppChromeState } from "@/lib/native/appChrome";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useMyProfile } from "@/hooks/useMyProfile";
import { buzz } from "@/lib/native/haptics";
import { SosSheet, loadSosPanel } from "@/components/road/SosButton";

/** How long a press on Ride must last to open SOS. */
export const SOS_HOLD_MS = 600;

const SPRING = { type: "spring" as const, stiffness: 500, damping: 38 };

const AppTabBar = ({ hidden: routeHidden }: { hidden: boolean }) => {
  // A screen with its own bottom action bar (place and stay pages, P11.8 B3) hides the tabs.
  const chrome = useAppChromeState();
  const hidden = routeHidden || !!chrome.hideTabs;
  const { pathname } = useLocation();
  const { user, profile, initial } = useMyProfile();
  const activeKey = APP_TABS.find((t) => isNavActive(t, pathname))?.href;

  const [sosOpen, setSosOpen] = useState(false);
  const [sosShown, setSosShown] = useState(false);
  const holdTimer = useRef<number | null>(null);
  const held = useRef(false);

  const cancelHold = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  const startHold = (e: PointerEvent) => {
    if (e.button !== 0) return;
    held.current = false;
    void loadSosPanel();
    cancelHold();
    holdTimer.current = window.setTimeout(() => {
      held.current = true;
      holdTimer.current = null;
      buzz("alert");
      setSosShown(true);
      setSosOpen(true);
    }, SOS_HOLD_MS);
  };

  return (
    <>
      {!hidden && (
        <>
          {/* In-flow spacer the height of the bar, so page footers scroll clear of it */}
          <div aria-hidden="true" className="h-[calc(4.5rem+max(env(safe-area-inset-bottom,0px),8px))]" />
          <nav className="fixed inset-x-0 bottom-0 z-50" aria-label="Main">
            <ul className="flex items-stretch justify-around border-t border-border bg-background px-1 pt-2 pb-[max(env(safe-area-inset-bottom,0px),8px)]">
              {APP_TABS.map((tab) => {
                const active = activeKey === tab.href;
                const Icon = tab.icon;
                const ride = tab.href === RIDE.href;
                return (
                  <li key={tab.href} className="flex-1">
                    <Link
                      to={tab.href}
                      aria-current={active ? "page" : undefined}
                      aria-label={tab.label}
                      aria-description={ride ? "Press and hold for SOS" : undefined}
                      onClick={(e) => {
                        // The hold already opened SOS: don't also switch tabs.
                        if (ride && held.current) {
                          e.preventDefault();
                          held.current = false;
                        }
                      }}
                      onPointerDown={ride ? startHold : undefined}
                      onPointerUp={ride ? cancelHold : undefined}
                      onPointerLeave={ride ? cancelHold : undefined}
                      onPointerCancel={ride ? cancelHold : undefined}
                      // No link menu or text selection on a long press in the WebView.
                      onContextMenu={ride ? (e) => e.preventDefault() : undefined}
                      className="flex min-h-14 select-none flex-col items-center justify-center gap-1 [-webkit-touch-callout:none]"
                    >
                      <span className="relative flex h-8 w-16 items-center justify-center">
                        {active && (
                          <motion.span
                            layoutId="app-tab-pill"
                            className="absolute inset-0 rounded-full bg-primary"
                            transition={SPRING}
                            aria-hidden="true"
                          />
                        )}
                        {tab.href === "/me" && user ? (
                          // Signed in, "Me" shows your photo: the app's one profile entry.
                          <Avatar className="relative h-6 w-6" aria-hidden="true">
                            <AvatarImage src={profile?.avatar_url ?? undefined} alt="" />
                            {/* On the amber pill the circle goes dark, as in the mockup, so the initial still shows. */}
                            <AvatarFallback className={cn("text-xs font-bold text-primary", active ? "bg-background" : "bg-primary/20")}>
                              {initial}
                            </AvatarFallback>
                          </Avatar>
                        ) : (
                          <Icon
                            className={cn("relative h-[22px] w-[22px]", active ? "text-primary-foreground" : "text-muted-foreground")}
                            strokeWidth={active ? 2.2 : 1.8}
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <span className="flex h-4 items-center" aria-hidden="true" data-testid="tab-label">
                        {active && (
                          <motion.span
                            key={tab.href}
                            initial={{ opacity: 0, y: 2 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.15 }}
                            className="text-xs font-bold leading-none text-foreground"
                          >
                            {tab.label}
                          </motion.span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </>
      )}
      {sosShown && (
        <SosSheet
          open={sosOpen}
          onOpenChange={(o) => {
            setSosOpen(o);
            // Back from SOS: stay where you were.
            if (!o) held.current = false;
          }}
        />
      )}
    </>
  );
};

export default AppTabBar;
