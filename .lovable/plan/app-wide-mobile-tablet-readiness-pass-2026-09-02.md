# App-wide mobile & tablet readiness pass

Goal: every page works and looks intentional on any phone (320px–430px), any tablet (768px–1180px, portrait and landscape), and in a future Play Store WebView/PWA shell — no horizontal scrolling, no clipped controls, no unreachable buttons under system bars.

## Scope

A systematic pass over all routes, in this order:
1. Global shell — viewport meta, safe areas, base overflow rules, tap targets
2. High-traffic pages — Home, Plan Trip, Community, Profile, Destinations
3. Remaining pages — Northeast, Campendium, Messages, Guides, Auth, Vendor Dashboard, Reputation, Saved, Community Detail, Destination Detail, AI Planner
4. Verification on real viewport sizes with screenshots

## What gets fixed

**Global shell**
- Add `viewport-fit=cover` to the viewport meta and safe-area padding utilities (`env(safe-area-inset-*)`) so notches and Android gesture bars never overlap content. Currently no safe-area handling exists anywhere.
- Add a global rule preventing accidental horizontal overflow (`overflow-x-hidden` on the page wrapper) plus a reusable "scroll-x" utility for intentionally scrollable strips.
- Enforce minimum 44px tap targets for icon buttons, tabs, and feed action rows.
- Make the header/nav and any fixed bottom bars respect safe areas.

**Tab bars**
Several tab strips use fixed `grid-cols-N` that squeeze or clip labels on narrow screens (Road Watch 5 columns, Booking Hub 4 columns, Community Detail 3 columns, Profile 8 columns, Plan Trip 4–5 columns). All become horizontally scrollable strips on mobile and settle into grids from `sm`/`md` up, matching the pattern already used in Plan Trip and Profile.

**Layout patterns per page**
- Multi-column desktop layouts (Community 3-column, Campendium split-screen, Plan Trip map + panel) get explicit tablet behaviour: 2-column at `md`, stacked at mobile, with the map given a bounded height instead of competing for viewport space.
- Cards/grids audited so `grid-cols-2` never produces cramped cards below 380px.
- Long text, place names, and email/URL strings get truncation or wrapping so they can't push layouts wide.
- Dialogs, sheets, and the map picker modal get mobile-height caps with internal scrolling so their action buttons are always reachable.
- Tables and wide data rows (Vendor Dashboard, rentals) become card lists on mobile or get a scroll container.
- Fixed-width elements (e.g. `w-[600px]` decorative ring, `w-[160px]` selects) made responsive.

**Interaction details**
- Sticky/floating elements (Co-Pilot button, SOS, new-posts pill) positioned clear of safe areas and each other.
- Inputs sized to avoid iOS zoom-on-focus (16px base font on form fields).
- Horizontal carousels get momentum scrolling and hidden scrollbars.

## Verification

Automated screenshot sweep via Playwright at these viewports for every route:
- 320×640 (small phone), 390×844 (iPhone), 430×932 (large phone)
- 768×1024 and 1024×768 (iPad portrait/landscape), 1180×820 (iPad Pro landscape)

For each screenshot, check: no horizontal scroll (`scrollWidth <= clientWidth`), no element overflowing the viewport, primary CTA visible and tappable. Issues found get fixed and re-shot until clean. A short summary of the sweep results is reported at the end.

## Notes

- Purely layout/presentation work — no changes to data fetching, business logic, or backend.
- All styling stays on existing semantic design tokens; no hardcoded colors introduced.
- No new dependencies.
