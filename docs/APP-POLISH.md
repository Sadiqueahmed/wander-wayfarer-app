# App polish review (R1.61), 2026-12-19

The real Android app on the owner's phone, signed in, with live data: 38 screenshots in `~/Desktop/ridgeloom-app-review/` (contact sheets `sheet-01…10.png`). Checked against one rule set:
- the main action within thumb reach;
- targets ≥44px and text ≥14px;
- one primary button per screen;
- one title;
- the same headers, cards and empty states everywhere;
- no website leftovers;
- short, plain copy.

The bar is Strava-level: calm screens, one obvious action, nothing floating over content.

> Not ours: the white "Starts at 11:00 PM" bubble on the left of every screenshot is another app's overlay on the phone (a live-score style bubble), not Ridgeloom.

## P0: looks broken (fix first)

| # | Where | Problem | Fix |
|---|---|---|---|
| 1 | Every screen | The floating guide button (amber ring) sits over content and over bottom bars: Report a problem, Near you, WhatsApp host, Plan a trip, Add as stop. On Community it stacks beside the Post button. No pro app floats a helper over everything. | Take it off the screens. Open the guide from Me's Settings sheet (owner's pick). |
| 2 | Cafe page (`/explore/<cafe>`) | It's the website's page inside the app (`Place.tsx` skips `AppPlaceView` for cafes):<br>• **two back buttons and two share buttons** (app bar + photo overlay);<br>• the "Arrive · Add as stop" bar is see-through, so text shows behind it;<br>• the tab bar shows under it. | Give cafes the app's place screen: photo header, a solid bottom bar (Save · Add as stop) and no tabs, with the cafe facts card inside. |
| 3 | Offline trips, empty | The "Plan a trip" button is almost unreadable (pale on pale). There are two titles ("Offline trips" in the bar plus a big serif one, the website font), and the copy talks about "Route intelligence", a name the app doesn't use. | One title, the app's empty state (icon, one line, one amber button), and plain copy: "Save a trip to open it with no signal." |

## P1: unprofessional, worth fixing

| # | Where | Problem | Fix |
|---|---|---|---|
| 4 | Me › My trips | Every card has three buttons (Edit Itinerary, Preview, red Delete trip) and the full start address ("Arunodoi Path Ghoramara Road 17a, Guw…"). The list is a wall of buttons. | Card = name, "Guwahati → Tawang", dates and a status chip; tap opens the trip. Delete moves into a ⋯ menu with a confirm. |
| 5 | Saved, Permits, Offline, Notifications, Festivals | Two titles: the bar's plus a big page title, sometimes also an eyebrow ("PLAN", "CAFE STOPS", "FESTIVAL · ARUNACHAL PRADESH"). | Done in R1.61b: tab roots keep their large title; every other screen has only the bar's title (Android standard), and detail pages (a festival, a club) keep their big name as content. No eyebrows in the app. |
| 6 | Festival page | The bar's title says **"Explore"** (wrong). There's a second back link, "← Festival calendar", right under the bar's back arrow. | Title = festival name. Remove the in-page back link in the app. |
| 7 | Long website intros | Permits (3-line intro), Festivals ("Plan the ride around one…"), Stays ("Call or WhatsApp the host. No commission."), Explore list ("Filter by month and how you ride."). | Cut to nothing, or one short line in the app. |
| 8 | Explore list | A "Plan a trip" button on every card repeats the same action down the list. | The whole card opens the place (it already does). Keep only Save on the card. |
| 9 | Stays list | Stays without a photo show a big grey house icon in a photo-size box, which looks unfinished. "Checked by Ridgeloom" is a big pill on every card. | No photo → a compact text card (no empty box). Shrink the trust tag to a small check icon + "Checked". |
| 10 | Notifications | "New friend request!" rows have no Accept button (you have to open something else). There's an × on every row, and exclamation marks. | Inline **Confirm / Delete** on friend requests (Instagram pattern), no × (swipe to clear), no "!". Grouping comes with N1. |
| 11 | Community posts | Zero counts show ("☺ 0 💬 0"), which reads as an empty app. | Hide a count until it's 1+. |

## P2: small, do with the screen's PR

- 12. The app bar shows the **previous screen's title** while a new screen loads: `appTitle()` falls back to `document.title` before the page sets its own. Fix: fall back to the tab name until the page's title arrives.
- 13. A wrong club link (`/community/clubs`) shows a skeleton forever. It needs a "Club not found" state.
- 14. Cafes screen title "Coffee rides in Northeast India" is long, and the chip that opens it says "Cafes". Use "Cafes".
- 15. Place page: the ⋯ button sits on the hero photo over the title's line.
- 16. Photo credits ("Photo: Kanishk2811 · CC BY-SA 4.0") on cards in Home and Festivals. CC BY-SA needs credit, so keep them on the detail screen and in the photo viewer, but cards can drop them (keep this only if the licence holds with credit on the detail page; I'll check each source before removing).

## Already good (keep)
- Home hero and "Plan a trip"
- The Ride tab after R1.59/R1.60
- Messages
- Place page (non-cafe) and stay page bottom bars
- Explore map with the bottom sheet
- Community tabs
- Me's menu rows

## Decisions (owner, 2026-12-19)
- Guide: off every screen. It opens from an "Ask the guide" row in Me's Settings sheet (a top-bar ✦ was tried first and looked odd).
- Fix order approved as below, one PR each, stop and report after each.

## PRs
- R1.61a: guide button + cafe page as the app's place screen (P0 1–2)
- R1.61b: one-title rule + website leftovers across Saved, Permits, Offline, Notifications, Festivals, festival page (P0 3, P1 5–7, P2 12, 14)
- R1.61c: lists: My trips cards, Explore list cards, Stays cards (P1 4, 8, 9). Done 2026-12-20.
- R1.61d: Notifications and Community details (P1 10–11, P2 13, 15). Done 2026-12-20. (Owner: N1 next, then R1.61e.)
- R1.61e: photo credits on cards (P2 16), after checking each licence. Done 2026-12-20: off for CC 4.0/CC0, kept for CC 2.0/3.0, permission, AI and area photos.

Each PR: screenshots at 360px, the app specs, an install on the phone, then stop and report.
