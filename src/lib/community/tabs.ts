/** Community tabs (P6.1, Explorer Match P6.4): Feed · Rides & Trips · Explorer Match · Clubs · Stories, kept in `?tab=` so a tab can be linked. */
export const COMMUNITY_TABS = [
  { key: "feed", label: "Feed" },
  { key: "rides", label: "Rides & Trips" },
  { key: "match", label: "Explorer Match" },
  { key: "clubs", label: "Clubs" },
  { key: "stories", label: "Stories" },
] as const;

export type CommunityTab = (typeof COMMUNITY_TABS)[number]["key"];

export const DEFAULT_COMMUNITY_TAB: CommunityTab = "feed";

/** Reads `?tab=`; anything unknown or missing is the feed. */
export function readCommunityTab(value: string | null | undefined): CommunityTab {
  const v = (value ?? "").trim().toLowerCase();
  return COMMUNITY_TABS.some((t) => t.key === v) ? (v as CommunityTab) : DEFAULT_COMMUNITY_TAB;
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
