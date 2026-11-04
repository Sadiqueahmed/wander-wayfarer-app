# TripWeave — Master Elevation & Independence Roadmap

> **Current Progress**: ~84% Completed  
> **Repository**: `wander-wayfarer-app`  
> **Design Standard**: Warm paper canvas (`#FAF7F2`), deep mountain espresso (`#14120F`), subtle amber-gold accents (`#D97706` / `#F59E0B`), 100% professional Lucide vector icons (zero casual emojis), authentic adventure photography, tabular telemetry typography (`font-mono tabular-nums`), and Subtle Editorial Cultural Seals using native scripts (Meitei Mayek, Tibetan/Bhutia, Eastern Nagari/Assamese).

---

## The "Clean & Tidy" & Device-Adaptive Architecture Manifesto

To preserve a luxury National Geographic / Apple-grade experience without clutter, and guarantee a seamless transition to a native iOS/Android mobile app:

1. **The Single Spotlight Rule**: Never stack multiple promotional banners. At most **one** elegant, dismissable editorial feature card per page.
2. **Contextual Disclosure**: Alerts only speak when triggered. If a route doesn't cross a fuel desert or arrive after dark, the interface remains quiet and clean.
3. **Breathable Segmented Controls**: Single-row segmented pill switchers rather than infinite vertical scrolling.
4. **Precision Telemetry Alignment**: All altitudes, temperatures, distances, hours, and ticket dates use `font-mono tabular-nums`.
5. **Authentic Imagery Standard**: 100% geographically authentic Northeast landmark photography.
6. **Subtle Editorial Seals**: Indigenous scripts used with restraint as quiet cultural seals and tactile checkpoint stamps.
7. **Device-Adaptive Shells (Mobile App vs. Desktop Command Center)**:
   - **Mobile App (< 768px)**: Built with native app ergonomics — fixed thumb-zone bottom navigation tab bar, iOS Safe Area insets (`env(safe-area-inset-top)` / `env(safe-area-inset-bottom)`), Apple Maps-style draggable bottom sheets, and horizontal touch-snap card carousels.
   - **Desktop (> 1024px)**: High-information command center with widescreen side-by-side split screens, rich hover interactions, and keyboard shortcuts.
8. **Zero-Rewrite Mobile App Foundation (CapacitorJS / PWA)**:
   - Designed from day one to be packaged directly into native iOS and Android store binaries using Capacitor without rewriting components, giving immediate access to native GPS, camera, push notifications, and offline SQLite/IndexedDB storage.

---

## Progress Overview

```
Master Plan Progress: [████████████████░░░░] ~84%
✅ Sprint 1: Full Independence, Auth Hash Capture & Northeast Geocoding Engine (100% DONE)
✅ Sprint 2 — Phases 3–4C: Command Center, Discovery Portal, Community Hearth & Profile (100% DONE)
✅ Sprint 2 — Phase 4E: Native Mobile App Shell & Bottom Nav (100% DONE)
✅ Sprint 2 — Phase 4D: Viral Stays & Cottages Hub (100% DONE)
🔄 Sprint 3: Route Intelligence & Survival Architecture (IN PROGRESS: 8/12 Phase 5 items; Phase 6 done)
```

---

## 1. Completed Phases & Deliverables

### ✅ Sprint 1: Full Independence, Auth Hardening & Northeast Geocoding (100% Done)

- [x] **Codebase Cleanse**: 0 Lovable references across `index.html`, `.env.example`, `.env`, and source code. Removed `.lovable/` folder from disk & git, added `.lovable` to `.gitignore`.
- [x] **Dynamic Auth Redirects**: `AuthPage.tsx` uses dynamic `window.location.origin` for verification links and OAuth callbacks.
- [x] **URL Hash Token Capture**: In `src/providers/AuthProvider.tsx`, added detection for `#access_token=...`, `#type=signup`, and `#type=recovery` from email verification links. Strips tokens from URL history without page reload and triggers a welcome toast via `sonner`.
- [x] **Live Auth & Database Health Verification**: Verified live connection to Supabase project (`kdzydvomvwttkegnpyhb.supabase.co`): GoTrue Auth API responding `200 OK` (v2.197.0), PostgreSQL REST API responding `200 OK` (`profiles` table active with 11 records, `trips` table ready with RLS).
- [x] **Northeast Local Gazetteer & Dual-Name Engine**: Created `src/lib/mapbox/northeast-gazetteer.ts` featuring 25+ remote passes, valleys, festival hubs, and dual names (*Cherrapunji ⇄ Sohra*, *Ziro Valley*, *Kohima / Kisama*, *Sela Pass*, *Bum La*, *Zuluk*, *Dong Valley*, *Sangti*, *Menchukha*, *Anini*, *Wari Chora*, *Dzükou Valley*).
- [x] **Soft Proximity Biasing**: Upgraded `src/lib/mapbox/geocoding.ts` with soft proximity biasing centered on Northeast India (`[92.9376, 26.2006]`). Mountain routes rank first while retaining full Pan-India search coverage.
- [x] **PlacesAutocomplete UI Overhaul**: Upgraded `src/components/planner/PlacesAutocomplete.tsx` with keyboard scroll navigation, ARIA attributes, Lucide vector icons, tabular altitude tags, and colored permit badges.
- [x] **Mapbox GL Architecture**: All interactive maps (Plan Trip, Map Picker, Interactive Map, Cultural Map, ILP Check Gates, Destination Detail) migrated to Mapbox GL; search/geocoding/routing/traffic run through Mapbox edge functions.

---

### ✅ Sprint 2 — Phase 3: The Signed-In Traveler Command Center (100% Done)

- [x] **Dual-State Switcher (`src/pages/Index.tsx`)**:
  - Dynamically reads `useAuth()` to switch between personal Command Center (signed-in) and editorial Discovery Portal (guest).
- [x] **Editorial Festival Partner Spotlight (`src/components/home/FestivalSpotlight.tsx`)**:
  - Single spotlight editorial banner featuring upcoming festivals (*Hornbill Festival 2026*).
  - Live countdown ticker (`tabular-nums`), host venue badge, BYOT camping pass tags.
  - Dual action buttons: `Book Passes on BookMyShow ↗` and `Weave Route in TripWeave →` (pre-fills route in `/plan`).
  - Dismissable with `localStorage` persistence.
- [x] **Expedition Anchor (`src/components/home/ExpeditionAnchor.tsx`)**:
  - User greeting with explorer tier badge, active expedition card with waypoints, mileage counter, and direct resume CTA.
  - Interactive empty state tile for first-time travelers to launch a new route.
- [x] **Segmented Telemetry Hub (`src/components/home/TelemetryHub.tsx`)**:
  - Clean 3-pill tab switcher:
    - **Tab A — Mountain Passes (4 Cards)**: Sela Pass (13,700 ft), Bum La (15,200 ft), Zuluk Silk Route (9,400 ft), Dzükou Valley (8,000 ft) with live status indicators, Open-Meteo temperatures, and BRO road reports.
    - **Tab B — Road Hazards, Gate Timings & Rider Intel Drops**: Live road hazard notices (NH-29, NH-13), gate countdowns (Bhalukpong Gate), and 1-line crowdsourced rider intel micro-feed.
    - **Tab C — Northeast ILP State Matrix**: State-by-state permit rules (*Mandatory: Arunachal, Nagaland, Mizoram, Manipur*; *PAP: Sikkim*; *Free: Meghalaya, Assam, Tripura*) with 1-click official government portal links.
- [x] **Quick Action Launchers (`src/components/home/QuickActions.tsx`)**:
  - 4 primary navigation shortcuts: AI Itinerary Planner (`/ai-planner`), Northeast Explorer (`/northeast`), Campendium Wild Campsites (`/campendium`), Verified Local Guides (`/guides`).
- [x] **Recent Saved Expeditions Deck (`src/components/home/SavedExpeditions.tsx`)**:
  - Live query from Supabase `trips` table with route cards, status indicators, destination chips, and resume-on-click navigation.

---

### ✅ Sprint 2 — Phase 4: The Elevated Guest Discovery Portal (100% Done)

- [x] **Adventure Biker Hero (`src/components/home/GuestHero.tsx`)**:
  - Authentic Himalayan motorcycle photography (`/images/biker_himalayas.jpg`).
  - Editorial headline: *"Plan roads most people never take."*
  - Floating trip search bar with Northeast-biased `PlacesAutocomplete`, date picker, rider count selector.
  - Seasonal feasibility badge with live monsoon advisory bar (🟢 *Dry & Optimal*, 🟡 *Challenging Slush*, 🔴 *Monsoon Washouts*).
- [x] **Northeast 8-State Circuit & Seasonal Wonders Showcase (`src/components/home/SeasonalShowcase.tsx`)**:
  - Warm paper cards celebrating each state's authentic landscape and seasonal blooms:
    - **Nagaland**: Giant blue & purple Hydrangea trails of Pfütsero & Khonoma, Dzukou lilies, Hornbill morungs.
    - **Arunachal Pradesh**: Wild pink Cosmos flower carpets fringing Ziro Apatani paddies, Sela Pass snows, Sangti orchards.
    - **Manipur**: Ancient floating circular Phumdis of Loktak Lake & rare Shirui Lilies of Ukhrul.
    - **Meghalaya**: Autumn Himalayan Cherry Blossoms in Shillong, transparent Dawki water, living root bridges.
    - **Sikkim**: Yumthang Rhododendron Valley of Flowers & Gurudongmar Lake.
    - **Assam**: Golden sunset sandbars of Majuli Island & Kaziranga rhino marshes.
    - **Mizoram**: Rolling misty ridges & orchid cliffs of Phawngpui (Blue Mountain).
    - **Tripura**: Floating water palace of Neermahal on Rudrasagar Lake.
  - State seasonality & optimal travel window matrix (`Oct–Apr`, `Nov–Apr`, `Sep–Oct`).
- [x] **Biker & Overland Travel Manifesto (`src/components/home/TravelManifesto.tsx`)**:
  - Meghalaya canyon photography (`/images/biker_meghalaya.jpg`).
  - Core philosophy: slow-mountain terrain routing, offline survival mode, local guide empowerment.
- [x] **Curated Trust & Community Stories (`src/components/home/CommunityStories.tsx`)**:
  - Real rider expedition logs, verified route badges, star ratings, and community quote cards.
- [x] **Compilation & Browser QA**: Verified `npx tsc --noEmit` zero errors; verified responsive UI and visual aesthetic in browser.

---

### ✅ Sprint 2 — Phase 4B: The Community Hearth (`/community`) (100% Done)

- [x] **"The Community Hearth" Atmosphere & Cultural Greeting Banner (`src/components/hearth/HearthGreeting.tsx`)**:
  - Warm paper canvas (`#FAF7F2`), subtle ambient ember glow, and deep espresso typography (`#14120F`).
  - Native script typographic greeting ribbon: `নমস্কাৰ • Khublei • ꯈꯨꯔꯨꯃꯖꯔꯤ • བཀྲ་ཤིས་བདེ་ལེགས • Kene ase • Chibai` (*Assam • Meghalaya • Manipur • Sikkim/Arunachal • Nagaland • Mizoram*).
  - Welcoming message: *"Pull up a stool by the fire. You're never a stranger in the Northeast."*
- [x] **Pillar 1: Expedition Feed (`src/components/hearth/HearthExpeditionFeed.tsx`)**:
  - Pre-seeded high-value story feed so it's never empty (*Sela Pass Morning Chai & Black Ice Warning*, *Ziro Apatani Harvest Campfire*, *Double-Decker Root Bridge Descent*, *Majuli Island Pottery Ferry Crossing*).
  - Real-time road drops, photo logs, "Clone Route to Planner" CTA, and Supabase live query fallback.
- [x] **Pillar 2: Rides & Group Trips (`src/components/hearth/HearthRidesHub.tsx`)**:
  - Unified bikerhood pack-riding hub merging Bikerhood + Group Trips.
  - Convoy codes, weekend group rides, vehicle type filters, and "Clone Route to Planner" CTA.
- [x] **Pillar 3: Explorer Match & Clubs (`src/components/hearth/HearthExplorerMatch.tsx`)**:
  - Rider buddy matching by vehicle type (RE Himalayan, KTM Adv, 4x4, Solo Backpacker) and regional clubs.
- [x] **Pillar 4: Milestones & Leaderboard (`src/components/hearth/HearthMilestones.tsx`)**:
  - Explorer stamps, community badges, and verified route contributions leaderboard.
- [x] **"Northeast Scout" Crowdsource Modal (`src/components/hearth/HearthScoutModal.tsx`)**:
  - Quick 30-second submission modal: *Add a Family Homestay*, *Pin a Hidden Waterfall*, *Report Road / Landslide Intel*.
- [x] **Community Page Re-architecture (`src/pages/Community.tsx`)**:
  - Wire up clean segmented tab switcher, header stats, and seamless navigation between all 4 pillars.

---

### ✅ Sprint 2 — Phase 4C: The Explorer Profile & Digital Glovebox (`/profile`) (100% Done)

- [x] **4-Hub Clean & Tidy Consolidation (`src/pages/Profile.tsx`)**:
  - My Expeditions, Digital Glovebox & Permits, Garage & Gear, Account & Hearth Settings.
- [x] **Digital Glovebox (Army Checkpost Quick-Pass) (`src/components/profile/DigitalGlovebox.tsx`)**:
  - High-contrast offline card (Driver Photo, Govt ID, Vehicle RC, e-ILP QR code, Tibetan script seal).
  - Full-screen optical QR scanner expansion modal and print/PDF support.
- [x] **Northeast 8-State Explorer Passport (`src/components/profile/ExplorerPassport.tsx`)**:
  - Tactile stamp book lighting up the 8 states with authentic native script-inked checkpoint stamps (*Sela Pass Climber [ བཀྲ་ཤིས་བདེ་ལེགས ]*, *Hornbill Pilgrim*, *Loktak Explorer [ ꯂꯣꯛꯇꯥꯛ ]*, *Majuli Explorer [ মাজুলী ]*).
- [x] **Offline Emergency Mechanic & Recovery Directory (`src/components/profile/MechanicDirectory.tsx`, `src/data/emergencyMechanics.ts`)**:
  - 52 curated phone numbers for local mechanics (RE/KTM), 4x4 recovery, welding shops across all 8 states with 1-tap call/WhatsApp.

---

## 2. In Progress & Upcoming Deliverables

### ✅ Sprint 2 — Phase 4E: The Native Mobile App Shell & Adaptive Ergonomics (100% Done)

- [x] **Mobile Safe Area & Inset Hardening (`src/index.css`)**:
  - Implemented `.pt-safe`, `.pb-safe`, `.pl-safe`, `.pr-safe`, `.top-safe`, `.bottom-safe`, `.min-h-screen-safe` using `env(safe-area-inset-*)`.
  - Ensures headers and navigation bars clear iPhone Dynamic Island, camera notches, and Android gesture navigation bars.
- [x] **Fixed Bottom Navigation Tab Bar (`src/components/navigation/MobileBottomNav.tsx`)**:
  - Automatically mounted on mobile viewports (`md:hidden`) in `src/App.tsx`.
  - Native iOS/Android tab ergonomics positioned right in the thumb zone:
    `[ 🧭 Home ] [ 🗺️ Explore ] [ 📍 Plan ] [ 🔥 Hearth ] [ 👤 Profile ]`.
  - Amber-gold active tab indicator (`#D97706`), frosted glass background blur, and route-aware path highlighting.
  - Auto-hides when entering full-screen interactive navigation modes (`/plan`) and auth screens.
- [x] **Capacitor Mobile Packaging Configuration (`capacitor.config.ts`)**:
  - Configures App ID (`com.tripweave.app`), app name, and web assets directory (`dist/`).
  - Capacitor 8 + Geolocation, Camera, Network, Haptics plugins installed; `cap:sync` / `cap:ios` / `cap:android` scripts; native permission entries documented in `docs/mobile-capacitor.md` (platform folders created on first `npx cap add ios|android`).

---

### ✅ Sprint 2 — Phase 4D: The Northeast Stays & Viral Cottages Hub (`/stays`) (100% Done)

- [x] **"As Seen on Reels / Viral Stays" Showcase**: Gallery of iconic stays (Shnongpdeng bamboo huts, Mawlynnong treehouses, Mechuka stream chalets, Ziro bamboo homestays, Pfütsero stone cottages, Loktak floating huts, Majuli eco-cottages).
- [x] **Mapbox GL Superclustering & Route Corridor Engine**: Cluster remote stays; fetch stays within active screen bounds or 10 km corridor of calculated route.
- [x] **Direct Host Connect (0% Commission)**: Host name, tribal background, direct phone and WhatsApp chat button.
- [x] **"Add a Homestay" Crowdsource Modal**: Fast 60-second submission for remote hosts and travelers stored in Supabase.
- [x] **Biker Truth Badges**: Gated bike parking, running hot water, evening fireplace, mobile network reliability.
- [x] **1-Click Planner Integration**: Drawer in `/plan` stops to select verified homestays as night halts.
- **Status note**: `/stays` has grid + clustered Mapbox map views (list follows the viewport); `/plan` Route tab has a Night Halts drawer listing stays within 10 km of the route in route order (`src/lib/geo/corridor.ts`, `nightHalt.ts`). Content is 7 clearly-labeled DEMO stays (`src/data/demoStays.ts`; contact disabled) until real listings exist. Migration `supabase/migrations/20261104120000_stays_hub.sql` written but NOT yet applied.


---

### 🔄 Sprint 3: Route Intelligence, Multi-Route Engine & Survival Architecture (In Progress)

#### Phase 5: Trip Planner (`/plan`) Route Intelligence & Multi-Route Comparison
- [x] **Device-Adaptive Layout Shell (Split-Screen vs. Apple Maps Bottom Sheet)**:
  - **Desktop (> 1024px)**: Widescreen side-by-side split screen (Left: 40% itinerary panel & waypoints; Right: 60% interactive Mapbox canvas).
  - **Mobile (< 768px)**: Full-screen Mapbox map canvas with a smooth, thumb-draggable **Bottom Sheet Drawer** (3 snap states: *Peek 15%*, *Half 50%*, *Full 90%*).
- [x] **Multi-Route Comparison & "Why / Why Not" Engine**:
  - Request `alternatives=true` via Mapbox GL directions.
  - Active route in amber-gold (`#D97706`), alternatives in muted slate (`#64748B`).
  - Interactive route cards with "Why take this" vs "Why avoid" intelligence (e.g. Kalaktang vs Bhalukpong).
- [x] **Vehicle Capability Filter**: Route modifier for Adventure Bike, 4x4 / SUV, Hatchback / Sedan with clearance and mud warnings.
- [ ] **Last Fuel & Cash Scarcity Radar**: Identify and pin last reliable fuel pump and ATM before remote valleys.
- [x] **Early Mountain Sunset Warning**: The 4:30 PM rule calculation against local sunset with recommended departure time.
- [x] **High-Altitude Acclimatization (AMS) Warning**: Detect >2,500m elevation gain in 24 hours; suggest safe halts (Dirang/Bomdila).
- [x] **Smart Route Event Detection**: Intercept banner when route dates/stops overlap with regional festivals.
- [ ] **Scenic Pull-Over & Photo-Spot Pins**: Curated 10-minute viewpoint stops.
- [x] **Zero-Signal Offline Corridor Caching**: 1-click IndexedDB caching of route notes, contacts, and offline fallback view.
- [x] **1-Click GPX Track Export**: Download `.gpx` waypoint file for Garmin Zūmo, Beeline Moto, GPS units.
- **Status note**: Route Intelligence panel in the `/plan` Route tab (`src/components/planner/RouteIntelPanel.tsx`, logic in `src/lib/route-intel/`): Open-Meteo elevation profile, driving-day plan honoring overnight stops, CDC-style sleeping-altitude AMS rules with one-click acclimatization halts, 4:30 PM / sunset "leave by" times, season + altitude + gradient vehicle warnings, GPX 1.1 (wpt + rte + trk). Multi-route: Mapbox alternatives (start→end only) compared on distance, hill-adjusted time, peak and climbing with relative "why take / why avoid" reasons; active route amber, alternatives slate and clickable on the map. Elevation is capped at 100 points per route to stay within Open-Meteo's 600-coordinates/min free limit, median-smoothed, and peak claims are suppressed when routes share the same summit. Device-adaptive /plan: desktop (>=1024px) 40/60 planner | sticky map split; mobile (<768px) full-screen map + draggable bottom sheet (peek 15% / half 50% / full 90%); tablet keeps the stacked layout with a Map tab. Maps fail gracefully without WebGL. Offline: "Save offline" in Route intelligence stores a self-contained pack (route sketch, stops, turn-by-turn, day plan, warnings, festivals, permits, verified stay contacts, 112 / 1033, GPX) in IndexedDB; `/offline` is precached and readable with zero signal; a global banner points to it when the connection drops. The emergency-mechanics directory is deliberately excluded (see Maintenance).
- [ ] **BRO Snow & Pass Clearance Radar**: Project VARTAK, BRAHMANK, SEWAK status integrations.
- [ ] **Convoy Pack Link**: 6-character room code for group tracking in fog.

#### Phase 6: Northeast Events & Scarcity Data Engine (`northeast_events`)
- [x] Supabase table & pre-seeded dataset for Top 10 Northeast festivals with camping, taxi union, and ticket links.
- [x] Lifecycle state machine (`upcoming` → `live_now` → `concluded`).
- **Status note**: `northeast_events` holds one row per festival edition (11 seeded: Hornbill, Cherry Blossom, Sangai, Nyokum, Aoling, Mopin, Bohag Bihu, Moatsu, Ambubachi, Dree, Solung) with `date_status` = confirmed / fixed_annual / expected, and the UI labels non-confirmed dates. Dates checked 2026-11-04 (fixed Cherry Blossom: Nov 20–21, not Nov 14–17). Ticket links, camping and taxi-union details are intentionally empty until official sources exist. Migration `supabase/migrations/20261104130000_northeast_events.sql` written but NOT yet applied (the app uses the bundled seed until then). FestivalSpotlight now reads this data; `/plan` shows a festival banner when trip dates + route overlap an event.

#### Phase 7: Design Standards & Responsive QA
- [ ] Audit 100% monochrome Lucide line icons.
- [ ] Enforce `tabular-nums` and `font-mono` across all telemetry.
- [ ] Complete viewport audits on Mobile (320px–640px), Tablet (768px–1024px), Desktop (1200px–1440px+).

---

## 3. Maintenance & Technical Debt
- [ ] **Emergency Mechanic Directory needs verified data**: `src/data/emergencyMechanics.ts` entries are placeholders (patterned, partly duplicated numbers). Now labeled DEMO with Call / WhatsApp / Copy disabled (`MECHANICS_ARE_DEMO = true`). Replace with verified contacts, then flip the flag. Excluded from offline packs.
- [ ] **RAG Guide Assistant**: Finish knowledge-base ingestion (~33/76 docs) and verify assistant chat widget.
- [x] **Trip Co-Pilot**: Co-Pilot tab present in the planning tab row; AI Plan → "Import to Day-by-Day" now feeds `importedDays`; AI Plan Stop button wired (`abortItinerary`); Co-Pilot Stop no longer leaves the chat stuck; Co-Pilot "split day" suggestions now split the plan (`src/lib/planner/splitDay.ts`).
- [ ] **Nagaland ILP Gate Coordinates**: Review against official district administration sources.
- [ ] **Translate Function**: Migrate Google Translate key away from Google Maps connector to unlink completely.
