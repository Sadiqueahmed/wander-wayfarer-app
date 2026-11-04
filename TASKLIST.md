# TripWeave — Master Task List & Progress Dashboard

> **Current Progress**: ~84% Completed  
> **Repository**: `wander-wayfarer-app`  
> **Last Updated**: November 3, 2026  
> **Design Standard**: Warm paper canvas (`#FAF7F2`), deep mountain espresso (`#14120F`), subtle amber-gold accents (`#D97706` / `#F59E0B`), 100% professional Lucide vector icons (zero casual emojis), authentic adventure photography, tabular telemetry typography (`font-mono tabular-nums`), and Subtle Editorial Cultural Seals using native scripts (Meitei Mayek, Tibetan/Bhutia, Eastern Nagari/Assamese).

```
Progress: [████████████████░░░░] ~84%
✅ Sprint 1: Full Independence, Auth Hash Capture & Northeast Geocoding Engine (100% DONE)
✅ Sprint 2 — Phase 3: Signed-In Traveler Command Center (100% DONE)
✅ Sprint 2 — Phase 4: Elevated Guest Discovery Portal (100% DONE)
✅ Sprint 2 — Phase 4B: The Community Hearth (/community) (100% DONE)
✅ Sprint 2 — Phase 4C: Explorer Profile & Digital Glovebox (/profile) (100% DONE)
✅ Sprint 2 — Phase 4E: Native Mobile App Shell & Bottom Navigation (100% DONE)
✅ Sprint 2 — Phase 4D: Northeast Stays & Viral Cottages Hub (/stays) (100% DONE)
🔄 Sprint 3: Route Intelligence, Multi-Route Engine & Survival Architecture (IN PROGRESS: 8/12 Phase 5 items; Phase 6 done)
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
- [ ] **Scenic Pull-Over & Photo-Spot Pins**
- [x] **Zero-Signal Offline Corridor Caching**
- [x] **1-Click GPX Track Export**
- **Status note**: Route Intelligence panel in the `/plan` Route tab (`src/components/planner/RouteIntelPanel.tsx`, logic in `src/lib/route-intel/`): Open-Meteo elevation profile, driving-day plan honoring overnight stops, CDC-style sleeping-altitude AMS rules with one-click acclimatization halts, 4:30 PM / sunset "leave by" times, season + altitude + gradient vehicle warnings, GPX 1.1 (wpt + rte + trk). Multi-route: Mapbox alternatives (start→end only) compared on distance, hill-adjusted time, peak and climbing with relative "why take / why avoid" reasons; active route amber, alternatives slate and clickable on the map. Elevation is capped at 100 points per route to stay within Open-Meteo's 600-coordinates/min free limit, median-smoothed, and peak claims are suppressed when routes share the same summit. Device-adaptive /plan: desktop (>=1024px) 40/60 planner | sticky map split; mobile (<768px) full-screen map + draggable bottom sheet (peek 15% / half 50% / full 90%); tablet keeps the stacked layout with a Map tab. Maps fail gracefully without WebGL. Offline: "Save offline" in Route intelligence stores a self-contained pack (route sketch, stops, turn-by-turn, day plan, warnings, festivals, permits, verified stay contacts, 112 / 1033, GPX) in IndexedDB; `/offline` is precached and readable with zero signal; a global banner points to it when the connection drops. The emergency-mechanics directory is deliberately excluded (see Maintenance).
- [ ] **BRO Snow & Pass Clearance Radar**
- [ ] **Convoy Pack Link**

### Phase 6: Northeast Events & Scarcity Data Engine (`northeast_events`)
- [x] Supabase table & pre-seeded dataset for Top 10 Northeast festivals.
- [x] Lifecycle state machine (`upcoming` → `live_now` → `concluded`).
- **Status note**: `northeast_events` holds one row per festival edition (11 seeded: Hornbill, Cherry Blossom, Sangai, Nyokum, Aoling, Mopin, Bohag Bihu, Moatsu, Ambubachi, Dree, Solung) with `date_status` = confirmed / fixed_annual / expected, and the UI labels non-confirmed dates. Dates checked 2026-11-04 (fixed Cherry Blossom: Nov 20–21, not Nov 14–17). Ticket links, camping and taxi-union details are intentionally empty until official sources exist. Migration `supabase/migrations/20261104130000_northeast_events.sql` applied to production 2026-11-04 (11 rows live; the bundled seed is now only an offline/error fallback). FestivalSpotlight now reads this data; `/plan` shows a festival banner when trip dates + route overlap an event.

### Phase 7: Design Standards & Responsive QA
- [ ] Audit 100% monochrome Lucide line icons.
- [ ] Enforce `tabular-nums` and `font-mono` across all telemetry.
- [ ] Complete viewport audits on Mobile (320px–640px), Tablet (768px–1024px), Desktop (1200px–1440px+).
- **Status note (2026-11-05)**: Viewport pass done for signed-out views of `/`, `/plan`, `/stays`, `/community`, `/auth`, `/offline`, `/northeast` at 360/390/768/1024/1280/1440 — 0 horizontal overflow at every width. Fixed: undefined `scroll-x` / `no-scrollbar` utilities (rows pushed the page wide on `/community` and 3 other screens); floating buttons covering the bottom nav Profile tab (`.bottom-safe` reset `bottom-4` to 0) — new `.fab-offset` / `.fab-offset-2` stack Ask the guide, Scout Report and the incident button; `/community` content sliding under the fixed header; unreadable header over the dark `/stays` hero (`DARK_HERO_ROUTES` in `Header.tsx`); footers hidden behind the bottom nav (in-flow spacer); bottom nav highlighting Home on `/stays` and `/offline`. Still to do: signed-in screens (`/profile`, Command Center), and the icon and tabular-nums items above (~270 emoji lines in 40+ files need a case-by-case sort — some are content, not icons).

---

## Maintenance & Technical Debt
- [x] **Northeast Scout modal saves for real**: road intel → `road_reports` (shared with Road Watch / incident reporter), hidden waterfalls → `pit_stops` (category `waterfall`, pinned via place search), homestays → full Add a Homestay form; sign-in required. Also fixed the modal rendering off-center on ≥640px.
- [x] **Stored XSS in map popups fixed**: user-submitted `pit_stops` fields were injected into `Popup.setHTML` unescaped; all popups now use `escapeHtml`.
- [ ] **Emergency Mechanic Directory needs verified data**: `src/data/emergencyMechanics.ts` entries are placeholders (patterned, partly duplicated numbers). Now labeled DEMO with Call / WhatsApp / Copy disabled (`MECHANICS_ARE_DEMO = true`). Replace with verified contacts, then flip the flag. Excluded from offline packs.
- [ ] **RAG Guide Assistant**: Finish knowledge-base ingestion (~33/76 docs) and verify assistant chat widget.
- [x] **Trip Co-Pilot**: Co-Pilot tab present in the planning tab row; AI Plan → "Import to Day-by-Day" now feeds `importedDays`; AI Plan Stop button wired (`abortItinerary`); Co-Pilot Stop no longer leaves the chat stuck; Co-Pilot "split day" suggestions now split the plan (`src/lib/planner/splitDay.ts`).
- [ ] **Nagaland ILP Gate Coordinates**: Review against official district administration sources.
- [ ] **Translate Function**: Migrate Google Translate key away from Google Maps connector to unlink completely.
- [ ] **Supabase migration history is out of sync — never run `supabase db push`**: remote `schema_migrations` versions (written by Lovable) are a few seconds off the local file names, so the CLI sees ~50 old migrations as unapplied and `db push` would try to re-run them. Apply new migrations individually with `supabase db query --remote -f <file>` and insert the version into `supabase_migrations.schema_migrations`. Also, CLI v3 rejects `[inbucket]` in `supabase/config.toml` (rename to `[local_smtp]` or use a minimal config).
- [ ] **Admin review page (`/admin`)**: built — approve / reject / unpublish stays, verify or delete community pins, hide or delete road reports; "Review submissions" link in the account menu for admins (`src/pages/Admin.tsx`, `AdminRoute`, `useIsAdmin`). **To finish:** apply `supabase/migrations/20261105100000_admin_moderation.sql` (admin rights on `pit_stops` / `road_reports`) and grant the owner account the `admin` role in `user_roles`. Next in the contributions plan: "Add any place" (visible immediately as *Community-added, unverified*, verified after confirmations).
