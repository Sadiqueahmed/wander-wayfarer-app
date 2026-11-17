/**
 * Report, block and the moderation queue (P6.5).
 * The rules live in the database (20261112120000_report_block_moderation.sql);
 * this file holds the labels, the error wording and the queue grouping.
 */

export const REPORT_TARGETS = [
  "post",
  "comment",
  "user",
  "club",
  "event",
  "review",
  "place",
  "message",
  "story",
  "trip_message",
  "sos_message",
  "moment",
] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

export const REPORT_REASONS = ["spam", "harassment", "hate", "sexual", "violence", "scam", "false_info", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REASON_LABELS: Record<ReportReason, { label: string; hint: string }> = {
  spam: { label: "Spam", hint: "Ads, repeated posts, links to elsewhere" },
  harassment: { label: "Harassment or bullying", hint: "Targeting, threatening or shaming someone" },
  hate: { label: "Hate", hint: "Attacks on a tribe, religion, caste, gender or group" },
  sexual: { label: "Sexual content", hint: "Nudity, or unwanted sexual messages" },
  violence: { label: "Violence or threats", hint: "Threats, or encouraging harm" },
  scam: { label: "Scam or fraud", hint: "Fake stays, advance payments, stolen photos" },
  false_info: { label: "False or dangerous info", hint: "Wrong roads, fake places, unsafe advice" },
  other: { label: "Something else", hint: "Tell us below" },
};

/** "this post", "this person"… for dialog titles and buttons. */
export const TARGET_LABELS: Record<ReportTarget, string> = {
  post: "post",
  comment: "comment",
  user: "person",
  club: "club",
  event: "event",
  review: "review",
  place: "place",
  message: "message",
  story: "story",
  trip_message: "message",
  sos_message: "message",
  moment: "moment",
};

/**
 * What the database hides once this many different people have open reports
 * on it, until an admin decides (20261201120000_moderation_gaps.sql). Only
 * public content; people, clubs, events, places and chats wait for an admin.
 */
export const AUTO_HIDE_AFTER = 3;
export const AUTO_HIDE_TARGETS: readonly ReportTarget[] = ["post", "comment", "review", "story", "moment"];

/** Reported things only the people in the conversation could see. */
export const PRIVATE_TARGETS: readonly ReportTarget[] = ["message", "trip_message", "sos_message"];

export const DETAILS_MAX = 1000;

export interface ReportDraft {
  reason: ReportReason | null;
  details: string;
}

/** Null when the draft can be sent, otherwise what to fix. */
export function reportDraftError(d: ReportDraft): string | null {
  if (!d.reason) return "Choose a reason.";
  if (d.details.length > DETAILS_MAX) return `Keep it under ${DETAILS_MAX} characters.`;
  if (d.reason === "other" && !d.details.trim()) return "Tell us what's wrong.";
  return null;
}

/** Turns a database error from reporting into words for a person. */
export function reportErrorMessage(err: unknown): string {
  const e = (err ?? {}) as { code?: string; message?: string };
  if (e.code === "23505") return "You've already reported this. We'll take a look.";
  const msg = e.message ?? "";
  if (/sign in/i.test(msg) || e.code === "42501") return "Sign in to report.";
  if (/couldn't find|already be gone/i.test(msg)) return "We couldn't find that. It may already be gone.";
  if (/your own/i.test(msg)) return "You can't report your own.";
  if (/a lot of reports/i.test(msg)) return "You've sent a lot of reports today. Try again tomorrow.";
  return "Couldn't send the report. Please try again.";
}

/** Turns a database error from blocking into words. */
export function blockErrorMessage(err: unknown): string {
  const e = (err ?? {}) as { code?: string; message?: string };
  if (e.code === "23505") return "You've already blocked them.";
  if (e.code === "23514") return "You can't block yourself.";
  return "Couldn't update the block. Please try again.";
}

/* ─── admin queue ─── */

export type ReportStatus = "open" | "actioned" | "dismissed";

export interface ReportRowLike {
  id: string;
  reporter_id: string;
  target_type: string;
  target_id: string;
  target_user_id: string | null;
  reason: string;
  details: string | null;
  excerpt: string | null;
  target_link: string | null;
  /** A moment's photo or video, saved with the report. */
  media_url?: string | null;
  status: string;
  action: string | null;
  resolution_note: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface ReportGroup<R extends ReportRowLike = ReportRowLike> {
  key: string;
  targetType: ReportTarget;
  targetId: string;
  ownerId: string | null;
  excerpt: string | null;
  link: string | null;
  media: string | null;
  /** Reasons, most reported first. */
  reasons: Array<{ reason: ReportReason; count: number }>;
  reports: R[];
  firstAt: string;
  lastAt: string;
}

function isTarget(t: string): t is ReportTarget {
  return (REPORT_TARGETS as readonly string[]).includes(t);
}
function isReason(r: string): r is ReportReason {
  return (REPORT_REASONS as readonly string[]).includes(r);
}

/**
 * One card per reported thing: its reports, reasons tallied, and the newest
 * saved copy. Most-reported first, then the most recently reported.
 */
export function groupReports<R extends ReportRowLike>(rows: R[]): ReportGroup<R>[] {
  const groups = new Map<string, ReportGroup<R>>();
  for (const r of rows) {
    if (!isTarget(r.target_type)) continue;
    const key = `${r.target_type}:${r.target_id}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        targetType: r.target_type,
        targetId: r.target_id,
        ownerId: r.target_user_id,
        excerpt: r.excerpt,
        link: r.target_link,
        media: r.media_url ?? null,
        reasons: [],
        reports: [],
        firstAt: r.created_at,
        lastAt: r.created_at,
      };
      groups.set(key, g);
    }
    g.reports.push(r);
    if (r.created_at < g.firstAt) g.firstAt = r.created_at;
    if (r.created_at >= g.lastAt) {
      g.lastAt = r.created_at;
      g.excerpt = r.excerpt ?? g.excerpt;
      g.link = r.target_link ?? g.link;
      g.media = r.media_url ?? g.media;
      g.ownerId = r.target_user_id ?? g.ownerId;
    }
  }
  for (const g of groups.values()) {
    const tally = new Map<ReportReason, number>();
    for (const r of g.reports) if (isReason(r.reason)) tally.set(r.reason, (tally.get(r.reason) ?? 0) + 1);
    g.reasons = [...tally.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count || REPORT_REASONS.indexOf(a.reason) - REPORT_REASONS.indexOf(b.reason));
    g.reports.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }
  return [...groups.values()].sort(
    (a, b) => b.reports.length - a.reports.length || (a.lastAt < b.lastAt ? 1 : a.lastAt > b.lastAt ? -1 : 0),
  );
}

/** "Removed", "Dismissed", "Account suspended" for handled reports. */
export function resolutionLabel(action: string | null): string {
  switch (action) {
    case "removed":
      return "Removed";
    case "suspended":
      return "Account suspended";
    case "dismissed":
      return "Dismissed";
    default:
      return "Open";
  }
}

export const SUSPEND_OPTIONS = [
  { days: 7, label: "Suspend 7 days" },
  { days: 30, label: "Suspend 30 days" },
  { days: 36500, label: "Ban permanently" },
] as const;
export type SuspendDays = 0 | (typeof SUSPEND_OPTIONS)[number]["days"];

/** "until 16 Nov 2026", or "permanently" for a ban (more than 10 years out). */
export function suspendedUntilLabel(iso: string, now: Date = new Date()): string {
  const until = new Date(iso);
  if (until.getTime() - now.getTime() > 10 * 365 * 86_400_000) return "permanently";
  return `until ${until.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;
}
