## Goal
Turn TripWeave into a fully real-time, production-grade application: every social, planning, safety, and vendor surface updates live; offline gaps are healed; flaky paths are hardened.

## Current state (audit)
- Realtime already enabled on: `profiles`, `stories`, `post_reactions`, `post_poll_votes`, SOS chat, trip presence.
- Polling/stale data on: community feed, comments, bookmarks, likes, notifications, friend requests, DMs (5s poll), group trips, ride plans, rental leads (vendor dashboard), road reports, pit stops, push subscriptions, streaks.
- Optimistic UI missing on most mutations → flashes/refetches.
- React Query invalidations are coarse (whole `community-posts` tree refetched on every interaction).
- No global "connection status" or reconnection/backoff strategy.
- Edge functions (AI itinerary, road-scrape, translate) are request/response — no streaming surfaced in UI for road/traffic.
- Presence (who's online) only exists for trip planner; no global presence.
- Service Worker caches Supabase responses (NetworkFirst) — can serve stale realtime data.

## Plan (phased, shippable)

### Phase 1 — Realtime data layer (foundation)
1. **Add a single `useRealtimeTable` hook** that subscribes to `postgres_changes` and patches React Query cache in place (no refetch). Handlers for INSERT / UPDATE / DELETE update the matching `queryKey` shape.
2. **Migration**: add the following tables to `supabase_realtime` publication and set `REPLICA IDENTITY FULL`:
   `community_posts`, `post_comments`, `post_likes`, `post_bookmarks`, `post_images`, `notifications`, `friend_requests`, `direct_messages`, `conversations`, `group_trips`, `group_trip_participants`, `ride_plans`, `ride_participants`, `rental_leads`, `road_reports`, `pit_stops`, `pit_stop_votes`, `community_members`, `user_follows`, `user_streaks`, `sos_requests`.
3. **Global `RealtimeProvider`** mounted in `App.tsx`: opens one shared channel per concern (feed, social, safety, vendor) instead of N channels per component. Tracks connection state and surfaces a "Reconnecting…" toast on drop.

### Phase 2 — Feed & social live
4. **Community feed**: new posts prepend live with a "X new posts" pill (already partial via `NewPostsPill` — wire it to realtime instead of polling). Likes/reactions/comments/bookmarks update counts in-place via cache patch.
5. **Comment threads**: realtime inserts into `post_comments` push into the tree without refetch.
6. **Notifications bell**: subscribe to `notifications` filtered by `user_id=auth.uid()`; unread badge increments live, toast on new.
7. **Friend requests + DMs**: drop the 5s poll in `useDirectMessages`; subscribe to `direct_messages` filtered by `conversation_id`. Mark-read fires on visibility.
8. **Global presence**: extend `usePresence` heartbeat + a Supabase Presence channel so `PresenceDot` reflects live online state everywhere (header, post cards, DMs, friends list).

### Phase 3 — Planning & collaboration live
9. **Group trips / ride plans / participants**: realtime join/leave updates counts and participant chips instantly.
10. **Collaborative trip planner**: extend existing `CollaboratorsLayer` — broadcast itinerary edits (add/remove/reorder stops) via a Broadcast channel keyed by trip id; merge with last-write-wins + presence cursors.
11. **Trip invites / join requests**: realtime status updates (pending → approved) without refresh.

### Phase 4 — Safety & vendor live
12. **Road reports + Pit stops**: realtime markers appear on map within seconds; upvotes update live.
13. **SOS**: already realtime for chat; add realtime list of active SOS within 50 km filter on the client.
14. **Vendor dashboard**: realtime `rental_leads` — new leads pop in with sound/toast; claim status syncs across vendor sessions.

### Phase 5 — Optimistic UX & correctness
15. Add optimistic updates + rollback for: like/react, bookmark, follow, comment, join ride/trip, claim lead, upvote pit-stop/road-report.
16. Replace remaining `invalidateQueries` shotguns with targeted `setQueryData` patches.
17. Add `onError` toasts + retry for mutations.

### Phase 6 — Streaming & async
18. **AI itinerary**: already has `streamAIItinerary.ts` — wire token-by-token rendering into `AIPlanner` UI with cancel button.
19. **Road-scrape / road-traffic edge functions**: return SSE so the Road-Watch tab fills progressively; persist results to `road_reports` so all clients see them via realtime.

### Phase 7 — Connectivity, offline, hardening
20. **Service Worker**: switch Supabase REST/Realtime requests from NetworkFirst → NetworkOnly (realtime must never serve cache). Keep CacheFirst only for static assets/tiles.
21. **Offline queue**: queue mutations (post create, comment, SOS, road report) in IndexedDB; flush on reconnect.
22. **Reconnect strategy**: exponential backoff, resubscribe channels, refetch active queries once on reconnect.
23. **Rate limits**: debounce typing-indicator broadcasts and presence heartbeats.

### Phase 8 — Observability & QA
24. Extend `observability.ts` to log realtime channel events (subscribed, closed, error) into the diagnostics panel.
25. Add a `/diagnostics` page (gated) showing channel health, query cache size, pending mutations.
26. Smoke test matrix: two browsers side-by-side for feed, DMs, planner, vendor, SOS.

## Technical notes
- Use Supabase JS `channel.on('postgres_changes', { event, schema:'public', table, filter })` with one channel per concern, not per component.
- For filtered subscriptions on auth.uid() data, filter server-side (`filter: 'user_id=eq.<uid>'`) to avoid leaking events.
- `REPLICA IDENTITY FULL` is required for UPDATE/DELETE payloads to include old row — needed for cache patching.
- Cache-patch pattern:
  ```ts
  queryClient.setQueryData(['community-posts', feed, tag], (old) => patch(old, payload));
  ```
- Broadcast (not postgres_changes) for ephemeral planner edits and typing indicators.
- Presence channel for online users; one channel app-wide.

## Out of scope (call out)
- Multi-region / horizontal scaling of Supabase project.
- Native push beyond the existing Web Push (already implemented).
- Full CRDT for planner — using LWW + presence is sufficient for v1.

## Suggested rollout order
Phase 1 → 2 → 5 (in parallel with 2) → 3 → 4 → 6 → 7 → 8. Each phase is independently shippable.
