# TripWeave — Master Task List & Progress Dashboard

> **Current Progress**: ~92% Completed  
> **Repository**: `wander-wayfarer-app`  
> **Last Updated**: November 5, 2026  
> **Design Standard**: Warm paper canvas (`#FAF7F2`), deep mountain espresso (`#14120F`), subtle amber-gold accents (`#D97706` / `#F59E0B`), 100% professional Lucide vector icons (zero casual emojis), authentic adventure photography, tabular telemetry typography (`font-mono tabular-nums`), and Subtle Editorial Cultural Seals using native scripts (Meitei Mayek, Tibetan/Bhutia, Eastern Nagari/Assamese).

```
Progress: [██████████████████░░] ~92%
✅ Sprint 1: Full Independence, Auth Hash Capture & Northeast Geocoding Engine (100% DONE)
✅ Sprint 2 — Phase 3: Signed-In Traveler Command Center (100% DONE)
✅ Sprint 2 — Phase 4: Elevated Guest Discovery Portal (100% DONE)
✅ Sprint 2 — Phase 4B: The Community Hearth (/community) (100% DONE)
✅ Sprint 2 — Phase 4C: Explorer Profile & Digital Glovebox (/profile) (100% DONE)
✅ Sprint 2 — Phase 4E: Native Mobile App Shell & Bottom Navigation (100% DONE)
✅ Sprint 2 — Phase 4D: Northeast Stays & Viral Cottages Hub (/stays) (100% DONE)
🔄 Sprint 3: Route Intelligence, Multi-Route Engine & Survival Architecture (~85% DONE: 10/11 Phase 5 items; Phase 6 done)
⏳ Sprint 4: Design Standards Audit & Native Mobile In-Transit Packaging (IN PROGRESS / NEXT UP)
🔴 Security Hardening (audit 2026-11-05): 0/20 fixed; 2 critical, 5 high (DO FIRST, see section below)
```

---

## Sprint 1: Full Independence & Geocoding Engine (100% Complete)

| Component / Task | File(s) | Status | Notes |
| :--- | :--- | :---: | :--- |
| **Codebase Cleanse** | `.gitignore`, `index.html`, `.env` | ✅ Done | 0 Lovable references, removed `.lovable/` folder from disk & git |
| **Dynamic Auth Redirects** | `src/pages/AuthPage.tsx` | ✅ Done | Dynamic `window.location.origin` for email verifications & OAuth |
| **URL Hash Token Capture** | `src/providers/AuthProvider.tsx` | ✅ Done | Detects `#access_token=...`, `#type=signup`, silent history clean, welcome toast |
| **Live Database Health** | Supabase Project (`kdzydvomvwttkegnpyhb`) | ✅ Done | GoTrue v2.197.0 and PostgreSQL REST verified live (`profiles` & `trips`) |
| **Northeast Gazetteer Engine** | `src/lib/mapbox/northeast-gazetteer.ts` | ✅ Done | 25+ remote passes, valleys, dual names (*Cherrapunji ⇄ Sohra*, *Sela Pass*, *Ziro*, *Dzükou*) |
| **Soft Proximity Biasing** | `src/lib/mapbox/geocoding.ts` | ✅ Done | Prioritizes Northeast coordinates `[92.9376, 26.2006]` while retaining Pan-India coverage |
| **PlacesAutocomplete Overhaul** | `src/components/planner/PlacesAutocomplete.tsx` | ✅ Done | Keyboard scrolling, Lucide vector icons, altitude meters, permit tags |
| **Mapbox GL Architecture** | `mem/tech/mapping-architecture.md` | ✅ Done | Mapbox GL migration, Edge Function reverse-proxy, superclustering |

---

## Sprint 2: Core Elevation, Community Hearth & Mobile Readiness (100% Complete)

### ✅ Phase 3: The Signed-In Traveler Command Center (100% Complete)

- [x] **Dual-State Switcher (`src/pages/Index.tsx`)**
  - Dynamically reads `useAuth()` to switch between personal Command Center (signed-in) and editorial Discovery Portal (guest).
- [x] **Editorial Festival Spotlight (`src/components/home/FestivalSpotlight.tsx`)**
  - Single spotlight banner featuring *Hornbill Festival 2026*.
  - Live countdown ticker (`tabular-nums`), host venue badge, BYOT camping pass tags.
  - Dual action buttons: `Book Passes on BookMyShow ↗` and `Weave Route in TripWeave →` (pre-fills route in `/plan`).
  - Dismissable with `localStorage` persistence.
- [x] **Expedition Anchor (`src/components/home/ExpeditionAnchor.tsx`)**
  - Traveler greeting with explorer tier badge, active expedition card with waypoints, mileage counter, direct resume CTA.
  - Interactive empty-state tile for first-time travelers to launch a new route.
- [x] **Segmented Telemetry Hub (`src/components/home/TelemetryHub.tsx`)**
  - Single-row 3-pill tab switcher:
    - **Tab A — Mountain Passes (4 Cards)**: Sela Pass (13,700 ft), Bum La (15,200 ft), Zuluk Silk Route (9,400 ft), Dzükou Valley (8,000 ft) with live status indicators, Open-Meteo temperatures, and BRO road reports.
    - **Tab B — Road Hazards, Gate Timings & Rider Intel Drops**: Live road hazard notices (NH-29, NH-13), gate countdowns (Bhalukpong Gate), and crowdsourced rider intel micro-feed.
    - **Tab C — Northeast ILP State Matrix**: State-by-state permit rules (*Mandatory: Arunachal, Nagaland, Mizoram, Manipur*; *PAP: Sikkim*; *Free: Meghalaya, Assam, Tripura*) with 1-click official government portal links.
- [x] **Quick Action Launchers (`src/components/home/QuickActions.tsx`)**
  - 4 primary shortcuts: AI Itinerary Planner (`/ai-planner`), Northeast Explorer (`/northeast`), Campendium Wild Campsites (`/campendium`), Verified Local Guides (`/guides`).
- [x] **Recent Saved Expeditions Deck (`src/components/home/SavedExpeditions.tsx`)**
  - Live query from Supabase `trips` table with route cards, status indicators, destination chips, and resume-on-click navigation.

---

### ✅ Phase 4: The Elevated Guest Discovery Portal (100% Complete)

- [x] **Adventure Biker Hero (`src/components/home/GuestHero.tsx`)**
  - Authentic Himalayan motorcycle photography (`/images/biker_himalayas.jpg`).
  - Editorial headline: *"Plan roads most people never take."*
  - Floating trip search bar with Northeast-biased `PlacesAutocomplete`, date picker, rider count selector.
  - Seasonal feasibility badge with live monsoon advisory bar (🟢 *Dry & Optimal*, 🟡 *Challenging Slush*, 🔴 *Monsoon Washouts*).
- [x] **Northeast 8-State Circuit & Seasonal Wonders Showcase (`src/components/home/SeasonalShowcase.tsx`)**
  - Warm paper cards celebrating each state's authentic landscape and seasonal blooms.
  - State seasonality & optimal travel window matrix (`Oct–Apr`, `Nov–Apr`, `Sep–Oct`).
- [x] **Biker & Overland Travel Manifesto (`src/components/home/TravelManifesto.tsx`)**
  - Meghalaya canyon photography (`/images/biker_meghalaya.jpg`).
  - Core philosophy: slow-mountain terrain routing, offline survival mode, local guide empowerment.
- [x] **Curated Trust & Community Stories (`src/components/home/CommunityStories.tsx`)**
  - Real rider expedition logs, verified route badges, star ratings, and community quote cards.
- [x] **Compilation & Browser QA**
  - Verified `npx tsc --noEmit` zero errors; verified responsive UI and visual aesthetic.

---

### ✅ Phase 4B: The Community Hearth (`/community`) (100% Complete)

- [x] **"The Community Hearth" Atmosphere & Cultural Greeting Banner (`src/components/hearth/HearthGreeting.tsx`)**
  - Warm paper canvas (`#FAF7F2`), subtle ambient ember glow, and deep espresso typography (`#14120F`).
  - Native script typographic greeting ribbon: `নমস্কাৰ • Khublei • ꯈꯨꯔꯨꯃꯖꯔꯤ • བཀྲ་ཤིས་བདེ་ལེགས • Kene ase • Chibai` (*Assam • Meghalaya • Manipur • Sikkim/Arunachal • Nagaland • Mizoram*).
  - Welcoming message: *"Pull up a stool by the fire. You're never a stranger in the Northeast."*
- [x] **Pillar 1: Expedition Feed (`src/components/hearth/HearthExpeditionFeed.tsx`)**
  - Pre-seeded high-value story feed (*Sela Pass Morning Chai & Black Ice Warning*, *Ziro Apatani Harvest Campfire*, *Double-Decker Root Bridge Descent*, *Majuli Island Pottery Ferry Crossing*).
  - Real-time road drops, photo logs, "Clone Route to Planner" CTA, and Supabase live query fallback.
- [x] **Pillar 2: Rides & Group Trips (`src/components/hearth/HearthRidesHub.tsx`)**
  - Unified pack-riding hub merging Bikerhood + Group Trips.
  - Convoy codes, weekend group rides, vehicle type filters, and "Clone Route to Planner" CTA.
- [x] **Pillar 3: Explorer Match & Clubs (`src/components/hearth/HearthExplorerMatch.tsx`)**
  - Rider buddy matching by vehicle type (RE Himalayan, KTM Adv, 4x4, Solo Backpacker) and regional clubs.
- [x] **Pillar 4: Milestones & Leaderboard (`src/components/hearth/HearthMilestones.tsx`)**
  - Explorer stamps, community badges, and verified route contributions leaderboard.
- [x] **"Northeast Scout" Crowdsource Modal (`src/components/hearth/HearthScoutModal.tsx`)**
  - Quick 30-second submission modal: *Add a Family Homestay*, *Pin a Hidden Waterfall*, *Report Road / Landslide Intel*.
- [x] **Community Page Re-architecture (`src/pages/Community.tsx`)**
  - Seamless segmented tab switcher between all 4 pillars with active counter badges and instant tab routing.

---

### ✅ Phase 4C: The Explorer Profile & Digital Glovebox (`/profile`) (100% Complete)

- [x] **4-Hub Clean & Tidy Consolidation (`src/pages/Profile.tsx`)**
  - Re-architected from 8-tab sprawl into 4 clean primary hubs:
    1. **My Expeditions**: Explorer Passport + Trip Records.
    2. **Digital Glovebox & Permits**: Checkpost Quick-Pass, e-ILP Tracker, Document Vault, Recovery Directory.
    3. **Garage & Gear**: Vehicles/Specs + Group Rides/Convoys.
    4. **Account & Hearth Settings**: Profile credentials, Explorer Match tags, Rider friends.
  - Deep-linked sub-tabs within each hub; legacy `?tab=` query params map cleanly to new structure.
- [x] **Digital Glovebox / Army Checkpost Quick-Pass (`src/components/profile/DigitalGlovebox.tsx`)**
  - High-contrast offline credential card (Normal ⇄ High Contrast toggle).
  - Driver Identity (License, Blood Group, Aadhaar, SOS line), Vehicle RC (Registration, Model, Insurance, PUC), and e-ILP Gate Pass with native Tibetan script seal (བཀྲ་ཤིས་བདེ་ལེགས).
  - Full-screen QR scanner expansion modal for optical checkpoint verification.
  - Print / Save PDF support via `window.print()`.
- [x] **Northeast 8-State Explorer Passport (`src/components/profile/ExplorerPassport.tsx`)**
  - Tactile stamp book covering all 8 states with circular rubber-stamp visuals and native script seals.
  - Each stamp: state name, native script, checkpoint name, elevation (tabular-nums), coordinates, earned date, and historical lore.
  - Stamp detail inspection modal with route lore and "Weave Route to Checkpoint" CTA.
  - Passport cover header with golden progress bar and percentage telemetry.
- [x] **Offline Emergency Mechanic & Recovery Directory (`src/components/profile/MechanicDirectory.tsx`, `src/data/emergencyMechanics.ts`)**
  - 52 curated contacts across all 8 Northeast states.
  - State filter pills, service specialty filter (RE, KTM, 4x4 Recovery, Vulcanizing, Welding), and full-text search.
  - Each card: shop name, lead mechanic, state, town, elevation, specialties, location notes, and open 24x7 indicator.
  - 1-tap Call Now, WhatsApp direct message, and Copy Number actions.
  - Emergency Police/Ambulance 112 banner at top.

---

### ✅ Phase 4E: The Native Mobile App Shell & Adaptive Ergonomics (100% Complete)

- [x] **Mobile Safe Area CSS Utilities (`src/index.css`)**
  - Implemented `.pt-safe`, `.pb-safe`, `.pl-safe`, `.pr-safe`, `.top-safe`, `.bottom-safe`, `.min-h-screen-safe` using `env(safe-area-inset-*)`.
  - Ensures headers and navigation bars clear iPhone Dynamic Island, camera notches, and Android gesture navigation bars.
- [x] **Fixed Bottom Navigation Tab Bar (`src/components/navigation/MobileBottomNav.tsx`)**
  - Automatically mounted on mobile viewports (`md:hidden`) via `src/App.tsx`.
  - Native iOS/Android tab ergonomics positioned right in the thumb zone:
    `[ 🧭 Home ] [ 🗺️ Explore ] [ 📍 Plan ] [ 🔥 Hearth ] [ 👤 Profile ]`.
  - Amber-gold active tab indicator (`#D97706`), frosted glass background blur, and route-aware path highlighting.
  - Route auto-hiding on full-screen interactive navigation modes (`/plan`) and auth screens (`/auth`).
- [x] **Capacitor Mobile Packaging Configuration (`capacitor.config.ts`)**
  - Configure App ID (`com.tripweave.app`), app name, and web assets directory (`dist/`).
  - Capacitor 8 + Geolocation, Camera, Network, Haptics plugins installed; `cap:sync` / `cap:ios` / `cap:android` scripts; native permission entries documented in `docs/mobile-capacitor.md` (platform folders created on first `npx cap add ios|android`).

---

### ✅ Phase 4D: The Northeast Stays & Viral Cottages Hub (`/stays`) (100% Done)

- [x] **"As Seen on Reels / Viral Stays" Showcase**: Gallery of iconic stays (Shnongpdeng bamboo huts, Mawlynnong treehouses, Mechuka stream chalets, Ziro bamboo homestays, Pfütsero stone cottages, Loktak floating huts, Majuli eco-cottages).
- [x] **Mapbox GL Superclustering & Route Corridor Engine**: Cluster remote stays; fetch stays within active screen bounds or 10 km corridor of calculated route.
- [x] **Direct Host Connect (0% Commission)**: Host name, tribal background, direct phone and WhatsApp chat button.
- [x] **"Add a Homestay" Crowdsource Modal**: Fast 60-second submission for remote hosts and travelers stored in Supabase.
- [x] **Biker Truth Badges**: Gated bike parking, running hot water, evening fireplace, mobile network reliability.
- [x] **1-Click Planner Integration**: Drawer in `/plan` stops to select verified homestays as night halts.
- **Status note**: `/stays` has grid + clustered Mapbox map views (list follows the viewport); `/plan` Route tab has a Night Halts drawer listing stays within 10 km of the route in route order (`src/lib/geo/corridor.ts`, `nightHalt.ts`). Content is 7 clearly-labeled DEMO stays (`src/data/demoStays.ts`; contact disabled) until real listings exist. Migration `supabase/migrations/20261104120000_stays_hub.sql` applied to production 2026-11-04 (empty table, RLS verified: public sees only verified stays; anon inserts blocked).

---

## Sprint 3: Route Intelligence, Multi-Route Engine & Survival Architecture (In Progress)

### Phase 5: Trip Planner (`/plan`) Route Intelligence & Multi-Route Comparison
- [x] **Device-Adaptive Layout Shell (Split-Screen vs. Apple Maps Bottom Sheet)**
- [x] **Multi-Route Comparison & "Why / Why Not" Engine**
- [x] **Vehicle Capability Filter**
- [x] **Last Fuel & Cash Scarcity Radar**: "Fuel & cash" in the `/plan` Route intelligence panel flags stretches of 80+ km (serious at 150+) with no fuel station or ATM within 2 km of the road, naming the last place to fill up / withdraw and the next one (`src/lib/route-intel/scarcity.ts`). Data from Mapbox category search in ~40 km boxes along the route (OpenStreetMap was tested and rejected: it misses the pumps in Bomdila, Dirang and Tawang). Warnings are included in offline packs.
- [x] **Early Mountain Sunset Warning**
- [x] **High-Altitude Acclimatization (AMS) Warning**
- [x] **Smart Route Event Detection**
- [x] **Scenic Pull-Over & Photo-Spot Pins**: "Scenic stops" in the `/plan` Route intelligence panel lists viewpoints, waterfalls, lakes, passes and valleys within 1.5 km of the road in route order, and the `/plan` map shows them as amber camera pins with popups ("Hide scenic" toggle) (`src/lib/route-intel/scenic.ts`). Mapbox's own `viewpoint` / `waterfall` categories return nothing in the Northeast, so it searches `tourist_attraction` and keeps places by name (tour agencies, shops, junctions, tunnels, memorials dropped); community waterfall pins from `pit_stops` are merged in and labeled "Community-added, unverified". Checked on Guwahati-Tawang: 41 spots (Sela Lake, Nichiphu waterfalls, Bomdila View Point, Jang Valley…), desktop and mobile. Also fixed the map style button's invisible label. Not in offline packs yet.
- [x] **Zero-Signal Offline Corridor Caching**
- [x] **1-Click GPX Track Export**
- **Status note**: Route Intelligence panel in the `/plan` Route tab (`src/components/planner/RouteIntelPanel.tsx`, logic in `src/lib/route-intel/`): Open-Meteo elevation profile, driving-day plan honoring overnight stops, CDC-style sleeping-altitude AMS rules with one-click acclimatization halts, 4:30 PM / sunset "leave by" times, season + altitude + gradient vehicle warnings, GPX 1.1 (wpt + rte + trk). Multi-route: Mapbox alternatives (start→end only) compared on distance, hill-adjusted time, peak and climbing with relative "why take / why avoid" reasons; active route amber, alternatives slate and clickable on the map. Elevation is capped at 100 points per route to stay within Open-Meteo's 600-coordinates/min free limit, median-smoothed, and peak claims are suppressed when routes share the same summit. Device-adaptive /plan: desktop (>=1024px) 40/60 planner | sticky map split; mobile (<768px) full-screen map + draggable bottom sheet (peek 15% / half 50% / full 90%); tablet keeps the stacked layout with a Map tab. Maps fail gracefully without WebGL. Offline: "Save offline" in Route intelligence stores a self-contained pack (route sketch, stops, turn-by-turn, day plan, warnings, festivals, permits, verified stay contacts, 112 / 1033, GPX) in IndexedDB; `/offline` is precached and readable with zero signal; a global banner points to it when the connection drops. The emergency-mechanics directory is deliberately excluded (see Maintenance).
- [ ] **BRO Snow & Pass Clearance Radar**
- [x] **Convoy Pack Code & Invite Share (Web Layer)**: 6-character room codes (e.g. `#SELA26`), group ride rosters, and 1-click WhatsApp pack invite links in `src/components/hearth/HearthRidesHub.tsx` and `/plan`. *(Note: Active in-transit GPS fog tracking moved to Sprint 4 Native Mobile App milestone where background GPS and haptics are natively supported).*

---

### Phase 6: Northeast Events & Scarcity Data Engine (`northeast_events`)
- [x] Supabase table & pre-seeded dataset for Top 10 Northeast festivals.
- [x] Lifecycle state machine (`upcoming` → `live_now` → `concluded`).
- **Status note**: `northeast_events` holds one row per festival edition (11 seeded: Hornbill, Cherry Blossom, Sangai, Nyokum, Aoling, Mopin, Bohag Bihu, Moatsu, Ambubachi, Dree, Solung) with `date_status` = confirmed / fixed_annual / expected, and the UI labels non-confirmed dates. Dates checked 2026-11-04 (fixed Cherry Blossom: Nov 20–21, not Nov 14–17). Ticket links, camping and taxi-union details are intentionally empty until official sources exist. Migration `supabase/migrations/20261104130000_northeast_events.sql` applied to production 2026-11-04 (11 rows live; the bundled seed is now only an offline/error fallback). FestivalSpotlight now reads this data; `/plan` shows a festival banner when trip dates + route overlap an event.

---

### Phase 7: Design Standards & Responsive QA (In Progress)
- [ ] Audit 100% monochrome Lucide line icons (~270 emoji occurrences across 40+ files to triage).
- [ ] Enforce `tabular-nums` and `font-mono` across all remaining telemetry.
- [x] **Responsive Viewport Audit (Signed-out screens)**: Viewport pass done for signed-out views of `/`, `/plan`, `/stays`, `/community`, `/auth`, `/offline`, `/northeast` at 360/390/768/1024/1280/1440 — 0 horizontal overflow at every width. Fixed: undefined `scroll-x` / `no-scrollbar` utilities; floating buttons covering the bottom nav Profile tab (`.fab-offset`, `.fab-offset-2`); `/community` content header overlap; dynamic header styling on dark heroes (`DARK_HERO_ROUTES`); in-flow spacer for footer clearance; bottom nav active highlighting for `/stays` and `/offline`.
- [ ] **Responsive Viewport Audit (Signed-in screens)**: Complete signed-in view audit for `/profile`, Signed-in Command Center, `/admin`, and `/messages`.

---

### 📱 Sprint 4: Native Mobile App Packaging & In-Transit Radar (Capacitor iOS & Android)

- [x] **Capacitor 8 Mobile Shell Setup (`capacitor.config.ts`, `docs/mobile-capacitor.md`)**: Configured App ID (`com.tripweave.app`), app name, web assets directory, and Capacitor plugins.
- [ ] **Handlebar In-Transit Mode**:
  - Keep-awake screen toggle for motorcycle handlebar and 4x4 dashboard mounts.
  - High-contrast glanceable HUD for high-glare mountain riding.
- [ ] **Live Convoy Pack Fog Radar & GPS Beacon**:
  - Background GPS streaming via native `@capacitor/geolocation` (`NSLocationAlwaysAndWhenInUse` / `ACCESS_FINE_LOCATION`).
  - Real-time rider proximity radar ("Rider 2 is 1.4 km behind in fog") via Supabase Realtime Broadcast.
  - Native Haptic Alerts (`@capacitor/haptics`) when a pack member drops beyond the safe fog threshold (>2 km).
- [ ] **Native App Assets & Binary Build**:
  - 1024×1024 app icon & splash screen generation.
  - TestFlight / Google Play internal release build.

---

## 🔴 Security Hardening (Audit 2026-11-05) — Do First

> **Review step 5 deploy checklist (written 2026-11-06, nothing applied yet):** (1) apply `20261106130000_profiles_column_grants.sql` and `20261106140000_api_quota_and_storage_limits.sql` one at a time (see migration-history note: never `db push`); (2) deploy all edge functions (they all import the new `_shared/guard.ts`); (3) deploy the website at the same time — the AI pages now send the user's token, and old site + new functions = guests and the old anon-key calls get 401; (4) smoke test: anon curl → 401, signed-in AI call works, 21st itinerary of the day → 429.
Found in a read-only audit of the code, git history and the live database policies. Every edge function can currently be called by an anonymous stranger: 11 have `verify_jwt = false` in `supabase/config.toml`, and the other 7 only check for a JWT, which the public anon key in the website bundle already satisfies. Fix order: the first three items, then the rest by severity.

**Critical / High**
- [ ] **`send-sos-push` is open (Critical)**: fixed 2026-11-05, migration applied and function deployed to production (anonymous calls and anon-key-only calls now get 401). The function now needs a signed-in user (`verify_jwt = true` + `auth.getUser`), takes only `sos_id`, reads location/type/message from the caller's own active `sos_requests` row created in the last 30 min, uses a fixed 50 km radius, sends once per SOS and once per user per 10 min (new service-only `sos_push_log` table, migration `20261105120000_sos_push_log.sql`), caps the message at 200 chars and returns only `{ sent }`. Website now sends the new SOS's id. **Remaining:** deploy the website (until then the live site sends the old request and SOS push alerts fail; SOS pins still appear); test signed-in cases (another user's SOS, second send).
- [ ] **`ocr-aadhaar` reads anyone's ID (Critical)**: code fixed 2026-11-06, **not deployed yet** (`verify_jwt = true`, `getUser`, path must start with the caller's id, file downloaded with the caller's token so storage RLS also applies, 5 MB limit, chunked base64, generic errors; toasts now show only the last 4 digits). Original issue: no auth; it downloads any `filePath` from the private `permit-documents` bucket with the service role and returns the Aadhaar/PAN number, name, address and father's name. **Fix:** `verify_jwt = true`; reject unless `filePath.split('/')[0] === user.id`; 5 MB limit; replace `btoa(String.fromCharCode(...bytes))` (crashes on big files) with a chunked encoder.
- [ ] **Leaked Google API keys in public git history (High)**: 4 `VITE_GOOGLE_MAPS_API_KEY` values (`AIzaSyAz1…`, `AIzaSyBbJ…`, `AIzaSyBmv…`, `AIzaSyCtI…`) in old `.env` commits and `src/config/googleMaps.ts`. The repo is **public**. **Fix:** delete or rotate all four in Google Cloud Console and check billing; optionally scrub history with `git filter-repo`.
- [ ] **`send-friend-push` can impersonate users (High)**: code fixed 2026-11-06, **not deployed yet** (review step 5) — actor is the token user, only sends for a real pending/accepted `friend_requests` row, 50/day. Original: `actor_user_id` / `target_user_id` come from the caller, so anyone can send "X sent you a friend request" to anyone. **Fix:** `verify_jwt = true`; actor = token user; only send if a matching `friend_requests` row exists.
- [ ] **Paid APIs with no auth or rate limits (High)**: code fixed 2026-11-06, **not deployed yet** (review step 5) — `translate` (100/day, known language codes only) and `optimize-route` (20/day, max 25 waypoints) need a signed-in user; `road-scrape` serves a shared 3-hour cache (one paid refresh at a time). Original: `translate` (5,000 chars per call, unlimited calls), `optimize-route` (any number of waypoints, Gemini), `road-scrape` (Firecrawl + Gemini on every call). **Fix:** require `getUser`; per-user daily limit (small `api_usage(user_id, fn, day, count)` table); cap waypoints at 25; make `road-scrape` admin-only or scheduled with cached results.
- [ ] **AI functions accept the anon key (High)**: code fixed 2026-11-06, **not deployed yet** (review step 5) — signed-in user required, per-user daily limits (itinerary/budget/recommend 20, Co-Pilot/assistant 60), 50 KB body limit, client messages capped at 2,000 chars and forced to user/assistant roles, output capped via `max_tokens` in `_shared/ai.ts`. Guests see "Sign in to use AI features". Original: `ai-copilot`, `ai-itinerary`, `ai-budget-breakdown`, `ai-recommend-destinations`, `assistant-chat`. No per-user limits; `ai-copilot` has no per-message or `tripContext` size cap. **Fix:** require a real user, same daily limit, about 2,000 chars per message, 50 KB body limit, set `max_tokens`.
- [ ] **Users can self-verify (High)**: migration written 2026-11-06, **not applied yet** (`20261106130000_profiles_column_grants.sql`: column grants for INSERT and UPDATE, and the trip-count trigger now recounts completed trips, because toggling one trip's status to completed 3 times used to auto-verify). Original issue: the `profiles` UPDATE policy allows every column, so a user can set `is_verified = true` (which also auto-awards the verified-rider badge) or edit `completed_trips_count` / `eco_points`. **Fix:** `REVOKE UPDATE ON public.profiles FROM authenticated;` then `GRANT UPDATE (full_name, avatar_url, banner_url, bio, location, interest_tags, preferences, last_seen_at) ON public.profiles TO authenticated;`.

**Medium**
- [ ] **`pit_stops` authors can set `is_verified` / `upvotes`** on their own pins, bypassing admin review. **Fix:** column grants (`name, description, category, must_try, crowd_status, crowd_updated_at` only).
- [ ] **`user_streaks` and `road_reports.upvotes` are directly writable**. **Fix:** column grants, or RPCs like `checkin_streak`.
- [ ] **`trip-diary` bucket is public** — code fixed 2026-11-06, **not deployed yet** (review step 5): bucket private, viewable by the owner or for published entries; profile shows signed URLs. Original:: photos from unpublished diary entries can be opened by URL. **Fix:** make it private with signed URLs, or a SELECT policy tied to published entries or the owner.
- [ ] **`community-images` uploads have no owner-folder check, and no bucket has size or file-type limits** — code fixed 2026-11-06, **not deployed yet** (review step 5): own-folder uploads; size + MIME limits on all 4 buckets. Original:. **Fix:** add `(storage.foldername(name))[1] = auth.uid()::text`; set `file_size_limit` and `allowed_mime_types` on all 4 buckets.
- [ ] **`rental_leads` accepts logged-out inserts** (spam to vendors). **Fix:** `TO authenticated` + `auth.uid() = user_id`, or captcha.
- [ ] **Vulnerable dependencies**: `@remix-run/router ≤1.23.2` (high), `brace-expansion`, `baseline-browser-mapping`. **Fix:** `npm audit fix`, then build.

**Low**
- [ ] `geocoding`, `places-nearby`, `compute-routes`, `road-traffic`: anonymous use of the Mapbox server token; `compute-routes` has no limit on intermediate stops. **Fix:** `verify_jwt = true`; cap at 23 intermediates.
- [ ] `kb-ingest`: anyone can trigger a rebuild (paid embeddings) while the knowledge base is incomplete. **Fix:** remove the bootstrap exception; run once with the service key.
- [ ] All edge functions send `Access-Control-Allow-Origin: *`. code fixed 2026-11-06, **not deployed yet** (review step 5): `_shared/guard.ts` allow-list (prod, Vercel previews, localhost, Capacitor; override with `ALLOWED_ORIGINS`). Original: **Fix:** allow only the production domain(s) + Capacitor origin.
- [ ] `has_role`, `are_friends`, `is_*` helper functions (`SECURITY DEFINER`) are callable by anon (reveals who is an admin, who is friends). **Fix:** `REVOKE EXECUTE … FROM anon`.
- [ ] `ILPDraftGenerator.tsx` shows full Aadhaar/PAN numbers in toasts. **Fix:** show only the last 4 digits.
- [ ] `translate` puts `targetLang` straight into the prompt. code fixed 2026-11-06, **not deployed yet** (review step 5). Original: **Fix:** accept only codes from `langNames`.
- [ ] Restrict the public Mapbox `pk.` token to the app's domains in the Mapbox dashboard.

**Already fine (checked):** no service-role or VAPID private key in git history (the only JWT is the public anon key); client `VITE_` variables are public by design; no unsafe HTML rendering (`chart.tsx` builds CSS from config only); `permit_documents` / `permit_status` are owner-only and the bucket is private; users cannot grant themselves roles in `user_roles`.

### Data Shown as Live but Hardcoded (Audit 2026-11-05)
- [x] **Fabricated credibility content (review step 2)**: done 2026-11-06 — About page fake stats / timeline / team removed and copy made factual; home "Stories from the Road" fake testimonials removed; newsletter "25,000+" removed; footer phone number, dead `#` social links and public Reputation / Vendor Dashboard links removed. (Dead `Hero`/`TrustBanner`/`Testimonials` still contain "50K+" — deleted in step 3.)
- [x] **Home `TelemetryHub` (Medium, safety)**: done 2026-11-06 — road tab now shows the latest real `road_reports` (or an empty state), the fake landslide notices and "2 hrs ago" rider intel are gone, passes show typical seasonal notes with a "not live" label, gates say "usually closes". Original:: `src/components/home/TelemetryHub.tsx` hardcodes pass status ("Sela Pass: open"), hazards ("landslide KM 42–48"), gate closing times and rider intel with fake "2 hrs ago" times. **Fix:** feed from `road_reports` / real sources, or label it "Typical conditions, not live" and drop the times.
- [x] **Demo stays mixed with real ones (Medium)**: done 2026-11-06 — demo stays only when the table is missing. Original:: `src/hooks/useStays.ts:28` appends `DEMO_STAYS` (phone `+91 00000 00000`) even when the table is live. **Fix:** demo data only when `tableReady` is false.
- [x] **Random trip cost (Medium)**: done 2026-11-06 — shared `estimateDayCost()` (₹4/km + ₹3,000) in planner and PDF, shown as "approx.". Original:: `src/components/planner/DayByDay.tsx:161` uses `3000 + Math.random()*2000`. **Fix:** compute from distance × fuel price + stays, or hide it.
- [ ] **Road Watch label (Low)**: `RoadWatchDashboard.tsx:281` says "Google Maps Directions API"; the data comes from Mapbox.
- [ ] **Destination reviews (Low)**: `src/pages/DestinationDetail.tsx:203` attaches the review to the user's first trip and adds the destination name to the text. **Fix:** a `destination_id` column or a `destination_reviews` table.
- [ ] **`/plan?from=&to=` prefill (Low)**: fills in names but not coordinates, so no route is calculated.

---

## Maintenance & Technical Debt
- [x] **CI + lint gate + first unit tests (review step 4)**: done 2026-11-06 — `.github/workflows/ci.yml` runs typecheck → lint → `npm test` → build on every PR and push to `main`. Lint now passes with 0 errors (fixed 15 real errors; `no-explicit-any` is a warning until step 10, 435 left). Vitest added (`vitest.config.ts`, `npm test`): 36 tests in `src/lib/__tests__/` for escapeHtml, pdfSafe, GPX export, day-cost estimate, split day, route corridor, night-halt insertion, AMS warnings and event dates. **To finish:** in GitHub → Settings → Branches, require the `CI / check` status on `main`.
- [x] **Dead code + unused packages (review step 3)**: done 2026-11-06 — deleted 68 source files nothing imported (~8,350 lines: old `Hero`/`Features`/`Testimonials`/`TrustBanner`/`BookingHub`/`FeaturedDestinations`, unused community tabs and sidebars, 14 unused hooks, 19 unused `ui/*` files, `App.css`, `PresenceProvider`) and removed 20 unused npm packages (`recharts`, `react-hook-form`, `cmdk`, `vaul`, `embla-carousel-react`, `input-otp`, `react-day-picker`, `react-resizable-panels`, 11 Radix packages, `@tailwindcss/typography`). Lint 652 → 510 problems. Capacitor packages kept for the native build.
- [x] **Northeast Scout modal saves for real**: road intel → `road_reports` (shared with Road Watch / incident reporter), hidden waterfalls → `pit_stops` (category `waterfall`, pinned via place search), homestays → full Add a Homestay form; sign-in required. Also fixed the modal rendering off-center on ≥640px.
- [x] **Stored XSS in map popups fixed**: user-submitted `pit_stops` fields were injected into `Popup.setHTML` unescaped; all popups now use `escapeHtml`.
- [ ] **Emergency Mechanic Directory needs verified data**: `src/data/emergencyMechanics.ts` entries are placeholders (patterned, partly duplicated numbers). Now labeled DEMO with Call / WhatsApp / Copy disabled (`MECHANICS_ARE_DEMO = true`). Replace with verified contacts, then flip the flag. Excluded from offline packs.
- [ ] **RAG Guide Assistant**: Finish knowledge-base ingestion (~33/76 docs) and verify assistant chat widget.
- [x] **Trip Co-Pilot**: Co-Pilot tab present in the planning tab row; AI Plan → "Import to Day-by-Day" now feeds `importedDays`; AI Plan Stop button wired (`abortItinerary`); Co-Pilot Stop no longer leaves the chat stuck; Co-Pilot "split day" suggestions now split the plan (`src/lib/planner/splitDay.ts`).
- [ ] **Nagaland ILP Gate Coordinates**: Review against official district administration sources.
- [ ] **Translate Function**: already runs on Gemini (no Google Translate key needed). Remaining: verify `GEMINI_API_KEY` is set in Supabase secrets, and add auth and limits (see Security Hardening).
- [ ] **Supabase migration history is out of sync — never run `supabase db push`**: remote `schema_migrations` versions (written by Lovable) are a few seconds off the local file names, so the CLI sees ~50 old migrations as unapplied and `db push` would try to re-run them. Apply new migrations individually with `supabase db query --remote -f <file>` and insert the version into `supabase_migrations.schema_migrations`. Also, CLI v3 rejects `[inbucket]` in `supabase/config.toml` (rename to `[local_smtp]` or use a minimal config).
- [ ] **Admin review page (`/admin`)**: built — approve / reject / unpublish stays, verify or delete community pins, hide or delete road reports; "Review submissions" link in the account menu for admins (`src/pages/Admin.tsx`, `AdminRoute`, `useIsAdmin`). **To finish:** apply `supabase/migrations/20261105100000_admin_moderation.sql` (admin rights on `pit_stops` / `road_reports`) and grant the owner account the `admin` role in `user_roles`. Next in the contributions plan: "Add any place" (visible immediately as *Community-added, unverified*, verified after confirmations).
