# Services and accounts

Everything Ridgeloom runs on outside this repo: what it does for us, where its keys live, and what breaks if it goes away.
If a card expires, a login is lost or a bill jumps, start here.

**Rules for this page**
- Never write a secret **value** here. Only its **name** and **where it is set**. Keep the values in a password manager.
- Change this page in the same PR that adds, removes or moves a service.
- `❓` marks something only the owner knows (which account, which card). Fill these in.

## At a glance

| Service | What it does for us | Cost today | Owner account | If it stops |
|---|---|---|---|---|
| [Supabase](#supabase) | Database, sign-in, file storage, realtime, edge functions | ❓ plan (no restorable backups; we take our own nightly, see `docs/BACKUPS.md`) | ❓ | **Everything stops.** The site loads but nothing works. |
| [Netlify](#netlify) | Hosts the website, builds every merge to `main` | ❓ plan | ❓ | The website is down. The installed app keeps its own copy, but its server calls fail if Supabase is down too. |
| [GitHub](#github) | The code, PRs, CI tests | Free | ❓ | No deploys (Netlify builds from GitHub). The live site keeps running. |
| [Google AI Studio (Gemini)](#gemini) | All AI: trip plans, the guide chat, translation, road summaries, search embeddings | ❓ | ❓ | AI features show an error. Everything else works. |
| [Mapbox](#mapbox) | Maps, search-as-you-type, geocoding, routes and drive times | ❓ (free tier) | ❓ | Maps go blank, and place search and route planning fail. |
| [Cloudflare R2](#cloudflare-r2) | Hosts our own Northeast map file (offline maps) | Free tier | ❓ | Offline map saving fails; the group map falls back to Mapbox. |
| [Firebase (FCM)](#firebase) | Push notifications to the Android app | Free | ❓ | No phone notifications in the app (SOS, ride alerts, convoy start). In-app notices still work. |
| [Sentry](#sentry) | Crash and error reports (web, app, functions) | Free tier | ❓ | We stop hearing about errors. Nothing breaks for riders. |
| [Umami Cloud](#umami) | Visit counts and a few events | Free Hobby (100k events/mo) | ❓ | No stats. Nothing breaks. |
| [Firecrawl](#firecrawl) | Finds road-condition news for the Road page | ❓ | ❓ | Road news stops refreshing. Rider road updates still work. |
| [Google Cloud (OAuth)](#google-cloud) | "Sign in with Google" | Free | ❓ | Google sign-in fails; email sign-in still works. |
| [Google Play Console](#google-play) | Publishes the Android app | $25 once | ❓ | No app updates. Installed apps keep working. |
| [Domain](#domain) | `ridgeloom.in` / `ridgeloom.app` | ❓ /yr | ❓ registrar | When the domain goes live: the site and sign-in links stop. Today the site runs on `ridgeloom.netlify.app`. |

Free, keyless services we call: **Open-Meteo** (weather), **OpenStreetMap** (map data and links), **Google Maps** (navigation hand-off links only, no API), **ui-avatars.com** (placeholder faces), **WhatsApp** (convoy group links only).

---

## Supabase
- **Project:** `kdzydvomvwttkegnpyhb` (still named "TripWeave" in the dashboard). Dashboard: https://supabase.com/dashboard/project/kdzydvomvwttkegnpyhb
- **What lives there:**
  - **Postgres:** all data, with row-level security doing the access rules. About 100 migrations in `supabase/migrations/`.
  - **Auth:** email and Google sign-in.
  - **Storage buckets:** `community-images`, `trip-diary`, `permit-documents` (from migrations); `place-photos` (curated place photos).
  - **Realtime:** live rides, chats.
  - **Edge functions:** in `supabase/functions/`, listed below.
- **Keys in the website** (Netlify env, not secret, they ship in the page): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`.
- **Edge function secrets** (Supabase → Edge Functions → Secrets):

  | Secret | Used by | Notes |
  |---|---|---|
  | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Set by Supabase itself | The service key bypasses all rules. Never put it in the website. |
  | `GEMINI_API_KEY` (or `AI_API_KEY`) | all AI functions | Optional extras: `AI_BASE_URL`, `AI_MODEL`, `AI_FALLBACK_MODEL`, `AI_REASONING_EFFORT`, `AI_EMBEDDING_MODEL` |
  | `MAPBOX_ACCESS_TOKEN` | geocoding, places-*, compute-routes | A server token, separate from the website's |
  | `FCM_SERVICE_ACCOUNT` | send-ride-alert, send-sos-push, send-friend-push | The Firebase service-account JSON |
  | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | send-sos-push, send-friend-push, vapid-public-key | Web push (browser notifications) |
  | `FIRECRAWL_API_KEY` | road-scrape | |
  | `SENTRY_DSN`, `SENTRY_ENVIRONMENT` | all functions (optional) | |
  | `GLOBAL_DAILY_CAPS` | all paid functions (optional) | Overrides the site-wide daily limits; see `docs/spend-caps.md` |
  | `ALLOWED_ORIGINS` | all functions (optional) | Extra websites allowed to call the functions |

- **Edge functions:** ai-itinerary, ai-copilot, ai-budget-breakdown, ai-recommend-destinations, assistant-chat, translate, kb-ingest (Gemini) · geocoding, places-autocomplete, places-nearby (no caller since R1.35c: safe to remove), compute-routes (Mapbox) · road-scrape (Firecrawl + Gemini), road-traffic · osm-overpass (OpenStreetMap Overpass, keyless) · send-sos-push, send-ride-alert, send-friend-push, vapid-public-key (push) · delete-account.
- **Careful:** never run `supabase db push` (the migration history has drifted). Apply migrations one at a time with `db query`. See `docs/RUNBOOK.md` once it exists.

## Netlify
- **Site:** `ridgeloom.netlify.app` (site id `6d9e7467-2fdc-4d80-95d5-7b3719151147`). Builds every merge to `main` with `bun run build` on Node 22 (set in the Netlify UI). Each PR gets a deploy preview.
- **Env vars:** the `VITE_*` keys above, plus `VITE_MAPBOX_TOKEN`, `VITE_MAP_TILES_URL`, `VITE_SENTRY_DSN`, `VITE_UMAMI_WEBSITE_ID`, `VITE_PUBLIC_SITE_URL`. Build-only and secret: `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` (readable stack traces).
- **Edge function:** `netlify/edge-functions/trip-share.ts` gives `/t/*` trip links their previews. It needs the Supabase URL and publishable key with the **Functions** scope.
- **Gotcha:** `netlify.toml` skips the secrets scan for `VITE_SUPABASE_URL`; without that, every deploy fails.

## GitHub
- **Repo:** `Sadiqueahmed/wander-wayfarer-app`. CI (`.github/workflows/ci.yml`) runs lint, unit tests, the build and the Playwright smoke tests on every PR. It needs no secrets; it uses placeholders.

## Gemini
- Google AI Studio key: https://aistudio.google.com/apikey. It's called through the OpenAI-compatible endpoint in `supabase/functions/_shared/ai.ts`, which sets the main model, the fallback model and the embeddings.
- **Spend:** each paid function has a per-user daily limit and a site-wide daily cap (`_shared/spendCaps.ts`, the `/admin` Usage tab). Also set a budget alert in Google Cloud billing (`docs/spend-caps.md`).

## Mapbox
- Account: https://account.mapbox.com. **Two tokens:**
  - Public `VITE_MAPBOX_TOKEN` (Netlify), limited to our site URLs.
  - Server `MAPBOX_ACCESS_TOKEN` (Supabase secret).
- The free tier covers a beta. Watch map loads and geocoding in the Mapbox usage page.

## Cloudflare R2
- Bucket `tripweave-maps` holds `ne-india.pmtiles`, our own Northeast map cut from Protomaps. It's public through an `r2.dev` URL, which is set as `VITE_MAP_TILES_URL`.
- How to rebuild and upload it: `docs/offline-maps.md`.

## Firebase
- Project `tripweave-d5de6`, Android app `com.ridgeloom.app`. The app's config is `android/app/google-services.json` (not secret). The server key is the `FCM_SERVICE_ACCOUNT` secret in Supabase.
- See `docs/mobile-capacitor.md`.

## Sentry
- Web, app and edge-function errors. `VITE_SENTRY_DSN` (Netlify, not secret), `SENTRY_DSN` (Supabase). See `docs/observability.md`.

## Umami
- cloud.umami.is, website `ridgeloom.netlify.app`, `VITE_UMAMI_WEBSITE_ID` (optional `VITE_UMAMI_SRC` to load the script from elsewhere). No names, typed text or locations ever go into events. See `docs/observability.md`.

## Firecrawl
- https://firecrawl.dev, `FIRECRAWL_API_KEY`. Only `road-scrape` uses it, and it's cached because every run costs money.

## Google Cloud
- The OAuth client for Google sign-in, set in Supabase → Auth → Providers → Google. The consent screen should say **Ridgeloom**: that's PR #59, waiting on the console steps.

## Google Play
- Play Console, app `com.ridgeloom.app`. The **upload key** (keystore and its passwords) lives ❓ (back it up in two places: losing it means asking Google for a reset). See `docs/play-store.md`.

## Domain
- `ridgeloom.in` (main) and `ridgeloom.app`: registrar ❓, DNS ❓ (Cloudflare or the registrar).
- When it goes live:
  - Attach it in Netlify and set `VITE_PUBLIC_SITE_URL`.
  - Add it to the Supabase Auth Site URL and Redirect URLs, the Mapbox token URLs and the R2 CORS list.
  - Add it to `ALLOWED_ORIGINS` if needed.

## Old names still around (on purpose)
- `tripweave.netlify.app`, the Supabase project name "TripWeave", Firebase `tripweave-d5de6`, the R2 bucket `tripweave-maps`, and the offline database `tripweave-offline`. Renaming them would break saved data or links. See the brand rename notes in `TASKLIST.md`.
