## Goal
Cut the initial JavaScript bundle and image payload so the first paint and TTI improve on every page — especially `/`, where the user lands.

Tackling the most urgent improvement first: **route-level code splitting + image lazy-loading**. Streaming AI itinerary responses is queued for the next pass.

## Scope

### 1. Route-level code splitting (`src/App.tsx`)
Keep `Index` eagerly imported (it's the landing route — splitting it would just add a flash). Convert every other route to `React.lazy` and wrap `<Routes>` in `<Suspense>` with a lightweight fallback.

Routes to lazy-load:
- `PlanTrip`, `AIPlanner`, `About`, `Destinations`, `DestinationDetail`,
  `Campendium`, `Northeast`, `Guides`, `GuideDetail`, `WriteGuide`,
  `Community`, `CommunityDetail`, `AuthPage`, `ResetPassword`, `Profile`,
  `UserProfile`, `Messages`, `VendorDashboard`, `Reputation`, `NotFound`.

Suspense fallback: a minimal full-screen skeleton (matches existing design tokens, no spinner flash for fast chunks). Reuse existing skeleton primitives if present.

### 2. Image lazy-loading + decoding hints
Sweep image-heavy components and add `loading="lazy"` + `decoding="async"` to non-LCP `<img>` tags. The LCP image on `/` (hero) stays eager with `fetchpriority="high"`.

Targets (will confirm during build):
- `CommunityFeed` / `PostCard` media
- `Destinations` grid cards
- `Guides` cards and `GuideDetail` cover images
- `Campendium` and `Northeast` cards
- `Profile` avatars/cover in lists (already-rendered avatars in dropdowns stay eager)

Also add `width`/`height` attributes where missing on known card images to prevent CLS.

### 3. Verification
- Confirm `dist/` chunk split after build (each lazy page becomes its own chunk).
- Smoke-check that lazy routes still render (navigate to `/community`, `/ai-planner`, `/profile`).
- Spot-check Network panel: images below the fold defer until scroll.

## Out of scope (intentionally)
- Bundle-analyzer wiring, manual `manualChunks` tuning, prefetching on hover — can layer on later if numbers warrant.
- `srcset`/responsive images and AVIF/WebP conversion — separate larger pass.
- Any business-logic or UI redesign changes.

## Next up after this
Streaming AI itinerary responses in `AIPlanner` (switch the edge function + client to SSE/streamed chunks so users see tokens as they arrive).
