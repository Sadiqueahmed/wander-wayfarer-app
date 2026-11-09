# TripWeave — Task List

> Ordered tasks for the [Master Plan](docs/MASTERPLAN.md). **One task at a time:** branch → PR → CI green → report → stop.
> Each task ends with `npm run typecheck && npm run lint && npm test && npm run build`, a check of the affected pages at desktop width and 375px, and no fake data anywhere.
> For schema changes, apply migrations **one by one** with `supabase db query --remote -f <file>` and record the version. **Never `supabase db push`** (the migration history is out of sync).
> The old sprint list, with full audit notes, is in [`docs/archive/TASKLIST-2026-11-06.md`](docs/archive/TASKLIST-2026-11-06.md).

**Milestones:**
- **M1 Honest Beta:** after Phase 4
- **M2 Public Launch:** after Phases 8 + 10
- **M3 Play Store:** after Phase 11

---

## Phase 0 — Finish what's in flight
- [x] **P0.1 Deploy the PR #2 security work.** Done 2026-11-07.
  - Merge `fix/broken-done-features`.
  - Apply `20261106130000_profiles_column_grants.sql`, `20261106140000_api_quota_and_storage_limits.sql` and `20261105100000_admin_moderation.sql`.
  - Deploy all edge functions **together with** the website.
  - Add the custom domain to `ALLOWED_ORIGINS`.
  - Grant the owner account `admin` in `user_roles`.
  - *Done when:* an anon curl gets 401, a signed-in AI call works, the 21st itinerary of the day gets 429, and `/admin` opens for the owner.
- [x] **P0.2 Rotate the 4 leaked Google API keys.** Done 2026-11-07: all 4 deleted (the app no longer uses them). **Deferred:** restrict the Mapbox `pk.` token to the app's domains (include `https://localhost` for the Capacitor app, or use a separate app token).
- [x] **P0.3 Remaining security items.** Done 2026-11-07 (PR #4).
  - Column grants on `pit_stops` and `road_reports.upvotes`.
  - `rental_leads` limited to authenticated users.
  - `REVOKE EXECUTE` from anon on `has_role` / `are_friends` / `is_*`.
  - `kb-ingest` bootstrap exception removed.
  - Mapbox functions require sign-in, and `compute-routes` is capped at 23 stops.
  - `npm audit fix`.
  - *Done when:* every open item in the archived security list is closed.
- [x] **P0.4 Bundle split + fonts.** Done 2026-11-07: initial JS on `/` 789 → ~247 KB gzip (entry 114 KB); Mapbox (537 KB) loads only on map pages; jsPDF loads on export click; vendor chunks `react` / `supabase` / `motion` / `mapbox`; 3 unused script fonts removed (nothing named them). framer-motion stays in the first load (Header and page transitions use it); moving to `LazyMotion` is optional later.
  - Lazy-load Mapbox, jsPDF and framer-motion; move the Mapbox CSS out of `main.tsx`; add `manualChunks`.
  - Script fonts load only where used.
  - *Done when:* the entry chunk is under 300 KB gzip.
- [x] **P0.5 Missing knowledge-base migration** for `kb_documents`, `kb_chunks` and `match_kb_chunks`. Done 2026-11-07 (PR #9).
  - Migration `20261107120000_knowledge_base.sql` applied; tables and RPC are now service-role only.
  - Embeddings were silently broken (retired 768-dim `text-embedding-004` vs a `vector(3072)` column). Switched to `gemini-embedding-2` (`AI_EMBEDDING_MODEL` overrides it); `kb-ingest` re-embedded 76 docs into 77 chunks.

## Phase 1 — Truth & subtraction
- [x] **P1.1 Remove every fake or hardcoded user-facing item** and replace it with a warm EmptyState. Done 2026-11-07.
  - Community: `STATS` bar removed; Explorer Match and Milestones tabs deleted (fake explorers, clubs, stamps, badges, leaderboard; real versions are P6.4 and P8.2); `SEEDED_STORIES` / `SEEDED_RIDES` replaced with empty states.
  - Profile Passport: no stamp is earned until real data is passed in (`earned` prop, for P8.2). Glovebox Quick-Pass deleted (invented licence, blood group, insurance, ILP and a fake QR).
  - Plan: Local Pilots tab and `SAMPLE_PILOTS` deleted (guides return as listings in P5.1). Rental enquiries now WhatsApp the chosen agency directly instead of the placeholder `919876543210`; unsourced ratings, quotes, "Sponsored" badges, `#` website links and the fake trust strip removed; the voucher PDF is now an honest "enquiry reference" (no fake support number or cancellation policy).
  - Stays: `demoStays.ts` and all `is_demo` code removed. TelemetryHub needed no change (already real or labelled "not live").
  - Also found and fixed: 53 unverified mechanics in `emergencyMechanics.ts` deleted (the directory now shows 112 plus an empty state; real help points are P7.3); fake ratings on `/northeast` destinations; "4 UNESCO sites" → 3; Ziro is on the tentative list, not a World Heritage Site.
  - New shared `EmptyState` component (P2.2 restyles it on tokens).
- [x] **P1.2 Delete `/ai-planner` (mock) and `/campendium`.** Redirect `/ai-planner → /plan` and `/campendium → /stays`. Done 2026-11-07.
  - Both pages deleted, plus `ShareButton` and `ExportPdfButton` (only Campendium used them).
  - `/ai-planner?destination=X` redirects to `/plan?to=X`; every "Plan with AI" button now goes to `/plan?to=X`. `/plan` drops the query today because `useTripPrefill` is never called; P4.5 wires it.
  - Header, footer, home quick actions and mobile nav links updated; the assistant's knowledge base no longer mentions either page (re-run `kb-ingest` after the function deploy).
- [x] **P1.3 Delete `/reputation`, Regional Soundscapes and the "Hidden Gem Unlock".** Add a migration that drops the unused `user_streaks`, `challenges`, `challenge_participants`, `comment_reactions` and `bookmark_collections`. Done 2026-11-07.
  - `/reputation` redirects to `/community`. Soundscapes and the Hidden Gem Unlock badges are gone from `/northeast` (and its jump nav).
  - Migration `20261107140000_drop_unused_gamification.sql` applied: it also drops `checkin_streak()` and the empty `post_bookmarks.collection_id`. Production had 1 streak row and 4 seed challenges; the rest were empty.
  - `types.ts` regenerated from production (it also picked up `api_usage`, `api_guest_usage`, `road_scrape_cache` and `sos_push_log`, which were missing).
  - The `kb-ingest` help content no longer mentions challenges, the leaderboard or buddy matching (re-run `kb-ingest` after the function deploy).
- [x] **P1.4 DiagnosticsPanel and `console.log`s run in development builds only.** Done 2026-11-07.
  - DiagnosticsPanel is lazy-loaded only when `import.meta.env.DEV`, so production builds leave it out.
  - Production builds drop `console.log` / `debug` / `info` (esbuild `pure`); `warn` and `error` stay for real problems.
  - 18 debug logs removed from the source (DayByDay, RoutePlanner, push, service worker); 2 real failures became `console.warn`. A new `no-console` lint rule (warn, error allowed) covers `src/`.

## Phase 2 — Brand & design system (warm editorial)
- [x] **P2.1 Design tokens and dark mode.** Done 2026-11-07.
  - Paper, espresso, amber and the earth palette (forest, river, clay), defined in `tailwind.config.ts` and `index.css`, light and dark. `--primary` is deep amber `#B45309` (AA with white text and as text on paper); brand amber `#D97706` is `amber-600` and the focus ring.
  - Coral/aurora/neon/asphalt tokens and their classes deleted, along with the `body::before` glow, the planner aurora and the old gradient text. 36 files moved to tokens; violet/purple/indigo/fuchsia → river, pink/rose → clay, orange → amber.
  - `ThemeProvider` + `useTheme` (`src/lib/theme.ts`) apply `.dark` from a stored preference or the OS. `DARK_MODE_ENABLED` is `false`, so everyone gets light until P2.4.
- [x] **P2.2 Core component library:** PageHeader, Section, PlaceCard, ListingCard, TripCard, EmptyState, StatPill, FilterBar, Sheet, MapPanel. Done 2026-11-07.
  - In `src/components/design/` (import from `@/components/design`), plus `TrustBadge` (verified / community-added / awaiting review) and `CardMedia` (lazy image + photo credit + espresso fallback). Token-only, presentational, no inline colours.
  - Formatting helpers in `src/lib/format.ts` (₹ ranges, distance, date ranges, day count) with 15 tests.
  - Dev-only gallery at `/dev/kit` (not in production builds). axe finds 0 WCAG A/AA violations there in light and dark at 1280px and 375px.
  - `--primary` deepened to `#9B4808` so amber text also passes AA on the muted band and its own tint. The old navy tint in dialog/sheet overlays is now espresso; the guide launcher no longer sits above open dialogs.
  - `EmptyState` moved into the kit (3 callers updated). Pages adopt the rest as they're rebuilt (P2.5 onward).
- [x] **P2.3 New navigation.** Done 2026-11-07.
  - Desktop: Explore · Plan · Stays · Community · Road, plus ⌘K search, notifications and the avatar. One source in `src/config/navigation.ts`.
  - Mobile tabs: Home · Explore · Plan · Community · Me; Stays, Road, Guides and About are in the menu.
  - New routes: `/explore` (today's Destinations page until P3.1), `/explore/:id`, `/me` (Profile) and `/road` (a first hub of the existing safety tools: emergency numbers, incident reports, road conditions, mechanics; P7.1 builds the full hub). Redirects keep query and hash: `/destinations` → `/explore`, `/destinations/:id` → `/explore/:id`, `/profile` → `/me`. `/northeast` stays until P3.1 merges it into Explore.
  - ⌘K / Ctrl+K search finds real places (destinations table) and sections. The notifications bell reads the existing `notifications` table live; the full centre and deep links are P6.3.
  - Footer contrast fixed (axe-clean on `/road`). Assistant help content updated to the new routes (re-run `kb-ingest`).
- [x] **P2.4 Consistency pass.** Done 2026-11-07 (one PR, four commits).
  - **A, brand & structure:** TripWeave app icons (192, 512, maskable, Apple, favicon), absolute OG/Twitter image URLs, paper/espresso theme colours, README rebranded (and its broken links fixed). Splash loader removed. Pages no longer nest a second `<main>`.
  - **B, icons & words:** on-screen emoji → Lucide (map markers via `src/lib/map/markerIcon.ts`, reactions, feelings, tags, weather, pit stops, export preview, toasts). Jargon → plain labels (My trips, Documents & permits, Trip planner, Feed, Share a tip, Verified local guide). The ILP draft prints `[x]` (the PDF filter had blanked its check marks). Road Watch credits Mapbox (the P7.2 label fix).
  - **C, colours:** a codemod moved ~1,300 hardcoded colours (hex/rgb/hsl classes and inline styles) onto tokens. New `brand` token and an earth-tone categorical palette (`src/lib/palette.ts`) for map paint, pins, state colours, presence and stamps. Mapbox popups follow the theme. PDF/Word exports keep fixed print colours.
  - **D, dark mode on:** `DARK_MODE_ENABLED`, Light/Dark/Match-device menu in the header and the mobile menu, no-flash script in `index.html`. The footer stays espresso, and solid fills use `*-foreground` text.
  - Checked: 12 pages × light/dark × 1280/375 with axe, no horizontal scroll and no page errors. Explore went 120 → 0 contrast failures, home 30 → 1. Remaining a11y items (P10.5): Guides in dark (15, mostly its filter tabs), 4 unlabelled icon buttons and 2 avatar links on Community, 1 icon button on the place page and planner, and the home carousel's keyboard scroll.
- [x] **P2.5 Home redesign.** Done 2026-11-07.
  - **Guests:** editorial split hero (headline, destination search → planner, this month's riding conditions), 4 starter road trips (`src/data/tripTemplates.ts`, credited photos, permit note; open `/plan?from=&to=`), featured places (top-rated `is_featured` destinations, de-duplicated), the next 4 festivals with "Plan a trip around this", verified stays (honest empty state; 0 verified today), and an espresso community band with the latest place-tagged posts.
  - **Signed in:** greeting + quick links (Plan, Road & SOS, Stays), active/next trip, active road reports with ones mentioning the trip's start/end first ("On your route"), next festival, and posts/events from joined clubs. Every panel has an empty state that invites a contribution.
  - Data in `src/hooks/useHome.ts`, built from the P2.2 kit. Old home components removed (GuestHero, SeasonalShowcase, TravelManifesto, FestivalSpotlight, ExpeditionAnchor, TelemetryHub, QuickActions, SavedExpeditions), plus the home Newsletter band (invisible "exclusive deals" text, hot-linked Unsplash photo; the footer keeps a signup). The P2.4 carousel a11y item goes with it. SEO drops the SearchAction that pointed at a `?q=` search that doesn't exist.
  - Checked: axe 0 in light/dark at 1280/375, guest and signed-in (fake session); no horizontal scroll, no page errors. Tests for `festivalWhen` and the templates.
  - Found: `/plan?trip=<id>` (used by profile trip cards) isn't handled by the planner, so the home trip card links to My trips for now (fixed in P4.1). Road alerts match by place name until trips store route geometry (P7.2). One public post reads like a scam ("disable your credit card…"); it's kept off the home teaser but needs moderation (P6). The footer still says "exclusive deals" and "AI-powered" (copy pass).

## Phase 3 — Explore
- [x] **P3.1 Unified `/explore`** (map + list) merging `/destinations` and `/northeast`. Filters: state, type, season, rider-friendly. Done 2026-11-07.
  - `/explore` is one page: list + clustered Mapbox map (sticky side map on desktop, List/Map switch on phones). Filters are state chips with counts, place type, "good to visit in" month, rider-friendly and search, all kept in the URL (`?q=&state=&type=&month=&rider=1&view=map`) so a view can be shared. Built from the P2.2 kit; Mapbox loads only with the map chunk.
  - Migration `20261107160000_explore_place_types_and_coordinates.sql` (actually applied to production during P3.2; it had been missed): `category` becomes a place type (town, village, valley, pass, lake, waterfall, trek, viewpoint, monastery, park, heritage, island, cave, river, campsite) with a CHECK constraint; 42 places got coordinates (OpenStreetMap, Wikipedia or Mapbox POI, each reverse-checked to its state/district), so 48 of 49 are on the map; outdated districts fixed (Kiphire, Meluri, Shi Yomi, Eastern West Khasi Hills, West Khasi Hills).
  - Found: every `rating` / `review_count` was seed data with no reviews behind it, and the place page published it as SEO `aggregateRating`. Cleared (P3.2 brings real ratings). Also removed a duplicate Ziro Valley row (it called Ziro a World Heritage Site) and the Hornbill Festival row (an event; it's in `northeast_events`). Lake Shilloi's description credited the wrong community; now sourced.
  - `/northeast` split up and redirects by section: cultural map + language helper → `/cultures` (interim, P3.6), checkpoints + ILP gates → `/permits` (interim, P4.3), pit stops → `/road#pit-stops`, everything else → `/explore`. Its hardcoded top-6 and "experiences" cards are deleted. `Destinations.tsx` and `Northeast.tsx` removed.
  - Season filter parses the free-text `best_time` (`src/lib/places.ts`, 11 tests). Assistant help content points to the new pages (re-run `kb-ingest` after the function deploy).
  - Needs a human check: **Mt Sielkal Peak** is listed in Tamenglong, Manipur, but the only match is in Dima Hasao, Assam; it stays off the map, and its "highest trek in Manipur" claim is doubtful.
- [x] **P3.2 Place detail pages** with slugs, photos, nearby places, reviews (a proper `destination_id`) and "Add to trip". Done 2026-11-07.
  - Place pages live at `/explore/<slug>`, e.g. `/explore/tawang-monastery`. Slugs are permanent (a rename keeps the link), and a clashing name gets the state added. Old `/explore/<id>` and `/destinations/<id>` links move to the slug. Explore, the map popups, home and ⌘K search link by slug.
  - Migration `20261107180000_place_slugs_and_reviews.sql` applied:
    - `destinations.slug` (unique, format-checked, set by a trigger on insert).
    - New `place_reviews`: one per person per place; public read; authors edit or delete their own; admins can delete.
    - A trigger keeps `destinations.rating` / `review_count` in sync from real reviews.
    - The 2 reviews stored as `"[Place] text"` in `trip_reviews` moved across (the old form needed the reviewer to own a trip, and its profile join never worked).
    - Rules tested on production in a rolled-back block: anon can't write; nobody can edit, delete or post as someone else; a second review is blocked; a review can't move to another place; the rating recalculates.
  - New page (`src/pages/Place.tsx`, built from the P2.2 kit; `DestinationDetail.tsx` removed):
    - Photo with its credit and the existing lightbox; facts as StatPills plus a quick-facts list.
    - Lazy single-pin map, or "Not on the map yet" for a place with no pin.
    - Nearby places within 100 km (with distance) and "More in <state>".
    - Reviews: rating breakdown, add/edit/delete your own, optional month visited, honest empty state.
    - "Plan a trip here" and Share; a not-found state.
  - SEO: canonical URL on the slug, `geo`, and `aggregateRating` only when real reviews exist.
  - "Add to an *existing* trip" waits for P4.1: trip stops live inside `trips.trip_data`. Today the button opens `/plan?to=<place>` (prefill lands in P4.5).
  - Checked: 4 pages × light/dark × 1280/375, with scroll-revealed sections shown first. No horizontal scroll, no page errors, and axe finds nothing on the page itself. One shared-header item, `label-content-name-mismatch` on the logo link and a header element, shows on every page (P10.5). Tests for `isUuid`, `placePath`, `ratingSummary` and `visitedLabel`.
  - For P3.3: generated types make `slug` required on insert. Leave it out (the trigger fills it) by casting, or pass the name. The trigger turns an empty-string slug into `place`, so never send `""`.
- [x] **P3.3 Community-added places, end to end.** Done 2026-11-07.
  - **Add** at `/explore/add` (sign-in required). Find the place by search, tap the map or use "I'm here now", then drag the pin to fine-tune. A search pick fills in the state and area from its own address; a dropped pin uses a lookup. Fields: name, type, state, area, description (20–600), best months, rider-friendly. If places are already listed within 3 km, it asks "Is it one of these?".
  - **Entry points:** the "Add a place" button on Explore; Explore search with no match ("Add <name>"); ⌘K search ("Add <name> as a new place").
  - **Trust:** a new place shows straight away with the "Community-added, unverified" badge, a river-blue pin with a map legend, and a panel on its page: who added it and "n of 3 rider confirmations". Other signed-in riders press "I've been here, it's real" (and can undo). At 3 confirmations it becomes verified ("Added by X and confirmed by riders").
  - **Admin:** a new Places tab on `/admin` lists rider-added places, unverified first, with a count badge, the contributor, confirmations and a location link. Admins can mark verified or unverified, or delete.
  - Migration `20261107200000_community_places.sql` applied:
    - `destinations.added_by / verification / confirmations / verified_at`, plus `place_confirmations`.
    - The `guard_community_place()` trigger:
      - Rider inserts are always community, unfeatured, unrated and credited to the rider.
      - It refuses phone numbers, pins outside the Northeast box, non-NE states, and the same name within ~2 km (it returns the existing slug).
      - 5 places per rider per day.
    - Admin insert, update and delete policies.
    - Confirmations: no self-confirming, community places only, and 3 confirmations verify the place.
    - Reserved slugs (`add`, `new`, `edit`, `map`), and `slug` now defaults to `''` (built from the name).
  - Tested on production in a rolled-back block: every rule above, plus anon refused and riders unable to edit or delete places. Production is unchanged.
  - Browser checks: add page, community and confirmed place pages, Explore with search, and Explore. Light and dark at 1280 and 375, signed in (fake session, community rows faked in responses): no horizontal scroll, no page errors, and axe finds nothing new. The shared-header `label-content-name-mismatch` also covers the signed-in account menu (P10.5). The form was tested end to end with the insert intercepted. Tests for the bounds, address parsing, phone check and error messages.
  - Assistant help content covers place pages, reviews and adding places (re-run `kb-ingest` after the function deploy).
  - Not yet: photos on rider-added places (needs uploads and credits), and corrections or "still here?" (P8.3 / later). Reporting a bad place goes through admin removal until P6.5.
- [x] **P3.4 Festival calendar page** (`northeast_events`) with "Plan a trip around this". Done 2026-11-08.
  - `/festivals`: live and upcoming editions grouped by month, with state filter chips (counts, `?state=` in the URL), month jump links, "Happening now" first, and a key to how sure the dates are (confirmed with source / same dates every year / usual dates, not yet confirmed).
  - `/festivals/:slug`: one edition, with:
    - dates and how sure they are, a countdown, the venue map (or "across the region" for Bihu-style festivals), quick facts and the source link;
    - travel and permit notes, and the town to stay in;
    - "Plan a trip around this" (`/plan?to=`, prefill lands in P4.5), **Add to calendar** (an all-day `.ics` file) and Share;
    - places within 100 km of the venue (or in the same state), and what else is coming up;
    - an ended edition points to the next one; not found has an h1;
    - `Festival` JSON-LD only when the dates aren't "expected".
  - Links in: home "Full calendar", the signed-in "Next festival" panel, festival names on every festival row, Explore header, footer, Cultures, and ⌘K search (festivals by name, state or venue; a festival match hides "Add as a new place").
  - No migration: the 11 editions were already in production. `src/lib/events/calendar.ts` holds grouping, labels and the `.ics` builder (tested: all-day end date, escaping, folding by octets).
  - Fixed: the festival row's "Plan a trip around this" link had an aria-label that didn't match its text (axe), on home too.
  - Checked: 7 URLs × light/dark × 1280/375 (including a faked ended edition): no horizontal scroll, no page errors, axe shows only the shared header logo issue (P10.5). Assistant help covers the calendar (re-run `kb-ingest`).
  - Not yet: more festivals (Wangala, Chapchar Kut, Ziro Music and others are on the Cultures map but not in `northeast_events`; they need sourced dates), an admin form for festivals, and the Cultures map still reads its own hard-coded list (P3.6).
- [x] **P3.5 State guides (8):** permits, best season, road notes, must-sees. Done 2026-11-08.
  - `/explore/state/:slug` (for example `/explore/state/arunachal-pradesh`), one page per state:
    - permits for Indian and foreign visitors, the official "apply" link, sources and the date we last checked them;
    - a month-by-month season strip (best / possible / hard going, with this month marked), road notes and the way in;
    - must-sees linked to their place pages (ones not on TripWeave yet offer "Add it"), the state's upcoming festivals and links to the other states;
    - Manipur shows the UK Foreign Office advisory at the top.
  - Content lives in `src/data/stateGuides.ts`. It's written from official portals where they exist (Arunachal eILP, Nagaland ILP fees, Manipur ILP, Mizoram district pages, e-FRRO), with news sources only where no official page says it (PAP reimposed Dec 2024, Meghalaya's 2025 guest registration and self-drive ban, Sikkim's permit changes). Where official pages disagree or give no figure (Manipur and Mizoram fees), the guide says so rather than pick one. No migration.
  - Links in: Explore (choosing a state shows its guide card), the state name on every place page, Permits ("Permits by state"), festival pages ("permits" now goes to that state's guide), the footer ("Permits by state") and ⌘K search (state names).
  - Fixed: the planner's permit popup (`PermitGate`) had dead "Apply online" links (all four 404 or didn't connect), old fees, and said Indians need an "ILP" for Sikkim. Its data now matches the guides and links to them. `PermitStatusTracker` and the ILP draft PDF read the same data.
  - Assistant help has a "State guides" article with each state's permit summary (redeploy and re-run `kb-ingest`).
  - Tests: `bestMonthsLabel` (seasons over the new year, two seasons) and the guide data (all 8 states, 12 months, permit states have sources and a `.gov.in` apply link).
  - Re-check permits regularly. Sikkim was moving restricted-area permits to an online QR system with new fees in late 2026, and North Sikkim road status changes often. When you re-check, update `CHECKED_ON`.
- [x] **P3.6 Tribes & Cultures hub.** Done 2026-11-08.
  - `/cultures` is the hub: the five communities, "Travelling as a guest" (region-wide manners) and "How these pages are written". Each community has a page at `/cultures/:slug`: Apatani, Khasi, Angami, Mizo, Lepcha.
  - A page covers who they are, festivals (plus upcoming editions from the festival calendar), "Being a good guest", a few words (only where a source gives them: Khasi, from Meghalaya Tourism), places to go (linked place pages, or "Add it") and a sources list with the date checked. Every page invites community members to correct it.
  - Content lives in `src/data/communities.ts`, written from Incredible India, Nagaland and Meghalaya Tourism, UNESCO, PARI, the University of Victoria's Khasi project, Sanctuary Asia and news reports. No migration.
  - Removed `NortheastCulturalMap` (hand-drawn "tribal region" rectangles, which are inaccurate and contested, plus festival pins with hardcoded dates that duplicated `/festivals`) and `LanguageEtiquetteHelper` (unsourced phrases, some wrong, e.g. the Meitei Mayek lines). Its general etiquette tips, reworded, are now on the hub.
  - Links in: state guides ("People of <state>"), place pages ("Home of the Apatani" on Ziro, Khonoma, Mawphlang and other homeland places), festival pages ("Celebrated by" links to the community), ⌘K search (community names), the footer ("Tribes & cultures") and the Festivals page. `/northeast#cultural-map` now goes to `/cultures`.
  - The state guide's must-see grid and sources list are now shared components (`src/components/guides/`).
  - Assistant help has a "Tribes and cultures" article (redeploy and re-run `kb-ingest`).
  - Tests: community data (sourced, valid states, phrases carry a source) and the lookups.
  - Follow-ups: community-run homestays and experiences on each page arrive with P5; next communities (the masterplan lists Ao, Monpa, Mishing) are best written with a community reviewer. `useTripPrefill`'s `?festival=` branch has no caller now that the map is gone; tidy it in P4.5.

## Phase 4 — Plan
- [x] **P4.1 `/plan` with 3 tabs** (Route · Days · Budget) and the side panels moved into one "Trip tools" sheet. Split `PlanTrip.tsx`, `ExportDialog.tsx` and `RouteIntelPanel.tsx`. Done 2026-11-08.
  - `/plan` has three tabs: Route · Days · Budget (plus Map on tablets). The ten old tabs went like this:
    - AI Plan, Co-Pilot and Suggest moved into a **Co-pilot** sheet (Itinerary · Ask · Suggest stops); P4.2 merges them into one conversation.
    - The side column (trip manager, settings, overview, weather, permits, road watch, offline kit) is now a **Trip tools** sheet, opened from the header.
    - Budget shows the fuel estimate from the route before the AI breakdown.
    - Transport moved to the Stays page (`/stays#transport`), linked from Trip tools.
    - Hidden Gems is gone. Its "curated spots" were unsourced and partly wrong (a made-up "UNESCO Buffer Zone" GI tag for Ziro), so `CulturalSpotlight` is deleted.
  - **"Plan a trip" arrives pre-filled** (`src/lib/planner/prefill.ts`, `useTripPrefill`):
    - Place, stay and festival links carry the destination's coordinates, so the route draws at once. Name-only links (state guides, culture pages, guides) are geocoded.
    - With a destination and no start, the planner asks for the rider's location and uses it as the start. If they deny or it times out, the start stays empty with a "Set your starting point" note.
    - Festival links also set the dates and a title ("Hornbill Festival trip").
    - The planner keeps no draft between pages, so there's nothing to overwrite; the confirm step wasn't needed.
  - **`/plan?trip=<id>` opens that saved trip** (it was ignored before), so the home "Your next trip" card links to it again.
  - Fixed: the route form ignored the first waypoint change after mounting (a one-shot "skip" flag in `RoutePlanner`). A prefilled destination showed on the map but not in the form, and typing a start then wiped it. It now skips only its own changes echoing back.
  - **Split:**
    - `PlanTrip.tsx` 749 → 268 lines, with the layout pieces in `components/planner/layout/`.
    - `ExportDialog.tsx` 1,405 → 133, with the rest in `planner/export/`: data, days, model, PDF, Word, preview. The PDF and Word builders load only when you export.
    - `RouteIntelPanel.tsx` 787 → 440, with the rest in `planner/routeIntel/`.
    - The planner chunk dropped from 146 to 134 KB gzip.
  - Fixed in the export:
    - The permit section had old fees and a non-government Arunachal link (`arunachalilp.com`). It now uses the same permit data as the state guides.
    - The title editor lost focus after every keystroke.
    - Word export now escapes trip and AI text.
  - Assistant help articles describe the new layout (redeploy and re-run `kb-ingest`).
  - Tests: `planLink` / `readPrefill` / waypoint helpers, and the festival plan link.
  - Not checked in a browser: `/plan?trip=` (it needs a signed-in account with saved trips). The export's state emergency phone numbers are unverified hardcoded data; check them in P7.3.
- [x] **P4.2 AI Co-pilot drawer** that merges AI itinerary, Co-pilot, Suggest and Optimize. Done 2026-11-08.
  - The Co-pilot sheet is **one conversation** (`useCopilotThread`, `planner/copilot/ThreadCards.tsx`). Three buttons post results into the same thread:
    - **Draft my days** streams the itinerary as a card; "Put these days in Days" imports it.
    - **Suggest stops** gives place ideas, each with an "Add" button.
    - **Best stop order** shows the new order with Use this order / Undo.
  - Free questions go to `ai-copilot` as before. Each card goes into the history as a short summary, so follow-ups ("make day 2 shorter") know what was drafted, suggested or applied. The thread survives closing the sheet; "Start over" clears it.
  - **Optimize no longer uses AI.** The old `optimize-route` asked Gemini to reorder the stops, applied the result without a preview and toasted "savings" percentages the model made up. Now `lib/planner/stopOrder.ts` solves it on the device:
    - exact for up to 8 stops, nearest-neighbour + 2-opt beyond that; start and end stay fixed;
    - it shows the straight-line km saved, then the real road km once the route redraws (checked in a browser: Guwahati → Sivasagar → Nagaon → Jorhat → Dibrugarh went from 931 to 445 road km), with Undo;
    - Apply and Undo refuse if the route changed in between.
    - The "AI Optimize" button in Trip tools is gone (Save is full-width now). `supabase/functions/optimize-route` and its config entry are deleted.
  - **Suggest stops follows the route.** `ai-recommend-destinations` now gets the route's stops: it suggests places on the route or a short detour away, and never one already on the trip. The old card said "Plan this route" but only added a stop; it now says "Add".
  - Co-pilot "Add to route" looks the place up on the map first. Before, it added the stop at 0,0, so it never drew. If the lookup fails, the stop is still added and a toast says to pick it in Route.
  - Removed: `CoPilotPanel`, `AIItineraryTabPanel`, `RecommendationsTabPanel`, the old optimize state (`canOptimizeRoute`, `unresolvedWaypoints`) and `aiItineraryAsDays`.
  - Help articles (`kb-ingest`) describe the one conversation.
  - Tests: `stopOrder` (zig-zag fixed, good order kept, heuristic matches exact on 10 stops, reasons it can't reorder).
  - **Deploy:** `ai-recommend-destinations` and `kb-ingest` (then re-run ingest). Delete the deployed function with `supabase functions delete optimize-route`.
  - Not checked in a browser: the three AI calls (they need a signed-in account). Checked: the empty state, Best stop order (apply, undo, too few stops) and the "set your dates" message, on desktop and phone.
- [x] **P4.3 `/permits` hub.** An ILP/RAP/PAP wizard that merges PermitGate, ILPDraftGenerator, PermitStatusTracker and the check-gates map. Done 2026-11-08.
  - `/permits` has three parts:
    - **"Which permits does my trip need?"**: pick states and Indian or foreign. Each permit shows its fee, validity, how to apply, "Have these ready", the official apply button, and a link to the state guide's sources. States that need nothing say so in one line.
    - **My permits**: the tracker, signed in.
    - **ILP check gates** map.
  - The picks live in the URL (`?states=arunachal-pradesh,nagaland&who=foreign`). The planner's permit banner is now a short notice: "What to apply for and how" opens the wizard with the route's states picked. (The old pop-up repeated the same data.)
  - **One permit source:** `src/data/permits.ts` (moved out of `PermitGate`) has `PERMIT_DATA`, `detectPermitStates`, `permitsFor`, `permitsLink` and `readPermitStates`. The export and the planner read it too. Foreign nationals: PAP for Arunachal, Manipur and Mizoram; Nagaland ILP + PAP; RAP for Sikkim (needed to enter at all); e-FRRO links.
  - **Tracker rebuilt** (`components/permits/PermitTracker`, `usePermitTracker` on react-query), same `permit_status` table, in `/permits` and `/me`:
    - "Track this permit" on each wizard card adds it.
    - "I've got it" asks for the valid-until date printed on the permit. The old tracker guessed 15 or 30 days, so Arunachal's 3- and 14-day permits got wrong dates.
    - Reminders show on each permit (trip in 7 days and not sorted, expiring in 3 days, expired) instead of toasts on every visit.
  - **ILP draft generator removed** (your call, 2026-11-08). Every state applies only on its own portal, so the PDF couldn't be submitted anywhere, and it asked for PAN, which no state wants. "Have these ready" plus the portal link replaces it. Also deleted: AI ID scanning (`ocr-aadhaar` function + config) and `confetti-burst`. The document vault in `/me` stays.
  - **Inter-state checkpoint list removed** (`CheckpointTracker`, P1.1 rule). Its `border_checkpoints` seed was unsourced and partly wrong: "Jiribam Gate" as Assam → Manipur, "Jatinga Check Post" for Mizoram (the gate is Vairengte), made-up wait times. Its "which is faster?" poll saved nothing. `/northeast#checkpoints` now goes to `/permits#check`.
  - Help article (`kb-ingest`) rewritten.
  - Tests: permit data (every permit state has an entry, https links), `permitsFor` (Indian, foreign, Sikkim, unknown states), URL round trip, route detection, reminders.
  - **Deploy:** `kb-ingest`, then re-run ingest. Delete the deployed `ocr-aadhaar` function after this merges.
  - **Follow-up:** drop the unused `border_checkpoints` table in a migration.
  - Checked in a browser: the wizard (Indian and foreign, toggling states, URL kept), the signed-out tracker prompt, the old checkpoint link, and phone width with no sideways scroll. Not checked: the signed-in tracker (needs an account).
- [x] **P4.4 Trip templates:** 5 curated real routes, each cloned in one tap. Done 2026-11-08.
  - `src/data/tripTemplates.ts` holds 5 templates, each with ordered stops (hardcoded coordinates) and a day-by-day plan: end town, rough km and riding hours, things to see, one practical note. No prices; Days uses its usual estimate.
    1. **Over Sela Pass to Tawang** (6 days, loop): Guwahati → Bhalukpong → Dirang → Tawang (rest day) → Bomdila → Guwahati.
    2. **Meghalaya loop** (4 days): Guwahati → Shillong → Sohra → Dawki → Mawlynnong → Guwahati.
    3. **Ziro Valley to Mechuka** (7 days): Guwahati → Itanagar → Ziro (rest day) → Daporijo → Aalo → Mechuka (rest day).
    4. **Kohima and the Hornbill run** (4 days, loop): Dimapur → Kohima → Kisama → Khonoma → Dimapur.
    5. **Kaziranga, Majuli and Upper Assam** (5 days): Guwahati → Kaziranga → Jorhat → Majuli → Sivasagar.
  - **Review before merge:** I drafted these (your call, 2026-11-08). Check the km/hours, the notes (Bhalukpong ILP gate, the Bum La pass from the Tawang DC, Kaziranga's November–April season, the Neamati ferry) and the stop coordinates.
  - **One tap:** `/plan?template=<id>` (`readPrefill` → `useTripPrefill`) fills in the title, every stop and the days. Nothing is saved until the rider presses Save, which makes it their own trip. An unknown id shows a toast.
  - **Start from my location:** after a template loads, its toast offers "Start from my location". Location is asked for only on that tap. The rider's location becomes the start and the template's start town (Guwahati/Dimapur) becomes the next stop. A ride-in Day 1 goes first: straight-line km, "Night in Guwahati", and a note to split it if it's more than a day. The template days follow unchanged (`withRiderStart`). Within 30 km of the start, nothing changes; if location is denied, a toast says to type a start in Route. The locate helper moved to `src/lib/planner/locate.ts`.
  - Fixed: Days rebuilt its plan as soon as the route distance arrived, so an imported plan could be wiped. It now keeps an imported plan until the stops change (`DayByDay` fingerprint).
  - Home cards show loops, distinct stops and total km. The permit link now goes to `/permits`.
  - Known: the map draws Majuli by road, not by the ferry, so its real-road total runs high. The day note says so.
  - Tests: 5 templates, start and end match the stops, coordinates in the Northeast, every day ends at a stop, the waypoint and day shapes, and the link round trip.
  - Checked in a browser at 1280 and 375: home → Tawang template → 6 stops, route drawn (938 road km), all 6 days in Days. Start from my location with a pretend location: Kolkata → 7 stops and 7 days, the route drawn from Kolkata; Guwahati → unchanged; denied → toast, unchanged. No page errors and no sideways scroll.
- [x] **P4.5 Public trip share page** with an OG image. Done 2026-11-08.
  - **Share dialog** (planner → Share, saved trips only): one switch, "Anyone with the link can see it", off by default. On: the link with Copy, WhatsApp, the phone's share sheet and "Open the page", plus "What people see". Off and on again keeps the same link.
  - **`/t/<slug>`** (`src/pages/SharedTrip.tsx`): route map (`components/share/RouteMap.tsx`, dashed straight lines if no road line was saved), numbered stops, day cards, "Copy this trip" (owner: "Edit in planner"). Wrong slug or sharing off: "This trip isn't shared".
  - **Copy this trip:** `/plan?shared=<slug>` fills the title, stops and days; costs re-estimated from km. Nothing saved until Save.
  - **Privacy** (migration `20261108120000_trip_share`, applied 2026-11-08): `share_slug` + `share_image` on `trips`; the old "Public trips are viewable by everyone" policy (whole row: dates, budget, travellers) is dropped. The page reads `get_shared_trip(slug)`, which returns only title, stops, route, days without dates or item costs, and the author's name and photo. `shared_trip_count(user)` feeds the profile count. Checked read-only against all 6 real trips: no dates or costs in the output.
  - **Link preview:** a 1200×630 JPEG (~47 KB) drawn in the browser (`lib/share/drawShareImage.ts`) when sharing turns on, uploaded to the public `trip-share` bucket (own folder only, 1 MB cap). Redrawn only when the title, stops, days or km change; the old file is deleted. `netlify/edge-functions/trip-share.ts` writes the trip's title, summary and image into index.html for `/t/*`, so WhatsApp etc. show the card; on any failure it serves the page unchanged. Needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` available to Functions in Netlify.
  - Fixed: every save (autosave too) wrote `is_public: false`. The old Share button copied a dead `/trip/<id>` link (removed, with the unused `shareTripLink`).
  - Fixed: opening a saved trip threw away its days. Days rebuilt them from distance (400 km/day) and autosave saved that over the rider's plan. PlanTrip now loads the saved days.
  - Tests: slugs match the DB check, parsing, summary text, fingerprint, copy link and waypoints, meta injection against the real index.html (escaping, one tag each, site image kept when none), route projection. Edge function: Deno type-check, plus a run with a mocked context (real slug rewritten; unknown, bad and empty slugs untouched).
  - Checked in a browser at 1280 and 375 with a test session and mocked Supabase: share on (one upload, link), reopen (no re-upload unless the trip changed), owner and stranger views, no dates, budget or costs on the page, copy (stops, 4 days, no ₹0), share off ("isn't shared"), bad copy link (toast). No page errors, no sideways scroll.
  - **Follow-ups:** the "Trips with published diary entries are viewable" policy still exposes whole trip rows (fix with P6.6 Stories). Seen live 2026-11-08: the WhatsApp card shows the trip's route image (needed an owner SELECT policy on `trip-share`, PR #31).
- [ ] **→ M1 Honest Beta:** invite 20–50 real riders and hosts and collect feedback.

## Phase 5 — Stays & Local
- [x] **P5.1 Listing types on `stays`:** homestay, camp, guesthouse, bike rental, car/taxi, guide, experience. Migrate the rental and pilot data. Done 2026-11-08.
  - **One table:** `stays` gained `listing_type` (homestay · camp · guesthouse · vehicle_rental · guide · experience), plus `address`, `hours`, `website` (https only) and, for rentals only, `vehicles` (car/bike) and `drive_mode` (self_drive · with_driver · both). Bike rental and car/taxi are one type, `vehicle_rental`: most agencies rent both, so the vehicles column says which and the filters use it. Taxi = with driver. `stay_type` (bamboo hut, treehouse…) is now only for stays (homestay, camp, guesthouse); eco camps became `camp`. Checks in the DB enforce all of this. Migration `20261108170000_listing_types`.
  - **Data moved:** the 19 Guwahati rental agencies from `rental-data.ts` are now verified `vehicle_rental` listings (the seed skips names already there, so it's safe to rerun). The file is gone. Pilot data: none left to move (`SAMPLE_PILOTS` was fake and deleted in P2).
  - **Code:** `useStays`, the home page's featured stays, the stays map and the night halts ask only for stay types, so rentals never show as homestays. `useRentals()` + `lib/listings/rentals.ts` (mapping, filters, WhatsApp number) feed the rentals section on `/stays`. `stayLabel()` names a stay by its kind, else its listing type ("Guesthouse"). Add-a-homestay sends the matching listing type. Admin shows the type.
  - Tests: mapping, filters (a car-and-bike agency shows under both; "both" drive mode under either switch), labels, the TS list matches the DB check, no middleman number in the seed. Migration dry-run in PGlite on the original table: old rows kept, eco camp → camp, 19 rentals, rerun adds none, six bad rows rejected.
  - Checked in a browser at 1280 and 375 with mocked listings: counts right for self-drive (3), bikes (2) and with driver (2); every stays query filtered by type; no rentals on the home page; no page errors, no sideways scroll.
  - Follow-ups: guides and experiences have no data and no add flow yet (host onboarding, P5.4); `rental_leads.vehicle_id` now holds the listing id (old leads keep the old text ids).
- [x] **P5.2 Stays browse:** filters, map and the listing page. Done 2026-11-08.
  - **`/stays`** rebuilt on the design kit, laid out like Explore: list + sticky map on desktop, a list/map switch on phones. Filters live in the URL so a filtered view can be shared (`?q=&state=&kind=homestay|camp|guesthouse&has=bike,hotwater,fire,signal&view=map`). State and kind chips show honest counts. On desktop the list follows the map view; stays with no pin are listed after the ones in view and counted ("2 not on the map yet"). Mapbox is only loaded when the map is on screen (not on phones in list view). Rentals stay below (`#transport`) and each agency card now links to its page.
  - **Listing page** `/stays/<name>-<id>` for every listing type (stays and rentals). The id is what counts: a bare id or an old name moves to the current URL. It shows the trust badge, call / WhatsApp (verified only; rentals get WhatsApp only on a mobile number), plan a route, share, the Biker truth list (crossed out = not there; "signal not reported" when unknown), a map pin or an honest "not on the map yet", quick facts (address, price per night, hours, vehicles, driving, host, https-only website) and more verified stays in the state. Pending listings (only visible to whoever added them, by RLS) say so and hide contact. No placeholder hero when there's no photo. JSON-LD only for verified listings.
  - `StayCard` now wraps the design-system `ListingCard` and opens the listing page. Fixed: while stays loaded, the page showed "0 stays" (placeholder data counted as loaded).
  - Tests: listing URLs (slugs, accents, bare/old ids, round trip), filters (state, kind, every amenity, search across host and community), contact only when verified, number normalising, https-only websites.
  - Checked in a browser at 1280 and 375 with mocked listings: counts and URL params for kind, amenities and state; empty states; listing pages for a stay, a camp with website, an unmapped guesthouse, a pending homestay (no contact), a rental and a missing/bad link; slug redirects. No page errors, no sideways scroll.
  - Follow-ups found in review: the header still treated `/stays` as a dark-hero page, so the nav was light-on-paper until you scrolled. The dark-hero mode is removed (no page uses it now). **Add a homestay now asks where it is:** search the village, "I'm here now" or tap the map, then drag the pin; the pin suggests the village and state unless the user typed their own, and the stay is saved with `latitude`/`longitude`. A pin is required (unless Mapbox isn't configured). The search + pin block is now a shared `LocationPicker` (`components/maps`), also used by Add a place; Enter in its search picks the first result instead of submitting the form.
  - Live data today: no verified stays yet (1 pending homestay; 19 rentals, none with a map pin). Real stays arrive with P5.7.
  - Follow-up: submissions made before the pin (e.g. Lama's homestay, Shergaon) have no location. Set it at review; admin has no pin editor yet.
  - **Street maps** (2026-11-08, own PR): every map now uses Mapbox Streets (reads like Google Maps) instead of Outdoors/terrain, including the static map images. The pin picker and the place/stay page maps have a Map / Satellite switch, and the planner's style button cycles Map → Satellite → Terrain → Dark.
  - **More detail:** stay maps open at street level (zoom 15) and the pin picker flies to zoom 16. Stay and place pages have "Directions in Google Maps"; the pin picker has "Check this spot in Google Maps"; stays with no pin get "Search on Google Maps". These are plain links: no key, no cost. Mapbox Standard was compared with Streets in Shillong, Dawki and Shergaon: same data, no more detail, so we stay on Streets. Rural gaps (e.g. Shergaon is blank at street level) come from missing OpenStreetMap data, not the style.
- [x] **P5.3 Enquiry flow:** WhatsApp/call deep link plus a logged enquiry (`rental_leads` → enquiries). Done 2026-11-08.
  - **`enquiries` table** (migration `20261108190000_enquiries.sql`, applied to production 2026-11-08 and checked: history row, policies, triggers, API): `rental_leads` renamed and generalised: `listing_id` (→ `stays`), `channel` (whatsapp/call), start/end dates, guests, destination, drive mode, message, `reference` (`TW-XXXXXXXX`, unique). Travellers log only their own enquiries, only to verified listings, at most 30 a day; they see only their own; admins see all. Old leads were linked to their listing where the id matched.
  - **Closed two leaks:** any `vendor` account could read every lead, and each new lead notified 10 arbitrary users (vehicle, destination, reference). Vendor policies, the notify and vendor-update triggers, the claim columns and the realtime feed are gone. Nobody held the vendor role.
  - **Listing page:** WhatsApp opens a short form (check-in/out or pickup/return, guests, destination and driving for rentals, a note), then WhatsApp with the message written; signed-in travellers get a reference in the message and a "You messaged them on … · ref …" line on the page. Call is logged on tap. Guests still reach the host, just without a record (a sign-in link explains why).
  - **Cards and the rentals form** log calls and WhatsApp taps through the same hook (`useContactHost`); the chat opens first, inside the tap, so pop-up blockers allow it and a failed log never blocks contact.
  - **`/vendor-dashboard` retired** (redirects to `/stays`): it depended on the read-all vendor policy. Hosts see enquiries for their own listings in P5.4.
  - Tests: references, nights and date checks, stay/rental messages, contact rules, row mapping. The migration was run against a local Postgres copy of the old table: inserts to pending listings, for other users, with bad references, backwards dates, duplicate references or a preset status are refused; updates do nothing; a vendor sees nothing; the 31st enquiry in a day is refused.
  - Checked in a browser at 1280 and 375 (signed in) and as a guest: dialog, WhatsApp text, logged row, history line, call logging, card button, rentals form and voucher.
- [x] **P5.4 Host onboarding and `/host` dashboard**, with a host role check and each listing's enquiries (`enquiries.listing_id`). Replaces the retired VendorDashboard. Done 2026-11-09.
  - **Ownership, not a role:** `stays.owner_id` is the host (separate from `submitted_by`, who may be a traveller). The dashboard is for anyone signed in; it shows the listings they own. No `host` role was added: owning a listing is the check, enforced by RLS.
  - **Two ways in** (`/host`): *List your place* (the add form with `asHost`: sets `owner_id`, phone required, admin calls before approving) or *claim* a verified listing nobody manages (`listing_claims`: phone, relation, note). Admin calls the number already on the listing and approves with `review_listing_claim` (sets the owner, rejects rival claims, notifies the claimant). "Is this your place? Claim it for free" on listing pages links to `/host?claim=<id>`.
  - **Edit page** `/host/listings/:id`: name, kind, description, season note, prices, biker truth, vehicles and driving (rentals), contact, hours, website, village/state/address, map pin, and up to 8 photos (resized to 1600 px JPEG in the browser; `listing-photos` bucket under `<listing id>/`; first is the cover and syncs `image_url`). Edits go live at once; **a new phone or WhatsApp number on a live listing waits in `pending_host_*`** until an admin approves it (a trigger blocks direct changes, and status/owner/type changes, for non-admins).
  - **Demand:** per-listing views (`listing_views`, counted by `record_listing_view`, once per browser session, not the host's own views, verified listings only) and WhatsApp/call enquiries over 30 days on the dashboard; the full enquiry list (dates, guests, note, reference) on the edit page. A new enquiry notifies the host.
  - **Admin:** "Host requests" at the top of Stays: claims (claimant's number, the listing's number, relation, note) and number changes (old → new). Pending stays added by their host are tagged. The tab badge counts them.
  - Listing page: photo gallery, season note, "Edit your listing" for the host. Links: account menu, mobile menu, footer ("For hosts"), and "Run a homestay?" on `/stays`. `/vendor-dashboard` now redirects to `/host`.
  - Migration `20261109120000_host_dashboard.sql` (applied to production 2026-11-09 and checked: history row, columns, policies, triggers, functions, bucket and storage policies, API), tested on a local Postgres copy: claims (duplicate, bad phone, self-approval refused; approval sets the owner, rejects the rival and notifies), host edits (status/owner/live phone/foreign photo/foreign cover refused; pending number allowed), uploads only to the host's own folder, own-place submission only as yourself, views (host's own and pending listings not counted), enquiry notification, host sees their listing's enquiries. Found and fixed on the way: inside the storage policy, `name` resolved to `stays.name`, so uploads were refused.
  - Tests: photo URLs and cover, resize maths, reorder, stats, contact-change rules, form validation and the update for stays and rentals. Checked in a browser at 1280 and 375 (new host, host with a listing, admin): claim search and dialog, `?claim=` link, list-your-place form, dashboard stats, edit and save (live listing's new number held for review), photo upload, enquiries, the public page as host and as a stranger, a non-owner opening the edit page, admin approving a claim and a number.
  - Follow-ups: hosts can't yet mark an enquiry as replied/booked; views aren't bot-filtered (one per browser session); old `image_url`-only listings keep that photo until the host adds their own.
- [x] **P5.5 Verified Host flow** and badge. Done 2026-11-09.
  - **What the badge means:** the listing's "Verified" means the team reviewed the listing; "Verified host" means the team checked who runs it. Every host already passed the P5.4 phone check; for the badge an admin video-calls the listing's number and sees a government photo ID (required), plus a homestay/business registration or an in-person visit where there is one. **No documents are stored** (no ID scans to leak; DPDP); only which checks were done and when (`stays.host_verified_at`, `stays.host_checks`). Shown to travellers as "ID and registration checked by TripWeave, Nov 2026".
  - **Flow:** the host asks from `/host` ("Get verified" on a live listing, with a best-time-to-call note) → `host_verification_requests` → admin approves with the checks (`review_host_verification`; ID required, requester must still own the listing) or rejects with a reason the host sees → the host is notified and can ask again. Admin can **revoke** from the Live list with a reason (`revoke_host_verification`); the request log keeps who decided and why (the admin's id never sits on the public listing). A new owner, or the owner's account being deleted, clears the badge (trigger). Hosts can't set the badge themselves (guard trigger and insert policy).
  - **Where it shows:** listing page header plus a "Verified host." line by the facts, the host block on stay cards, the host dashboard and edit page. Dashboard cards show where each listing stands: eligible, requested, verified, or rejected/revoked with the reason.
  - **Enquiry status (P5.4 follow-up):** hosts mark each enquiry New / Replied / Booked / Didn't work out on the edit page (`set_enquiry_status`, own listings only; `enquiries.status` now has a check constraint). The header counts the ones still new.
  - Migration `20261109180000_verified_host.sql` (applied to production 2026-11-09 and checked: history row, columns, constraints, RLS and policies, functions, trigger, updated guard, no anon execute, API), tested on a local Postgres copy (19 cases): request rules (not live, not yours, pre-approved, duplicate, already verified), host can't set the badge or insert with it, other users can't see requests, approve needs ID / known checks / current owner, reject and revoke need a reason, owner change and account deletion clear the badge, enquiry status only by the listing's host, notifications.
  - Tests: badge line, dashboard state, enquiry status guard (found `in` accepting `toString`). Checked in a browser at 1280 and 375 (host and admin): request dialog, dashboard strips, header badges, status picker, public page and stay cards, admin approve/reject/revoke. Fixed on the way: host dashboard cards were 8 px wider than a 375 screen (grid item without `min-w-0`).
  - Follow-ups: a response-time line ("replies within a day") once enough enquiries carry a status; travellers don't see an enquiry's status yet.
- [x] **P5.6 Listing reviews.** Done 2026-11-09.
  - **Only real guests:** a traveller can review a listing only if they logged a Call/WhatsApp enquiry to it (P5.3), from their check-in date, or from the day after they got in touch if they gave no dates (days counted in IST). One review per person per listing; the host can't review their own. `can_review_listing(listing)` checks only the signed-in user, so it can't reveal who contacted whom (the first draft took a user id; caught in testing).
  - **"Stay confirmed by host"** on reviews whose enquiry the host marked Booked (P5.5). Set by the database at insert and kept in sync when the host changes the enquiry status; reviewers can't set it.
  - **Host reply:** one public reply per review (`reply_to_listing_review`), editable or removable; the traveller is notified of the first reply. A new review notifies the host.
  - **Ratings:** `stays.rating` / `review_count` kept by a trigger from real reviews (like places). The host guard now also blocks hosts from writing them (the refresh trigger opens it for its own update only). Shown in the listing header (links to reviews), on stay cards and home's featured stays, on the host dashboard, and as `aggregateRating` in the page's JSON-LD.
  - **Where:** a Reviews section on live listing pages (breakdown, form or an honest note on why you can't review yet, everyone's reviews); the host edit page shows the same list with Reply. Admins can delete any review there; reviewers edit or delete their own. The star display and breakdown moved to `components/reviews` and the place page uses them too.
  - Migration `20261109200000_listing_reviews.sql` (applied to production 2026-11-09 and checked: history row, RLS and 4 policies, rating columns, 7 functions, 4 triggers, updated guard, function grants, API with the reviewer embed), tested on a local Postgres copy (15 groups): every insert rule (no enquiry, too early, future check-in, own listing, pending listing, as someone else, forged reply/label, duplicate), reviewer edits keep the reply and label, host can't edit reviews or the rating, reply only by the host, label follows the enquiry status, deletes (own, admin, not others), rating recomputed through it all, notifications. Found and fixed: the review trigger needed owner rights to read enquiries.
  - Tests: review window (IST day boundaries, month ends), who sees what. Checked in a browser at 1280 and 375: traveller who can review (post, edit), dates not reached, no enquiry, host reply and remove, ratings on cards and dashboard.
  - Follow-ups: reporting a review goes with P6.5 (moderation queue); photos in reviews later.
- [ ] **P5.7 Seed the real stays list** (you provide it) as verified.
- [ ] **P5.8 Stays visual pass:** a photo-led look of its own instead of Explore's (large photo cards, rows such as "Bamboo huts" / "By the river", the map behind a floating Map button). Do it with the real seeded stays and photos from P5.7, not mock data.

## Phase 6 — Community
- [x] **P6.1 Community tabs:** Feed · Rides & Trips · Clubs · Stories. Done 2026-11-09.
  - **`/community`** now uses the design kit: a `PageHeader` ("You're never a stranger in the Northeast") with the greetings line kept from the old Hearth banner (removed), and an underline tab bar (WAI-ARIA tabs, arrow/Home/End keys, sticky under the header). The tab lives in `?tab=rides|clubs|stories` (none = feed), so tabs can be linked and survive refresh/back; unknown values fall back to the feed (`lib/community/tabs.ts`).
  - **Clubs:** real `communities` rows (`useClubs`, biggest first) as cards linking to `/community/:id`: name, kind and city, description, members, a Private tag. Live today: 0 clubs, so an honest empty state; starting a club comes with P6.2.
  - **Stories:** the 6 published guides as cards (state, title, excerpt, author, read time) with "Write a story" and "See all" to `/guides`. P6.6 finishes Guides → Stories.
  - Feed and Rides & Trips unchanged inside.
  - Tests: tab parsing and URL, member and meta labels. Checked in a browser at 1280 and 375 (and 320): every tab live, clubs with mocked rows, bad `?tab`, keyboard, story link and back. No page errors, no sideways scroll.
  - **Found:** the "ILP & Permit Guide" uses a Taj Mahal photo (wrong place). The feed's 24-hour photo ring is also called "stories" ("Sign in to see stories"), which now clashes with the Stories tab; rename it with P6.6.
- [x] **P6.2 Clubs directory**, creating a club, and community events with RSVPs (`event_rsvps`). Done 2026-11-09.
  - **Security fix first:** anyone signed in could add themselves to any club as `role = 'admin'`, which made them a moderator (edit the club, delete its posts) and skipped private-club approval; `anon` also held write grants on all four tables. Role and status now come from a trigger, never from the person joining; column grants limit what each table accepts. Live had 0 clubs, so nothing was exposed.
  - **Directory (Clubs tab):** search (name, city, summary), kind chips with counts (only kinds that exist), "Start a club" (signed out → sign-in and back). Kinds: biker club, travel group, trekking, photography, culture, other.
  - **Start / edit a club:** name, kind, city, summary, about, rules, private switch. The founder becomes admin (trigger); at most 3 new clubs per person per day. `member_count` = approved members, kept by a trigger.
  - **Club page (`/community/:id`)** rebuilt on the design kit: Events · Posts · Members · About. Public clubs: join or leave. Private clubs: ask to join → pending → an admin approves or declines; posts, events, RSVPs and members are members-only (the club's name and summary stay listed). Admins: join requests, make/remove admin, remove members, edit the club. The founder can't be demoted, removed or leave; they can delete the club. Only members post in a club.
  - **Events:** approved members create rides, meetups, treks and clean-ups (future start, optional end, meeting point, details, optional spots). The creator is marked going. Going / Interested toggles; "going" respects the spots limit (the event row is locked so two last-seat RSVPs can't both get in); no RSVP changes after an event ends. The creator or a club admin edits or deletes. Upcoming soonest first, then past events.
  - Migration `20261110120000_clubs_and_events.sql` (applied to production 2026-11-09 and checked: history row, 4 policies per club table + 5 on posts, 8 new triggers, 5 helper functions, no anon writes, column grants, constraints, API embeds of profiles; anon join refused), tested on a local Postgres copy of the live schema (37 scenarios): the old self-admin hole, forged role/status/member_count/creator, club rate limit, public join vs private request, who sees private posts/events/members/requests, approve/promote/remove, founder protections, event rules (members only, future only, type check, edit by creator or admin), RSVP capacity on insert and on switching to going, cascade on club delete.
  - Tests: club and event form checks, row conversion, directory filter and counts, upcoming/past split, RSVP counts and labels, error messages. Checked in a browser at 1280 and 375 with a signed-in mocked session: directory filters and search, start a club (validation → new club page), join, Interested → Going on a full-at-2 event, leave, private club ask → pending, admin approve, new event (past-date error, then create), edit prefill, founder delete, signed-out join → sign-in, missing club. No page errors, no sideways scroll.
  - Follow-ups: club cover photo upload (needs a storage bucket); notifications for join requests, approvals and new events go with P6.3; reporting clubs/events with P6.5.
- [x] **P6.3 Notifications centre** (the table and triggers already exist). Done 2026-11-09.
  - **`/notifications`** (signed in): All / Unread (`?show=unread`), grouped Today · Yesterday · This week · Earlier, 20 at a time with "Show older", mark all read, delete one. Tapping a notification opens what it's about and marks it read.
  - **Bell:** rows are now links, "See all notifications", and the unread badge counts every unread notification (it used to count only the latest 10). One realtime channel in the header instead of one per bell (desktop and mobile both mounted it).
  - **Where each one opens:** a new `link` column (in-app paths only, enforced in the database and again in the app); older rows get one from their type: posts → the new **`/community/post/:id`** page (comments open; private-club posts show "not found" to non-members), friend request → `/me?tab=friends`, accepted → the friend's profile, host/enquiry/review → `/host`. The club page's tabs now follow `?tab=` so links can open Members or Events.
  - **New notifications (P6.2 follow-ups):** a private-club join request tells the club's admins; an approval tells the member; a new event tells the club's members (not its creator), with date and meeting point. A host's reply to a review links to the listing.
  - **Fixed:** a comment on a cost-sharing post sent its author two notifications (old trigger dropped). `anon` had every privilege on the table; signed-in people can now only read, delete and mark read their own rows (no editing the text or the link, no inserts). Added indexes for the list and the unread count.
  - Migration `20261111120000_notifications_centre.sql`, tested on a local Postgres (15 scenarios: who gets each club notification, role change sends nothing, one notification per cost-sharing comment, review-reply link, outside links refused, own rows only, no edits to text/link/owner, no inserts, anon refused, trigger functions not callable, club delete cascade). Applied to production 2026-11-09 and checked: history row, `link` column and check, 2 new indexes, grants (authenticated: read, delete, update `is_read` only; anon none), the 2 club triggers, old cost-sharing trigger and function gone, the 6 existing rows kept.
  - Tests: links for every type, unsafe links ignored, kinds, time labels, day grouping by calendar day, club tab parsing. Checked in a browser at 1280 and 375 with a mocked session: page groups, unread filter, comment → post page with the thread open, missing post, bell → club Members tab, delete, mark all read, unread badge, signed out → sign-in. No page errors, no sideways scroll.
  - Live today: 6 notifications (friend requests only).
  - Follow-ups: push for these (P11.2); club declines, event changes and cancellations aren't announced yet; the old @mention matching by full name can ping the wrong person (look at it with P6.5).
- [x] **P6.4 Real Explorer Match:** opt-in; matches on interests + overlapping dates + region. Done 2026-11-09.
  - **Community → Explorer Match** (`/community?tab=match`, between Rides & Trips and Clubs). You post a **travel window**: 1–3 Northeast states, dates (up to 60 days, within the next year), how you're travelling (motorbike, car, bus / shared taxi, open) and an optional one-line note. Up to 3 upcoming windows; edit or remove any time. Dates can be copied from one of your own upcoming trips.
  - **Privacy:** trips stay private and are never read for matching. Only you can read your windows. Other people see one only through `explorer_matches()`, and only while they have an upcoming window of their own that overlaps yours in dates and states. No window = you're invisible and see nobody. Blocked people (either way) and suspended accounts never appear.
  - **Matches:** one card per person (their best-fitting window), best first: days together, states shared, interests shared (`profiles.interest_tags`, edited in Settings → Explorer Match Tags). Each card says why: "Both in Meghalaya", "4 days together · 12–15 Dec", "Both into Camping, Photography", "Both on a motorbike". Actions: **Say hi** sends a friend request with a prefilled note (messages need a friendship), or Message / Request sent / "They want to connect" if you're already linked; View profile; Report / Block. A nudge to add interests when you have none. Honest empty states: no window yet, and no matches yet.
  - Migration `20261113120000_explorer_match.sql`: `travel_windows` (owner-only RLS; signed-in people write only states, dates, mode, note; a trigger sets the owner, trims the note, sorts and dedupes states, refuses past dates, more than 3 upcoming windows, or more than 10 new a day) and `explorer_matches()`. Tested on a local Postgres (38 checks: every window rule, someone else's windows unreadable and uneditable, no window → no matches, signed-out refused, date and state overlap, overlap days and range, shared interests, friendship status, one row per person, blocks both ways, suspended hidden until it ends, past windows ignored, trigger not callable). Applied to production 2026-11-09 and checked: history row, RLS on with the 4 owner-only policies, the guard trigger, 4 indexes, grants (anon nothing; signed-in people can't set or change the owner), `explorer_matches()` callable only when signed in, guard function not callable. 0 windows so far.
  - Tests: window checks (mirroring the database), date ranges, state and mode labels, match reasons, say-hi note, error wording, the new tab. Checked in a browser at 1280 and 375 with a mocked session: empty state, form errors, dates from a trip, post → matches, reasons, say hi, edit, the 3-window limit, remove, signed out → sign-in. No page errors, no sideways scroll.
  - Live today: 1 of 11 profiles has interest tags, and nobody has a window, so it starts empty.
  - Follow-ups: notify people when a new window matches theirs (with push, P11.2); suggest matching club rides and events; the old `CompatibilityBadge` on trip-invite posts still scores interests on its own.
- [x] **P6.5 Report, block and a moderation queue.** Done 2026-11-09 (done before P6.4 so Explorer Match can leave blocked people out from the start).
  - **Report:** a "···" menu on posts, comments, profiles, messages (received ones), clubs, events, stay reviews and places. Pick a reason (spam, harassment, hate, sexual, violence, scam, false info, something else), add details, and optionally block the person too. One report per person per thing, 20 a day. The owner, a short copy of the content and its link are saved with the report, so it can still be reviewed after an edit or delete. You can't report your own things, or things you can't see.
  - **Block:** from the same menu, a profile or a chat, after a confirm. Between two people where either blocked the other, the database hides posts, comments and stories, refuses friend requests, follows, new chats, messages, comments and replies, and drops notifications. Blocking also ends the friendship, pending requests and follows. The blocked person isn't told and can't see the block. **Settings → Blocked** (`/me?tab=blocked`) lists them with Unblock. Profiles and chats show "You blocked X" with Unblock.
  - **Admin → Reports** (new first tab; the old road-reports tab is now "Road"): Open / Handled, one card per reported thing, reasons tallied, the saved copy, who reported and why, a note for the record. Actions: **Remove** (deletes it; every open report on it closes; reporters get a "We took down something you reported" notification), **Dismiss**, **Suspend** the author or account for 7 days, 30 days or permanently (signs them out everywhere; a token already issued lasts up to an hour), and a **Suspended accounts** list with Lift. Admins can't suspend themselves or other admins.
  - **Fixed on the way:** comments and photos on private-club posts were readable by anyone (only the post was hidden), and anyone could comment on a private-club post by its id. A private-club post sent its text to non-member friends in "new post" and mention notifications. "@Name" pinged up to 5 people sharing a name; it now pings only an exact, unique match, at most 10 per post. Comment and message failures used to fail silently; they now say why.
  - Migration `20261112120000_report_block_moderation.sql`, tested on a local Postgres copy of the live rules (90 checks: private-club leaks, mention matching, every block effect in both directions, reply-to-blocker, report snapshot/duplicate/own/invisible/rate limit/column grants, admin-only actions, remove for each type with cascades, dismiss, suspend/ban/lift and sign-out, admin protections, helpers not callable). Applied to production 2026-11-09 and checked: history row, both tables with RLS and their policies, the 9 replaced rules, 3 new triggers, function access (trigger helpers not callable; admin actions signed-in only and admin-checked inside), grants (anon nothing; signed-in people insert only `blocked_id` / `target_type, target_id, reason, details`, no report edits or deletes). Existing posts, comments, notifications and friend requests untouched.
  - Tests: reasons and draft checks, error wording, queue grouping and ordering, labels, the new notification kind. Checked in a browser at 1280 and 375 with mocked sessions: report with and without a reason, report + block, the post disappearing, duplicate report, profile block/unblock, Settings → Blocked, chat block and refused send, admin remove / suspend / lift / dismiss, signed-out report → sign-in. No page errors, no sideways scroll.
  - Follow-ups: auto-hide content after several reports (one admin for now); reporting trip-invite chats, SOS chat and 24-hour stories; owners can't delete their own comments from the UI; likes and reactions on private-club posts are still countable by anyone (ids only); link the report dialog to the community guidelines once P10.1 (PR #40) is merged.
- [ ] **P6.6 Guides become Stories**, and trip diary entries can be published there.

## Phase 7 — Road & safety (always free)
- [ ] **P7.1 `/road` hub**, with SOS reachable in 2 taps from anywhere.
- [ ] **P7.2 Live road conditions** (`road_reports` + road-scrape), replacing TelemetryHub. Fix the "Google Maps" label in Road Watch.
- [ ] **P7.3 Help points** (mechanics, puncture shops, fuel, ATM, hospital), crowd-added and verified. Replaces `emergencyMechanics.ts`.
- [ ] **P7.4 Fuel & Cash radar** and network coverage reports.
- [ ] **P7.5 Ride Mode:** a big-button, offline-first screen.
- [ ] **P7.6 "Tell home"** live trip sharing for family.

## Phase 8 — Profile (`/me`)
- [ ] **P8.1 `/me` restructure:** trips, documents and permits, garage, saved, settings.
- [ ] **P8.2 Real Passport:** stamps earned from completed trips and check-ins.
- [ ] **P8.3 Contributor credit:** places added and confirmed.
- [ ] **P8.4 Account deletion and data export.**

## Phase 9 — Monetisation
- [ ] **P9.1 `subscriptions` and `entitlements` tables**, a Razorpay Subscriptions webhook, and an entitlement check in `guard.ts` and the UI.
- [ ] **P9.2 Pricing page and Pro paywall touchpoints.** SOS and safety are never gated.
- [ ] **P9.3 Featured Host listings.**

## Phase 10 — Production launch
- [ ] **P10.1 Legal pages:** privacy, terms, community guidelines, cookie notice.
- [ ] **P10.2 Sentry** (frontend and edge functions) and privacy-friendly analytics.
- [ ] **P10.3 Prerender public content pages**, plus a sitemap and canonical URLs.
- [ ] **P10.4 Playwright smoke tests:** sign up, plan and save, enquire, post, SOS.
- [ ] **P10.5 Accessibility (axe, WCAG AA) and performance audit.**
- [ ] **P10.6 Staging Supabase project**, the custom domain, and branch protection on `main`.
- [ ] **→ M2 Public Launch**

## Phase 11 — Android app
- [ ] **P11.1 Capacitor Android build** with the Geolocation, Camera, Network and Haptics plugins wired.
- [ ] **P11.2 FCM push** and background location for "Tell home".
- [ ] **P11.3 Play Billing**, writing to the shared entitlements.
- [ ] **P11.4 Store listing**, the data-safety form and the closed testing track.
- [ ] **→ M3 Play Store**

## Phase 12 — Later
- [ ] i18n: Hindi, Assamese, Bengali.
- [ ] Real bookings with payments.
- [ ] State tourism and homestay association partnerships.
- [ ] iOS.

---

## Ongoing data tasks (when the relevant phase comes up)
- [ ] Review the Nagaland ILP gate coordinates against official district sources.
- [x] Verify `GEMINI_API_KEY` is set in Supabase secrets. (Confirmed 2026-11-07: embeddings work live.)
- [ ] Fix migration-history drift so `db push` is safe again (P10.6).
