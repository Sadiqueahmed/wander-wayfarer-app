# Phone layout audit (R1.29, 2026-12-05)

Most riders use Ridgeloom on a phone, in the browser or the app (same code). Every rider-facing page was measured at **360×800**, the narrowest common Android width: about 45 pages signed out with real data, plus the signed-in pages with the e2e mocks.

## Rules for phone screens
- **No sideways scroll** at 360px. Enforced in CI by `e2e/phone-layout.spec.ts`.
- **Text:** main 16px, secondary 14px, meta (dates, counts, chips, credits) at least **12px** (`text-xs`). Don't use `text-[11px]` or smaller for anything a rider reads. Exceptions: the export preview (mimics print), avatar initials, and tiny badges on photos.
- **Tap targets: at least 44px on touch.** Use the `desk:` variant (docs/sizing.md) to shrink them for mouse users only.
- **Names and places wrap** (`line-clamp-2`) instead of being cut with "…". Cutting is fine for photo credits.
- **Search on phones opens full screen** (PlacesAutocomplete), not a dropdown under a narrow box.

## What the audit found and what fixed it
| Finding | Where | Fix |
|---|---|---|
| Place suggestions ~180px wide, names cut ("Kisa…") | planner stops, all place boxes | R1.28d full-screen phone search (#207) |
| Map toolbar on 2 rows; header line cut off | /plan | R1.29a (#208) |
| 11px text on nearly every page (180 uses) | labels, chips, footer, bottom nav, credits | R1.29b → 12px (#209) |
| 36px buttons, 20px back link, 36px chips | For-you cards, stories, cultures | R1.29c → 44px on touch (#210) |
| Festival venue cut after 2 words | festival cards (home, calendar, cultures, state guides) | R1.29c wraps to 2 lines |
| Sideways scroll | none found | R1.29d guard keeps it that way |

Not changed: the Mapbox attribution control (third-party). Festival-name links measured at 25px tall are fine, because the whole card is the tap target.

## Re-running the audit
The CI guard covers overflow. For a full look, open the pages in Chrome DevTools at 360px with **zoom 100%** (not "Fit to window", which shrinks the page and makes text look soft), then check on a real phone.
