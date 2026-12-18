/**
 * Mobile bottom tabs (P2.3): Home · Explore · Plan · Community · Me.
 * In the Android app: the v2 tab bar (`AppTabBar`, P11.8 A2a), always shown.
 * Shown below 768px. Hidden on auth screens, the full-screen planner and Ride Mode.
 */
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { APP_TABS, MOBILE_TABS, isNavActive } from "@/config/navigation";
import { isNative } from "@/lib/native/platform";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useMyProfile } from "@/hooks/useMyProfile";
import { inOpenChat } from "@/lib/messages";
import AppTabBar from "@/components/app/AppTabBar";

const HIDDEN_ROUTES = ["/auth", "/reset-password", "/welcome"];
const FULL_SCREEN_PREFIXES = ["/plan", "/road/ride", "/ride/join", "/watch/"];

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const TABS = isNative() ? APP_TABS : MOBILE_TABS;
/** The website hides the tabs on wide screens (the header has the links); the app never does. */
const WIDE = isNative() ? "" : "md:hidden";
/** Solid everywhere: in the WebView the blur is weak (P11.7), and on phone browsers scrolled text still bled through at 95% (R1.30b). */
const BAR = "bg-background";

export const MobileBottomNav = () => {
  const { pathname, search } = useLocation();
  const hidden =
    HIDDEN_ROUTES.includes(pathname) ||
    FULL_SCREEN_PREFIXES.some((p) => pathname.startsWith(p)) ||
    inOpenChat(pathname, search);
  const activeKey = TABS.find((t) => isNavActive(t, pathname))?.href;
  const { user, profile, initial } = useMyProfile();

  if (isNative()) return <AppTabBar hidden={hidden} />;

  return (
    <>
      {/* In-flow spacer the height of the bar, so page footers scroll clear of it */}
      {!hidden && <div aria-hidden="true" className={cn("h-[calc(3.5rem+max(env(safe-area-inset-bottom,0px),8px))]", WIDE)} />}
      <AnimatePresence>
        {!hidden && (
          <motion.nav
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className={cn("fixed inset-x-0 bottom-0 z-50", WIDE)}
            aria-label="Main"
          >
            <ul className={cn("flex items-stretch justify-around border-t border-border px-1 pt-1.5 pb-[max(env(safe-area-inset-bottom,0px),8px)] shadow-[0_-4px_24px_hsl(var(--espresso)/0.05)]", BAR)}>
              {TABS.map((tab) => {
                const active = activeKey === tab.href;
                const Icon = tab.icon;
                return (
                  <li key={tab.href} className="flex-1">
                    <Link
                      to={tab.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg py-1 transition-colors active:scale-95",
                        active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="mobile-nav-active"
                          className="absolute -top-1.5 h-0.5 w-6 rounded-full bg-primary"
                          transition={{ duration: 0.3, ease: EASE }}
                          aria-hidden="true"
                        />
                      )}
                      {tab.href === "/me" && user ? (
                        // Signed in, "Me" shows your photo: the app's one profile entry.
                        <Avatar className={cn("h-[22px] w-[22px] ring-2", active ? "ring-primary" : "ring-transparent")} aria-hidden="true">
                          <AvatarImage src={profile?.avatar_url ?? undefined} alt="" />
                          <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">{initial}</AvatarFallback>
                        </Avatar>
                      ) : (
                        <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                      )}
                      <span className="text-xs font-semibold leading-tight">{tab.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
};

export default MobileBottomNav;
