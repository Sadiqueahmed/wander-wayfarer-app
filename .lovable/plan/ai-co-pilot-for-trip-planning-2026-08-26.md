# AI Co-Pilot for Trip Planning

## What exists today

The Plan Trip page already has an "AI Plan" tab that streams a day-by-day itinerary from a Lovable AI Gateway call inside the `ai-itinerary` edge function. It is one-shot: you press a button, get days with morning/afternoon/evening lines, and there is no way to talk to it, refine it, or push the result into the Day-by-Day tab you actually edit and export.

So you don't need to bolt Gemini on — AI is already in the backend through the Lovable AI Gateway. What's missing is a co-pilot experience and much richer, more practical context feeding it.

## What gets built

### 1. Co-Pilot chat panel (new)

A collapsible "Co-Pilot" panel on the Plan Trip page (its own tab, plus a floating button on mobile) with a streaming chat:

- Knows your current trip: start/end, all stops with coordinates, dates, travellers, budget, vehicle and fuel type, computed route distance/duration, hill-route buffer, and the current day plans.
- Answers practical planning questions: "is 3 days enough for Tawang?", "where should I break the ride?", "what do I do if Sela Pass is shut?", "cheaper alternative to this stay".
- Quick-prompt chips so it is not a blank box: Tighten the pace · Add rest days · Make it budget-friendly · Best photo stops · Permits I need · Monsoon risk.
- Streams tokens live, keeps conversation history for the session, and can be cleared.

### 2. Actionable suggestions

When the co-pilot proposes changes, they arrive as structured suggestion cards, not just prose:

- "Add stop: Dirang between Bomdila and Tawang" → Add to route button (inserts the waypoint and re-runs the route).
- "Day 2 is 320 km — split it" → Apply to itinerary button.
- Each card shows why, so you can ignore it.

### 3. Richer, more practical itinerary generation

The existing Generate Smart Itinerary flow gets upgraded inputs and outputs:

- Feeds real route data (leg distances/durations, hill-route buffer) instead of just place names, so daily driving is realistic rather than invented.
- Adds Northeast-specific practical fields per day: road/terrain note, permit or checkpoint reminder, fuel-stop advice, network/ATM warning, sunset-driving caution, and a food/stay suggestion with an estimated cost.
- Adds a difficulty/pace label per day and a warning when a day exceeds a sane driving limit.
- Keeps live streaming so days appear one by one.

### 4. Push AI plan into your working itinerary

A single Use this itinerary action converts the AI days into Day-by-Day entries (legs, POIs, lodging, notes with times and costs), so the AI result flows into the existing edit, autosave, PDF and share paths instead of being a read-only preview.

## Technical notes

- New edge function `ai-copilot`: streaming chat over the Lovable AI Gateway, with the trip context serialized server-side into the system prompt, plus a tool for emitting structured suggestions (add_stop / split_day / replace_activity / warn) that the UI renders as action cards. Streamed via SSE, consumed by a new `src/lib/streamCopilot.ts` in the same style as `streamAIItinerary.ts`.
- `ai-itinerary` prompt and tool schema extended with the practical fields above and with real leg data; still streamed and parsed by the existing incremental parser.
- Model: all server-side gateway calls use the platform's standard chat model (`openai/gpt-5.6-sol`) over the gateway's streaming API — the app's AI already runs through the Lovable AI Gateway, so no separate Gemini API key or billing is needed.
- New UI: `src/components/planner/CoPilotPanel.tsx` (chat + suggestion cards) and an `apply-to-day-plans` mapper; wired into `PlanTrip.tsx` using the existing `waypoints`, `routeData`, `tripData`, `dayPlans` state and the existing `RoutePlanner` waypoint update path.
- No schema changes; chat history is session state only (no new tables).
- Errors surface plainly per gateway semantics (rate limit / credits / blocked), no silent retry loops.
