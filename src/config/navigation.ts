/**
 * Navigation (P2.3) — one source for the desktop header, the mobile tabs
 * and the mobile menu. Labels are plain words (MASTERPLAN §2).
 */
import type { LucideIcon } from "lucide-react";
import { BedDouble, Compass, Home, Navigation, Route, Siren, UserCircle, Users } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Other paths that count as "inside" this item (for the active state). */
  match: string[];
}

export const EXPLORE: NavItem = {
  label: "Explore",
  href: "/explore",
  icon: Compass,
  match: ["/explore", "/cultures", "/festivals"],
};
export const PLAN: NavItem = { label: "Plan", href: "/plan", icon: Route, match: ["/plan", "/trips", "/offline", "/permits", "/rentals"] };
export const STAYS: NavItem = { label: "Stays", href: "/stays", icon: BedDouble, match: ["/stays", "/host"] };
export const COMMUNITY: NavItem = {
  label: "Community",
  href: "/community",
  icon: Users,
  // Stories (P6.6) belong to Community; old /guides links redirect to /stories.
  match: ["/community", "/stories", "/guides", "/messages", "/user"],
};
export const ROAD: NavItem = { label: "Road", href: "/road", icon: Siren, match: ["/road"] };
export const HOME: NavItem = { label: "Home", href: "/", icon: Home, match: [] };
export const ME: NavItem = { label: "Me", href: "/me", icon: UserCircle, match: ["/me", "/saved"] };

/** Desktop header, left to right. */
export const PRIMARY_NAV: NavItem[] = [EXPLORE, PLAN, STAYS, COMMUNITY, ROAD];

/** Mobile bottom tabs. Stays and Road live in the menu on phones. */
export const MOBILE_TABS: NavItem[] = [HOME, EXPLORE, PLAN, COMMUNITY, ME];

/**
 * Android app tabs (P11.7). The app is the riding companion, so Ride (the Road
 * page: live ride, Ride together, SOS, help points) gets a tab; Plan is a
 * button on Home instead. The website keeps MOBILE_TABS.
 */
export const RIDE: NavItem = { label: "Ride", href: "/road", icon: Navigation, match: ["/road"] };
export const APP_TABS: NavItem[] = [HOME, EXPLORE, RIDE, COMMUNITY, ME];

/** True when `pathname` is this item's page or one of its sub-pages. */
export function isNavActive(item: NavItem, pathname: string): boolean {
  if (item.href === "/") return pathname === "/";
  return item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
}

/** The app tab a screen belongs to, if any. */
export const appTabFor = (pathname: string): NavItem | undefined => APP_TABS.find((t) => isNavActive(t, pathname));

/** A tab's own screen (no back arrow in the app bar). */
export const isAppTabRoot = (pathname: string): boolean => APP_TABS.some((t) => t.href === pathname);

/** Short screen titles for the app bar. */
const APP_TITLES: Record<string, string> = {
  "/": "Ridgeloom",
  "/explore": "Explore",
  "/explore/add": "Add a place",
  "/road": "Ride",
  "/road/help/add": "Add a help point",
  "/road/help-nearby": "Riders who need help",
  "/road/conditions": "Road conditions",
  "/road/fuel-help": "Fuel, cash & help",
  "/road/before": "Before you ride",
  "/community": "Community",
  "/me": "Me",
  "/me/trips": "My trips",
  "/me/documents": "Permits & documents",
  "/me/garage": "Garage",
  "/me/saved": "Saved",
  "/me/settings": "Profile and account",
  "/me/profile": "Profile and account",
  "/me/notifications": "Notification settings",
  "/me/interests": "Interests",
  "/me/friends": "Friends",
  "/me/blocked": "Blocked",
  "/plan": "Plan a trip",
  "/stays": "Stays",
  "/rentals": "Rent a bike",
  "/festivals": "Festivals",
  "/cafes": "Cafes",
  "/cultures": "Tribes and cultures",
  "/permits": "Permits",
  "/stories": "Stories",
  "/stories/write": "Write a story",
  "/saved": "Saved",
  "/offline": "Offline trips",
  "/notifications": "Notifications",
  "/messages": "Messages",
  "/host": "Host dashboard",
  "/admin": "Review submissions",
  "/about": "About",
  "/feedback": "Send feedback",
  "/privacy": "Privacy",
  "/terms": "Terms",
  "/guidelines": "Community guidelines",
};

const TITLE_MAX = 32;

/**
 * The app bar title: a fixed one for known screens, otherwise the first part
 * of the page title ("Dzukou Valley — Ridgeloom" → "Dzukou Valley"), falling
 * back to the tab's name when that's missing or too long.
 */
export function appTitle(pathname: string, documentTitle = ""): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (APP_TITLES[path]) return APP_TITLES[path];
  const first = documentTitle.split(/\s[—|·–-]\s|:\s/)[0]?.trim() ?? "";
  if (first && first.length <= TITLE_MAX && first !== "Ridgeloom") return first;
  return appTabFor(path)?.label ?? "Ridgeloom";
}
