/**
 * Community tabs (redesign 2026-11-17): Feed · Rides · Clubs, kept in `?tab=` so a tab can be linked.
 * Explorer Match lives inside Rides now, and long-form stories at /stories; old links still land.
 */
export const COMMUNITY_TABS = [
  { key: "feed", label: "Feed" },
  { key: "rides", label: "Rides" },
  { key: "clubs", label: "Clubs" },
] as const;

export type CommunityTab = (typeof COMMUNITY_TABS)[number]["key"];

export const DEFAULT_COMMUNITY_TAB: CommunityTab = "feed";

const clean = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

/** True for the old Explorer Match tab: it opens Rides, which scrolls down to it. */
export const isLegacyMatchTab = (value: string | null | undefined) => clean(value) === "match";

/** Reads `?tab=`; the old "match" opens Rides, anything unknown or missing is the feed. */
export function readCommunityTab(value: string | null | undefined): CommunityTab {
  const v = clean(value);
  if (isLegacyMatchTab(v)) return "rides";
  return COMMUNITY_TABS.some((t) => t.key === v) ? (v as CommunityTab) : DEFAULT_COMMUNITY_TAB;
}

/** A path to send an old `?tab=` link to (e.g. `?tab=stories` → /stories), or null to stay. */
export function legacyCommunityRedirect(value: string | null | undefined): string | null {
  return clean(value) === "stories" ? "/stories" : null;
}

/** The query string for a tab: the feed has none, so /community stays clean. */
export function communityTabSearch(tab: CommunityTab, current: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(current);
  if (tab === DEFAULT_COMMUNITY_TAB) next.delete("tab");
  else next.set("tab", tab);
  return next;
}

export interface ClubRow {
  id: string;
  name: string;
  category: string;
  community_type: string;
  city: string | null;
  description: string | null;
  cover_image_url: string | null;
  member_count: number;
  is_private: boolean;
}

/** "1 member" / "12 members". */
export function memberLabel(count: number): string {
  const n = Math.max(0, Math.floor(count || 0));
  return `${n} ${n === 1 ? "member" : "members"}`;
}

/** Short line under a club's name, e.g. "Biker club · Guwahati". Skips blanks. */
export function clubMeta(club: Pick<ClubRow, "category" | "community_type" | "city">): string {
  const kind = (club.community_type || club.category || "").trim();
  const nice = kind ? kind.charAt(0).toUpperCase() + kind.slice(1).replace(/[_-]+/g, " ") : "";
  return [nice, club.city?.trim()].filter(Boolean).join(" · ");
}
