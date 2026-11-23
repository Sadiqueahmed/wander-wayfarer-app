# Ridgeloom on Android Auto: the copilot

Decided 2026-11-23, after the owner tested RideSense on a real Android Auto screen.

## The product decision
**Google Maps navigates. Ridgeloom is the copilot beside it.** It gives alerts, guidance, the group's status, stops and help. It never gives turn-by-turn directions and never becomes the main app on the dash.

RideSense took the other path. It's a Navigation-category app with its own map and its own turn-by-turn directions, and it still gates its car screen ("This is a beta feature. You don't have access to Android Auto yet."). The owner declined that path: Google Maps is better at navigation, and the copilot is the product. This also keeps the 2026-11-09 decision: no routing engine, no per-request routing cost.

## What a copilot can and can't do on Android Auto
**Can:**
- Heads-up cards on the dash while Google Maps keeps navigating, read aloud, with voice reply (messaging-style notifications).
- Our own screens built from Google's templates (POI category): a list of places on a small map Google draws, place details, and a Navigate button that opens Google Maps.

**Can't:**
- A live widget tile on the Android Auto home screen. Only navigation and media apps get one.
- Our own drawn map, or a friends map next to Google Maps.
- An SOS button on the car screen. Sending SOS stays on the phone; receiving one shows as an alert.
- A convoy list as its own screen. The group shows as alerts and short status text: "Rahul is 2.5 km behind", "Regroup at Dawki Café in 5 km", "SOS from Aisha".

## Phases (one PR each; the owner tests on the real screen after each)
| | What | Size |
|---|---|---|
| AA.0 | These docs, the TASKLIST section | done |
| AA.1 | Copilot alerts on the dash: each Ride Together ride is a group conversation (`MessagingStyle`, reply, mark-as-read). Rider behind, route changed (R2.0), regroup ahead, SOS received, arrived. Read aloud, voice replies. Needs a small ride group chat, because Google only approves messaging apps that carry real conversations. Desktop Head Unit (DHU) setup happens here. | ~2 weeks |
| AA.2 | Trip and help screens (POI category): today's stops, nearby help (fuel, mechanic, hospital), regroup point, "next stop in 2 km" / "last fuel for 60 km". A native `:car` module, behind a server flag for beta riders first. Follows `2026-11-22-poi-plan.md`, Tasks 1–9. | ~3–4 weeks + Google review |
| AA.3 | Optional: the same alerts spoken through a helmet intercom or the phone's Bluetooth, for bikes without a dash screen. | later |

**When:** after R1.5–R1.8 and R2.0 (R2.0 creates the "route changed" alert), before P11.8.

**Cost:** ₹0. The Car App Library, the DHU, Android text-to-speech and Google's car review are free. Data comes from Supabase (free tier) and our own help-point data. No routing API and no map tiles on the car, since Google draws the template map.

## Files here
- `README.md`: this plan (the source of truth for scope).
- `2026-11-22-poi-plan.md`: the owner's detailed POI plan from 2026-11-22. Its Tasks 1–9 are the build steps for AA.2. Its "Ride group screen (D)" (Task 10) is dropped: a convoy list isn't allowed as its own screen, and the group lives in AA.1's alerts instead.
