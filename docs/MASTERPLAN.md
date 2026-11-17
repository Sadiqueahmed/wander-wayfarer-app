# Ridgeloom — Master Plan

> **Source of truth for product direction.** Approved 2026-11-06. The ordered task list lives in [`/TASKLIST.md`](../TASKLIST.md).
> Earlier sprint docs are kept in [`docs/archive/`](archive/).

## Vision
**One place for anyone travelling Northeast India by road.** Plan the route, find the offbeat places, stay with local homestays, meet people who travel the same way (riders, group trips, clubs), stay safe on remote roads, and experience the tribes and cultures of the region with respect. Northeast has huge offbeat potential and no dedicated platform. Ridgeloom exists to give its places, hosts and people the exposure they deserve.

**Two jobs, one product (agreed 2026-11-09):** the website is for planning, discovery, stays and community; the Android app is the **riding companion**. It's the same codebase (Capacitor), and its headline feature is **Ride together**: riders on the same route see each other live, with gap alerts, regroup points and an SOS that reaches the group first. It's built right after Phase 7 (see `TASKLIST.md`).

**Decisions locked (2026-11-06):**
- **Brand:** Ridgeloom everywhere.
- **Look:** warm editorial (NatGeo × Airbnb).
- **Hero user:** road travellers and riders.
- **Money:**
  - Hosts are connected directly, at zero commission.
  - Paid "Featured Host" listings and a traveller Pro subscription come later.
  - Real bookings with payment come after that.

## 1. Product principles (the "roots")
1. **Every screen earns its place.** It either helps someone travel the Northeast better or connects them to its people and places. Anything else is cut.
2. **Nothing fake, ever.** Show real data, or a warm empty state that invites a contribution ("Be the first to pin a waterfall here"). Never seeded numbers.
3. **Safety is never paywalled.** SOS, road alerts, permits, emergency numbers and offline emergency packs stay free forever.
4. **Locals first.** Zero commission for hosts. Hosts, guides and tribes are presented with their consent, with credit, and in their own words.
5. **Works with one bar of signal.** Offline-first for anything used on the road.
6. **One calm spotlight per page.** Use progressive disclosure and plain-language labels.

## 2. New information architecture

| Old surfaces | New home |
|---|---|
| `/destinations`, `/northeast`, culture tab, hidden-gems tab, pit stops | **Explore** (`/explore`) |
| `/plan` (10 tabs), `/ai-planner`, `/offline`, permits scattered in 4 places | **Plan** (`/plan`) + **Permits** (`/permits`) |
| `/stays`, `/campendium`, rentals tab, local pilots tab, vendor dashboard | **Stays & Local** (`/stays`) + **Host dashboard** (`/host`) |
| `/community` (Hearth), communities, rides, explorer match, messages, guides, reputation | **Community** (`/community`) |
| SOS buried in the biker map, road watch, incident reporter, mechanics, TelemetryHub | **Road** (`/road`, the "On the Road" hub) + **Ride Mode** |
| Profile hubs, passport, glovebox, garage, saved | **Profile** (`/me`) |

**Navigation:**
- **Desktop:** Explore · Plan · Stays · Community · Road, plus search (⌘K), notifications and avatar.
- **Mobile bottom tabs:** Home · Explore · Plan · Community · Me.
- **SOS:** a floating SOS button appears in Ride Mode and on `/road`.
- **Redirects** keep old links working: `/ai-planner→/plan?ai=1`, `/northeast→/explore`, `/destinations/:id→/explore/:slug`, `/campendium→/stays?type=camp`, `/reputation→/community`.
- **Naming:** user-facing labels are plain. "Hearth" survives only as the warm name of the community feed's tone and copy, never as a nav label.

## 3. Pillar-by-pillar: keep / fix / cut / add

### Explore — "Discover the Northeast"
- **Keep:** `destinations` table and detail pages, `nearby_destinations`, festival events, pit stops (renamed **Places**).
- **Fix:**
  - Merge `/destinations` and `/northeast` into one map + list explorer with filters for state, type (viewpoint, waterfall, village, trek, lake, monastery, campsite), season and "rider-friendly".
  - Give destination pages SEO slugs.
- **Cut:**
  - Regional Soundscapes (synthesized audio).
  - The decorative "Hidden Gem Unlock".
  - Hardcoded top-6 destinations and experiences arrays.
- **Add:**
  - **Community places**, using the agreed trust model: visible immediately, labelled "unverified" until confirmed (trust model agreed 2026-11-05; stays and anything with a phone number always need admin approval).
  - **Tribes & Cultures hub.** One page per community (e.g. Apatani, Khasi, Ao Naga, Monpa, Mishing) covering who they are, their festivals, etiquette, phrases, respectful-visit notes, and homestays and experiences run by community members. Content is sourced, credited and reviewed. This absorbs CulturalMap and LanguageEtiquetteHelper.
  - **Festival calendar** (`northeast_events` already exists), with "plan a trip around this".
  - **State guides** for the 8 states: permits, best season, road notes and must-sees.

### Plan — the core product
- **Keep:** route planner, route intel (fuel and food scarcity, AMS, daylight, scenic stops, events), night-halt drawer, Day-by-Day, AI itinerary, co-pilot, budget, offline packs, GPX and PDF export, collaborators, trips save/load.
- **Fix:**
  - **Cut `/plan` from 10 tabs to 3:** Route · Days · Budget.
  - **Move AI into one "Co-pilot" side drawer.** It merges AI Plan, Co-Pilot, Suggest and Optimize, because the drawer can generate, suggest and reorder.
  - Turn the side panels into a single collapsible "Trip tools" sheet.
  - Split the giant files: `PlanTrip.tsx` (764 lines), `ExportDialog.tsx` (1410), `RouteIntelPanel.tsx` (787).
- **Cut:**
  - Delete `/ai-planner` (mock).
  - Move the Local Pilots, Hidden Gems and Transport tabs out of the planner and into Stays & Local and Explore.
- **Add:**
  - **Trip templates:** curated, real routes such as the Tawang circuit, Meghalaya loop, Ziro–Mechuka and Nagaland Hornbill run. Each can be cloned in one tap.
  - **Permits hub (`/permits`):** a state-wise ILP/RAP/PAP wizard ("Which permits does my route need?"). It merges PermitGate, ILPDraftGenerator, PermitStatusTracker and the check-gates map.
  - **Trip sharing page:** a public read-only itinerary link with a nice OG image.

### Stays & Local — exposure for the people of the Northeast
- **Keep:** the `stays` table, Biker Truth badges, direct host connect, the AddHomestay flow, admin approval, the stays map.
- **Fix:**
  - One listing model with **types:** homestay, campsite, guesthouse, bike rental, car/taxi, local guide, experience (weaving, cooking, village walk, trek).
  - Today `stays`, `rental-data.ts` and `SAMPLE_PILOTS` are separate. Migrate to one `listings` table, or extend `stays` with `listing_type`. Decide during task P5.1; recommendation is to extend `stays`.
- **Cut:**
  - `/campendium` (trademark risk and off-region data).
  - Demo stays.
  - The fake "Book" toast.
  - The placeholder WhatsApp number.
- **Add:**
  - **Host onboarding and dashboard (`/host`).** Hosts claim and edit their listing, add photos, set seasons and prices, and see views and contact clicks. This replaces `VendorDashboard` and reuses `rental_leads` as **enquiries**.
  - **Verified Host** checks: an admin phone or video check, and a badge.
  - **Reviews** on listings, limited to travellers who enquired. A "stayed here" self-claim stays v1.
  - **Enquiry flow:** WhatsApp/call deep link plus a logged enquiry, so hosts see demand. There is no payment yet.

### Community — "you're never a stranger in the Northeast"
- **Keep:** the feed (posts, polls, reactions, stories, translate), rides and group trips, trip invites with chat, communities (`communities` table), messages, follows and friends, guides.
- **Fix:**
  - Community tabs become **Feed · Rides & Trips · Clubs · Stories**.
  - **Clubs directory:** browse and join biker clubs and interest groups. `/community/:id` already exists but has no list page.
  - Guides become **Stories** (travelogues), and trip diary entries can be published there.
  - Make **Explorer Match real.** Matching uses interest tags + overlapping travel dates + region, so you can find people heading the same way. It is opt-in and privacy-safe.
- **Cut:**
  - Hardcoded stats, the hardcoded Milestones and leaderboard, seeded stories and rides.
  - The `/reputation` page (slow and orphaned). The vibe score moves onto profiles.
  - Unused tables: `user_streaks`, `challenges`, `comment_reactions`, `bookmark_collections`.
- **Add:**
  - **Notifications centre.** The table and triggers exist; only the UI is missing.
  - Wire **community events + RSVPs** (`event_rsvps` exists but is unused).
  - **Moderation:** report a post or user, an admin queue, and blocking.

### Road — "On the Road" (safety, the riders' heart)
- **Keep:** SOS + SOS chat + push, road reports, road-traffic and road-scrape, checkpoints, the incident reporter, the survival PDF, offline trips.
- **Fix:**
  - Give **SOS** its own surface: a `/road` page and a floating button in Ride Mode. It must be reachable in 2 taps from anywhere.
  - Replace the TelemetryHub's fake pass data with live `road_reports` + road-scrape. Where there is no data, label it as "typical conditions".
- **Cut:** the placeholder mechanics list. Rebuild it as crowd-added, verified **Help points** (mechanics, puncture shops, fuel, ATMs, hospitals) using the community-places trust model.
- **Add:**
  - **Ride Mode:** a big-button, glanceable, offline-first screen showing next stop, fuel and cash ahead, weather, SOS and road alerts.
  - **"Tell home" live trip sharing:** a family link that shows the last-known location plus check-ins. This is the biggest emotional safety feature.
  - **Ride together** (2026-11-09): one live-location engine with "Tell home". Group rides on a shared route, positions shared only during the ride, "last seen" ages when signal drops, gap and stop alerts, regroup points, a sweep rider, SOS to the group first. Web first (screen open only), then background tracking in the Android app.
  - **Navigation is a hand-off.** We don't build turn-by-turn; we show what Google Maps doesn't (group, hazards, fuel, signal, ILP gates) and open Google Maps for directions.
  - **Fuel & Cash radar** and **network coverage reports** ("no signal from X to Y").

### Profile (`/me`)
- **Keep:** trips, document vault (`permit-documents`), permit status, garage, friend requests, settings, interest tags, badges (`user_badges` with triggers).
- **Fix:**
  - **Passport** stamps become real. They are earned from completed trips and check-ins, by state and place.
  - **Glovebox:** remove placeholder documents and show an empty state.
- **Add:** contributor credit (places added and confirmed), the Pro badge, account deletion and data export (needed for the Play Store and the DPDP Act).

### Global
- **Home:** guests see an editorial hero, trip templates, the festival calendar, featured community places and stays, and a community teaser. Signed-in users see the active trip, road alerts on their route, the next festival and their clubs' activity.
- **⌘K global search** across places, stays, trips, people and clubs.
- **AI assistant widget:** keep it, but fix the missing `kb_documents`/`kb_chunks`/`match_kb_chunks` migration first.
- **About:** the founder's real story ("built by a Northeast traveller, for travellers").

## 4. Monetisation (introduced after the product is real; Phase 9)
- **Parked until there's traction (2026-11-17):** no subscriptions before the closed beta and the public launch prove that riders use and recommend the app. The success numbers are in `TASKLIST.md` Phase 9.
- **Free forever:** planning (up to 3 saved trips), community, stays, enquiries, SOS and safety, basic AI (the current daily quotas).
- **Ridgeloom Pro** (suggested ₹149/mo or ₹999/yr; validate with users first):
  - Unlimited trips
  - Offline map and route-intel packs for whole regions
  - Unlimited AI co-pilot
  - GPX export, the printable trip book PDF and collaborative trips
  - "Tell home" with longer history
  - Pro badge and early access to group rides
- **Hosts:** a free listing is always available. **Featured Host** (suggested ₹299–499/mo) adds top placement, a featured badge and analytics.
- **No ad networks** (decision from 2026-11-05).
- **Payments:**
  - On the web, use **Razorpay Subscriptions**: a `subscriptions` table, a webhook edge function, and an `entitlements` check in `guard.ts` and the UI.
  - On Android, Play policy requires Play Billing for digital goods. India allows *user-choice billing*, but Google still takes a reduced fee. Plan to use Google Play Billing in the app via a RevenueCat-style abstraction, with both paths writing to the same `entitlements` table.

## 5. Design system (warm editorial)
- **Tokens** live in `tailwind.config.ts` and `index.css` only:
  - Paper `#FAF7F2`, espresso `#14120F`, amber `#D97706`, and Northeast earth tones (forest, river, clay).
  - A real dark mode.
  - Delete the coral and aurora palette and the `body::before` glow.
  - Replace about 600 inline hex values and about 790 inline `style={{}}` blocks.
- **Typography:** DM Serif Display for headings, Inter for body text, self-hosted. Indigenous script fonts load only on culture pages. `tabular-nums` is used for all figures.
- **Components:** a small, consistent library: PageHeader, Section, PlaceCard, ListingCard, TripCard, EmptyState (invites a contribution), StatPill, FilterBar, Sheet/Drawer, MapPanel. Use Lucide icons only, with zero emojis in the UI.
- **Imagery:** authentic, credited Northeast photography (`placePhotos.ts` pattern). Every image is lazy, sized and served as WebP.
- **Motion:** subtle; respect reduced-motion. Remove the splash loader.
- **Accessibility:** WCAG AA contrast, keyboard navigation, focus states. Every screen is checked at 375px.

## 6. Engineering foundation
- **Stay on Vite + React SPA + Supabase + Capacitor.** No framework migration, since it adds cost with no user value. For SEO, **prerender public content pages at build**: explore places, tribes, state guides, stays, stories and trip templates. Add a sitemap and canonical URLs.
- **Data layer:** React Query for all reads. Regenerate Supabase types and remove the `as any` casts. Turn on TS strict incrementally.
- **Performance:** route-level code splitting and lazy Mapbox, jsPDF and framer-motion. Entry bundle under 300 KB gzip (currently 2.7 MB).
- **Operations:**
  - Sentry for frontend and edge functions.
  - PostHog or Plausible analytics, to learn what to cut next.
  - A staging Supabase project and Netlify deploy previews.
  - Fix migration-history drift.
- **Quality:** CI already exists (typecheck, lint, test, build). Add Playwright smoke tests for the core flows: sign up, plan and save a trip, enquire about a stay, post, SOS.
- **Legal:** privacy policy, terms, a content and community guidelines page, cookie notice, and account deletion. These are required before Aadhaar/PII collection and before the Play Store.

