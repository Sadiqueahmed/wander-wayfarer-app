// Crash reports to Sentry (P10.2). Off unless VITE_SENTRY_DSN is set.
//
// Privacy: no session replay, no performance tracing, no IP address or user
// details (dataCollection is off and no user is set), console breadcrumbs are
// dropped, and every URL goes through scrubUrl (no query strings, no share or
// watch tokens, no ids). See /privacy#sharing.
//
// The SDK loads after the first paint so it doesn't slow the page. Errors that
// happen before it's ready wait in a short queue.

import { isNative } from "@/lib/native/platform";
import { scrubPath, scrubUrl } from "./scrub";

type SentryModule = typeof import("@sentry/react");

const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;

let sentry: SentryModule | null = null;
let started = false;
const early: { error: unknown; extra?: Record<string, unknown> }[] = [];

export const sentryEnabled = (): boolean => !!DSN && import.meta.env.PROD;

export function initSentry(): void {
  if (started || !sentryEnabled()) return;
  started = true;
  const load = () =>
    import("@sentry/react")
      .then((S) => {
        S.init({
          dsn: DSN,
          release: __APP_RELEASE__,
          environment: isNative() ? "android" : __BUILD_CONTEXT__,
          // Nothing about the person: no user fields (IP included), cookies,
          // headers, query strings, bodies or local variables.
          dataCollection: {
            userInfo: false,
            cookies: false,
            httpHeaders: false,
            httpBodies: [],
            urlQueryParams: false,
            stackFrameVariables: false,
          },
          denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-web-extension:\/\//],
          beforeBreadcrumb(crumb) {
            if (crumb.category === "console") return null;
            if (crumb.data) {
              if (typeof crumb.data.url === "string") crumb.data.url = scrubUrl(crumb.data.url);
              if (typeof crumb.data.from === "string") crumb.data.from = scrubPath(crumb.data.from);
              if (typeof crumb.data.to === "string") crumb.data.to = scrubPath(crumb.data.to);
            }
            return crumb;
          },
          beforeSend(event) {
            if (event.request) {
              event.request.url = scrubUrl(event.request.url);
              delete event.request.query_string;
              delete event.request.cookies;
              // Keep only the browser; the Referer can hold a share link.
              const ua = event.request.headers?.["User-Agent"];
              event.request.headers = ua ? { "User-Agent": ua } : {};
            }
            if (event.transaction) event.transaction = scrubPath(event.transaction);
            delete event.user;
            return event;
          },
        });
        S.setTag("platform", isNative() ? "android" : "web");
        sentry = S;
        for (const { error, extra } of early.splice(0)) S.captureException(error, { extra });
      })
      .catch(() => {
        /* blocked by an ad blocker or offline: crash reports just don't go out */
      });
  if (document.readyState === "complete") setTimeout(load, 0);
  else window.addEventListener("load", () => setTimeout(load, 0), { once: true });
}

/**
 * Sends an error to Sentry. Use it where an error is caught and would
 * otherwise go unseen (the error boundary). Uncaught errors are picked up
 * automatically once the SDK is loaded.
 */
export function reportError(error: unknown, extra?: Record<string, unknown>): void {
  if (!sentryEnabled()) return;
  if (sentry) sentry.captureException(error, { extra });
  else if (early.length < 10) early.push({ error, extra });
}

/** Uncaught errors from before the SDK loaded; afterwards Sentry's own handlers see them. */
export function reportEarlyError(error: unknown): void {
  if (!sentry) reportError(error);
}
