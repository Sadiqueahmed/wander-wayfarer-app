/**
 * Navigation (P2.3) — one source for the desktop header, the mobile tabs
 * and the mobile menu. Labels are plain words (MASTERPLAN §2).
 */
import type { LucideIcon } from "lucide-react";
import { BedDouble, Compass, Home, Route, Siren, UserCircle, Users } from "lucide-react";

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
export const PLAN: NavItem = { label: "Plan", href: "/plan", icon: Route, match: ["/plan", "/offline", "/permits"] };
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

/** True when `pathname` is this item's page or one of its sub-pages. */
export function isNavActive(item: NavItem, pathname: string): boolean {
  if (item.href === "/") return pathname === "/";
  return item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
}
