/**
 * MobileBottomNav.tsx — Fixed Bottom Navigation Tab Bar
 * Native iOS/Android tab ergonomics in the thumb zone, auto-mounted on mobile viewports.
 *
 * Design: Frosted glass panel (#FAF7F2 overlay), espresso icons (#14120F),
 * amber-gold active indicator (#D97706), Safe Area inset padding via pb-safe.
 * Auto-hides on full-screen interactive modes (/plan map, auth pages).
 */

import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Compass,
  Map,
  Route,
  Flame,
  UserCircle,
} from "lucide-react";

/* ─── Routes where the bottom nav should be hidden ─── */
const HIDDEN_ROUTES = ["/auth", "/reset-password"];

/* Auto-hide if the path starts with any of these and we're in an interactive context */
const FULL_SCREEN_PREFIXES = ["/plan"];

interface NavTab {
  key: string;
  label: string;
  icon: React.ElementType;
  path: string;
  /** Paths that should highlight this tab as active */
  matchPaths: string[];
}

const TABS: NavTab[] = [
  {
    key: "home",
    label: "Home",
    icon: Compass,
    path: "/",
    matchPaths: ["/"],
  },
  {
    key: "explore",
    label: "Explore",
    icon: Map,
    path: "/northeast",
    matchPaths: ["/northeast", "/destinations", "/campendium", "/guides", "/stays"],
  },
  {
    key: "plan",
    label: "Plan",
    icon: Route,
    path: "/plan",
    matchPaths: ["/plan", "/ai-planner", "/offline"],
  },
  {
    key: "hearth",
    label: "Hearth",
    icon: Flame,
    path: "/community",
    matchPaths: ["/community"],
  },
  {
    key: "profile",
    label: "Profile",
    icon: UserCircle,
    path: "/profile",
    matchPaths: ["/profile", "/saved", "/messages"],
  },
];

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

export const MobileBottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname;

  // Decide whether the nav should be visible
  const shouldHide =
    HIDDEN_ROUTES.includes(pathname) ||
    FULL_SCREEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  const getActiveTab = (): string => {
    // Exact match for home
    if (pathname === "/") return "home";

    for (const tab of TABS) {
      if (tab.key === "home") continue;
      for (const mp of tab.matchPaths) {
        if (pathname === mp || pathname.startsWith(mp + "/")) {
          return tab.key;
        }
      }
    }
    return "home";
  };

  const activeTab = getActiveTab();

  return (
    <>
      {/* In-flow spacer the same height as the fixed bar, so page footers can scroll clear of it */}
      {!shouldHide && (
        <div aria-hidden="true" className="md:hidden h-[calc(3.5rem+max(env(safe-area-inset-bottom,0px),8px))]" />
      )}
    <AnimatePresence>
      {!shouldHide && (
        <motion.nav
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="fixed bottom-0 inset-x-0 z-50 md:hidden"
          role="navigation"
          aria-label="Mobile navigation"
        >
          {/* Frosted Glass Panel */}
          <div
            className="flex items-center justify-around px-2 pt-2 pb-safe"
            style={{
              background: "rgba(250, 247, 242, 0.92)",
              backdropFilter: "blur(20px) saturate(1.6)",
              WebkitBackdropFilter: "blur(20px) saturate(1.6)",
              borderTop: "1px solid rgba(20, 18, 15, 0.06)",
              boxShadow: "0 -4px 24px rgba(20, 18, 15, 0.05)",
              /* Ensure minimum padding when safe area is 0 */
              paddingBottom: "max(env(safe-area-inset-bottom, 0px), 8px)",
            }}
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              const Icon = tab.icon;

              return (
                <button
                  key={tab.key}
                  onClick={() => {
                    if (pathname !== tab.path) {
                      navigate(tab.path);
                    }
                  }}
                  className="relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-3 min-w-[56px] transition-all active:scale-95"
                  aria-label={tab.label}
                  aria-current={isActive ? "page" : undefined}
                >
                  {/* Active Indicator Dot */}
                  {isActive && (
                    <motion.div
                      layoutId="mobile-nav-active"
                      className="absolute -top-0.5 w-5 h-0.5 rounded-full"
                      style={{ background: "#D97706" }}
                      transition={{ duration: 0.3, ease: EASE }}
                    />
                  )}

                  <Icon
                    className="h-[22px] w-[22px] transition-colors duration-200"
                    style={{
                      color: isActive ? "#D97706" : "rgba(20, 18, 15, 0.35)",
                      strokeWidth: isActive ? 2.2 : 1.8,
                    }}
                  />

                  <span
                    className="text-[10px] font-semibold leading-tight transition-colors duration-200"
                    style={{
                      color: isActive ? "#D97706" : "rgba(20, 18, 15, 0.4)",
                    }}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </motion.nav>
      )}
    </AnimatePresence>
    </>
  );
};

export default MobileBottomNav;
