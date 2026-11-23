# Crash reports and analytics (P10.2)

Two services, both free at our size, both off until their keys are set:

| What | Service | Where it runs | Keys |
| --- | --- | --- | --- |
| Crash reports | Sentry (free Developer plan, 5,000 errors a month) | website, Android app, edge functions | `VITE_SENTRY_DSN`, `SENTRY_DSN` |
| Visit counts and a few events | Umami Cloud (free Hobby plan, 100,000 events a month) | website, Android app | `VITE_UMAMI_WEBSITE_ID` |

## Privacy rules (keep these when changing the code)

- **No session replay, no performance tracing, no cookies, no IP addresses, no user ids or emails.**
- Every URL goes through `src/lib/telemetry/scrub.ts` first. It removes query strings and hashes, and turns trip share links, Tell home watch links, ride join codes, profile ids, post and club ids, UUIDs, long tokens and coordinates into placeholders. Public slugs (places, stays, stories) stay.
- Sentry drops console breadcrumbs (they can hold anything), request headers other than the browser, and any user field.
- Umami gets no page titles (a profile title is a name), only the origin of an outside referrer, and event data that is a plain label (`channel: "call"`, `role: "leader"`). Never put names, typed text, place searches or coordinates in an event.
- Do Not Track turns Umami off.
- The privacy page (`/privacy`, "Technical data" and "Who else sees your data") describes all of this. Change it whenever you change what is sent.

## The code

- `src/lib/telemetry/sentry.ts`: loads `@sentry/react` after the page has loaded. `reportError()` is called by `ErrorBoundary`; uncaught errors are caught by Sentry's own handlers, and those from before it loads wait in a short queue.
- `src/lib/telemetry/analytics.ts`: adds the Umami script (automatic tracking off). `RouteAnalytics` counts a page view on each route change. `track()` takes one of the events in `AnalyticsEvent`:
  - `signup`
  - `trip_saved` (a new trip, not updates)
  - `trip_shared` (the share link turned on)
  - `stay_contact` with `channel` `call` or `whatsapp`
  - `post_published` with `club` and `road` (a road update) true or false
  - `ride_started` with `role` `leader` or `member`
  - `ride_rerouted`: the leader's app shared a new route with the group (Ride Together, R2.0)
- In the Android app, page views have the hostname `android-app` and Sentry's environment is `android`, so the app and the website can be told apart.
- `supabase/functions/_shared/sentry.ts`: a small fetch to Sentry, no SDK. `guarded()` reports any error a function throws (the caller now gets a JSON 500 instead of the platform's bare one) and any 5xx it returns, tagged with the function's name. The report is sent after the response.
- Releases are named after the git commit (`__APP_RELEASE__`), so an error shows which build it came from.

## Setup (owner)

1. **Sentry:** sign up at sentry.io (free). Create one project, platform **React**, named `ridgeloom`. In its settings:
   - Security & Privacy: turn on **Prevent Storing of IP Addresses**, and leave **Data Scrubber** on.
   - Copy the **DSN**.
2. **Umami:** sign up at cloud.umami.is (free Hobby plan). Add a website `ridgeloom.netlify.app` and copy its **Website ID**.
3. **Netlify** (Site configuration → Environment variables), then redeploy:
   - `VITE_SENTRY_DSN` = the DSN. Don't mark it secret: it is in the page, and the secrets scan would fail the deploy.
   - `VITE_UMAMI_WEBSITE_ID` = the Website ID (not secret either).
   - For readable stack traces: `SENTRY_ORG` (your org slug), `SENTRY_PROJECT` = `ridgeloom`, and `SENTRY_AUTH_TOKEN` (Sentry → Settings → Auth Tokens, an organization token; mark it **secret**). The build uploads the source maps and deletes them before publishing.
4. **Edge functions:** `supabase secrets set SENTRY_DSN=<the same DSN>`, then redeploy the functions.
5. **Android app:** put `VITE_SENTRY_DSN` and `VITE_UMAMI_WEBSITE_ID` in your local `.env` before `npm run cap:sync`. Stack traces from the app are readable when it was built from the same commit as a Netlify deploy; otherwise they stay minified (still useful for the message and page).
6. **Alerts:** in Sentry, Alerts → create an issue alert "a new issue is created" → email. That's the signal to look.

## Checking it works

- Website: open the browser console on the live site and run `setTimeout(() => { throw new Error("sentry test") })`. It shows in Sentry within a minute.
- Umami: open a few pages; they appear under Realtime.
- Edge functions: a function that fails shows in Sentry under the `fn` tag.
