/**
 * Beta feedback (M1 prep): the kinds, the context sent along with a message,
 * and the email fallback for signed-out visitors.
 */
import { LEGAL_CONTACT_EMAIL } from "@/lib/legal";

export type FeedbackKind = "bug" | "idea" | "info" | "other";

export const FEEDBACK_KINDS: { value: FeedbackKind; label: string; hint: string }[] = [
  { value: "bug", label: "Something's broken", hint: "What did you do, and what happened instead?" },
  { value: "idea", label: "An idea", hint: "What would make Ridgeloom better on your rides?" },
  { value: "info", label: "Wrong info", hint: "Which place, stay, road or permit detail is wrong, and what's right?" },
  { value: "other", label: "Something else", hint: "Tell us anything." },
];

export const FEEDBACK_MAX = 2000;

export interface FeedbackContext {
  page: string | null;
  platform: "web" | "android";
  app_release: string | null;
  screen_width: number | null;
}

/**
 * The page the rider came from, from `?from=`. Only an in-app path is kept
 * (it starts with one "/"), never a full URL; the query string is dropped
 * because it can hold search text or tokens.
 */
export function feedbackPage(from: string | null | undefined): string | null {
  if (!from || !from.startsWith("/") || from.startsWith("//") || from.includes("\\")) return null;
  const path = from.split(/[?#]/)[0];
  if (!path || path === "/feedback") return null;
  return path.slice(0, 300);
}

export function feedbackContext(opts: {
  from: string | null | undefined;
  native: boolean;
  release: string;
  width: number | undefined;
}): FeedbackContext {
  const w = opts.width && Number.isFinite(opts.width) ? Math.round(opts.width) : null;
  return {
    page: feedbackPage(opts.from),
    platform: opts.native ? "android" : "web",
    app_release: opts.release && opts.release !== "unknown" ? opts.release.slice(0, 80) : null,
    screen_width: w && w >= 100 && w <= 10000 ? w : null,
  };
}

export function kindLabel(kind: string): string {
  return FEEDBACK_KINDS.find((k) => k.value === kind)?.label ?? "Feedback";
}

/** A mailto: link carrying the same message and context, for signed-out visitors. */
export function feedbackMailto(kind: FeedbackKind, message: string, ctx: FeedbackContext): string {
  const lines = [
    message.trim(),
    "",
    "—",
    `Page: ${ctx.page ?? "unknown"}`,
    `On: ${ctx.platform === "android" ? "Android app" : "website"}${ctx.app_release ? ` (${ctx.app_release})` : ""}`,
    ctx.screen_width ? `Screen width: ${ctx.screen_width}px` : null,
  ].filter((l): l is string => l !== null);
  const subject = `Ridgeloom feedback: ${kindLabel(kind)}`;
  return `mailto:${LEGAL_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}

/** The "?from=" link to the feedback page, from wherever the rider is now. */
export function feedbackHref(pathname: string): string {
  return pathname && pathname !== "/feedback" ? `/feedback?from=${encodeURIComponent(pathname)}` : "/feedback";
}
