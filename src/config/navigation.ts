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
  // /northeast joins Explore in P3.1; until then it still counts as Explore.
  match: ["/explore", "/northeast"],
};
export const PLAN: NavItem = { label: "Plan", href: "/plan", icon: Route, match: ["/plan", "/offline"] };
export const STAYS: NavItem = { label: "Stays", href: "/stays", icon: BedDouble, match: ["/stays", "/vendor-dashboard"] };
export const COMMUNITY: NavItem = {
  label: "Community",
  href: "/community",
  icon: Users,
  // Guides become Stories inside Community in P6.6.
  match: ["/community", "/guides", "/messages", "/user"],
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
