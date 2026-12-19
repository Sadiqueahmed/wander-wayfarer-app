/**
 * Which bell notifications also go out as a push (web and app), and what the
 * push says and opens. Pure, so unit tests cover it (src/lib/__tests__).
 *
 * Everything a person would want to know about while Ridgeloom is closed is
 * pushed. "new-post" (someone you follow posted) stays in the bell only: one
 * busy rider would otherwise buzz all their followers' phones all day.
 */

export interface NotificationRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  post_id: string | null;
  actor_id: string | null;
}

export interface PushMessage {
  title: string;
  body: string;
  /** In-app path opened on tap. */
  url: string;
  /** Same tag replaces the older push instead of stacking (e.g. comments on one post). */
  tag: string;
  type: string;
}

/** Bell-only types: never pushed. */
export const BELL_ONLY = new Set(["new-post"]);

/** Only paths inside the app: "/x", never "//host", "/\host" or "https://…". */
const isInternalPath = (path: string | null | undefined): path is string =>
  typeof path === "string" && /^\/(?![/\\])/.test(path) && !/\s/.test(path);

/** Where the push opens. Mirrors notificationLink() in src/lib/notifications.ts. */
export function pushLink(n: Pick<NotificationRow, "type" | "link" | "post_id" | "actor_id">): string {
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
      return "/notifications";
  }
}

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** The push for a notification row, or null when this type isn't pushed. */
export function pushFor(n: NotificationRow): PushMessage | null {
  if (BELL_ONLY.has(n.type)) return null;
  // Calm: no "!" (rows from before the N1 title trigger still have them).
  const title = clip((n.title || "").trim().replace(/\s*!+$/, "") || "Ridgeloom", 80);
  const body = clip((n.body || "").trim(), 180);
  // Comments on one post replace each other; everything else stands alone.
  const tag = n.post_id && (n.type === "comment" || n.type === "cost-sharing-reply") ? `post-${n.post_id}` : `n-${n.id}`;
  return { title, body, url: pushLink(n), tag, type: n.type };
}
