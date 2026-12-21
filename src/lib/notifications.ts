/** Notifications centre (P6.3): where each notification opens, what kind it is, and day grouping. */

export interface NotificationLike {
  type: string;
  link?: string | null;
  post_id?: string | null;
  actor_id?: string | null;
  created_at: string;
}

export type NotificationKind = "comment" | "mention" | "post" | "friend" | "trip" | "club" | "event" | "host" | "review" | "safety" | "other";

const KINDS: Record<string, NotificationKind> = {
  comment: "comment",
  "cost-sharing-reply": "comment",
  mention: "mention",
  "new-post": "post",
  "friend-request": "friend",
  "friend-accepted": "friend",
  "trip-join-request": "trip",
  "club-request": "club",
  "club-approved": "club",
  "club-event": "event",
  "event-changed": "event",
  "event-cancelled": "event",
  "convoy-live": "event",
  "festival-reminder": "event",
  host: "host",
  enquiry: "host",
  review: "review",
  "review-reply": "review",
  "report-actioned": "safety",
};

/** The title as shown: calm, no exclamation marks ("New friend request!" → "New friend request"). Old rows keep theirs in the database. */
export function notificationTitle(title: string | null | undefined): string {
  return (title ?? "").trim().replace(/\s*!+$/, "");
}

export function notificationKind(type: string): NotificationKind {
  return KINDS[type] ?? "other";
}

/** Only paths inside the app: "/x", never "//host", "/\host" or "https://…". */
export function isInternalPath(path: string | null | undefined): path is string {
  return typeof path === "string" && /^\/(?![/\\])/.test(path) && !/\s/.test(path);
}

/**
 * Where tapping a notification goes. A stored link wins; older rows get one
 * from their type, post or actor. Null when there's nowhere useful to go.
 */
export function notificationLink(n: NotificationLike): string | null {
  if (isInternalPath(n.link)) return n.link;
  if (n.post_id) return `/community/post/${n.post_id}`;
  switch (n.type) {
    case "friend-request":
      return "/me?tab=friends";
    case "friend-accepted":
      return n.actor_id ? `/user/${n.actor_id}` : "/me?tab=friends";
    case "host":
    case "enquiry":
    case "review":
      return "/host";
    default:
      return null;
  }
}

/** "just now", "5 min ago", "3 h ago", "2 d ago", then "4 Nov". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const mins = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  return days < 7 ? `${days} d ago` : new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export type DayGroup = "Today" | "Yesterday" | "This week" | "Earlier";

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function dayGroup(iso: string, now: Date = new Date()): DayGroup {
  const days = Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "This week";
  return "Earlier";
}

/** Newest-first items split into Today / Yesterday / This week / Earlier, keeping order and skipping empty groups. */
export function groupByDay<T extends { created_at: string }>(items: T[], now: Date = new Date()): { label: DayGroup; items: T[] }[] {
  const groups: { label: DayGroup; items: T[] }[] = [];
  for (const item of items) {
    const label = dayGroup(item.created_at, now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

/** "3 unread" / "All read". */
export function unreadLabel(count: number): string {
  return count > 0 ? `${count} unread` : "All read";
}

/** The URL parameter a push tap carries: the bell notification it came from. */
export const NOTIFICATION_ID_PARAM = "nid";

/**
 * Adds the notification id to an in-app path, before any #hash:
 * "/x?a=1#h" → "/x?a=1&nid=<id>#h". The page then marks it read
 * (useMarkReadFromPushLink). Mirrored in public/sw-push.js.
 */
export function withNotificationId(url: string, id: string): string {
  const hashAt = url.indexOf("#");
  const path = hashAt < 0 ? url : url.slice(0, hashAt);
  const hash = hashAt < 0 ? "" : url.slice(hashAt);
  return `${path}${path.includes("?") ? "&" : "?"}${NOTIFICATION_ID_PARAM}=${encodeURIComponent(id)}${hash}`;
}
