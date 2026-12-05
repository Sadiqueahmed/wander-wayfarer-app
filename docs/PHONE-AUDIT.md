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

## Phone tidy-up rules (R1.31, 2026-12-05)
Applied below 640px; tablet and desktop stay as they are.
1. **Action rows never wrap.** 2–4 actions: an equal-width grid. More: one row that scrolls sideways with a right-edge fade (`no-scrollbar pr-8 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] sm:[mask-image:none]`).
2. **Small empty states.** `<EmptyState compact />`: one short row, not a tall dashed card. No second "add" button when one sits right above.
3. **Row cards have a fixed thumbnail** (88px square, `self-start`).
4. **One box level.** No card inside a card inside a section; use rows with dividers in one box.
5. **Floating buttons never cover content.**
6. **One spacing scale:** 16px sides, 12px inside cards, 24px between sections.

### R1.31d: the rest of the app at 360px
| Page | Finding (rule) | Status |
|---|---|---|
| Road | 112/108 below the sign-in box; sign-in box inside the SOS card (4); number tiles uneven heights; duplicate SOS chip; jump and help-kind rows cut with no fade (1); report button in SOS red; tall empty states (2) and a second "Add a help point"; car and flight copy on highways; month picker cut to "Dec ←…"; region cards inside a card (4); pit stops with their own centred heading; 24px crowd dots | Fixed in R1.31d-1 |
| Explore | Every place is a ~360px card, so 49 places is a ~19,000px page; "49 places" shown twice; zero-count state chips; "Asia first green village" typo | Next (R1.31d-2). Grouping by state stays in P11.8 |
| Stays | "+2" amenity chip cut at the card edge; host links in a dashed box holding two rows (4) | To do |
| Festivals | Month row has no fade (1); "Meghalaya 0" chips | To do |
| Stories | Category row has no fade (1); the state picker sits alone on its own line | To do |
| Permits | Empty result is a dashed box (2) | To do |
| Cultures | Fine | — |
| Me, Messages | Need a signed-in look (e2e mocks) | To do |

## Re-running the audit
The CI guard covers overflow. For a full look, open the pages in Chrome DevTools at 360px with **zoom 100%** (not "Fit to window", which shrinks the page and makes text look soft), then check on a real phone.
