# Database audit (R1.26 b3)

Read-only check of the **live** database (project `kdzydvomvwttkegnpyhb`) on 2026-11-30, done with catalog queries (`db query --remote --read-only`), plus a scan of the client code for reads with no limit. Nothing was changed. Fixes go in a separate PR with migrations.

## Passed

- **SECURITY DEFINER functions:** all 110 in `public` have a fixed `search_path`.
- **RLS** is on for every table. The 9 tables with no policies (`api_usage`, `api_global_usage`, `api_guest_usage`, `kb_chunks`, `kb_documents`, `push_devices`, `ride_alert_log`, `road_scrape_cache`, `sos_push_log`) are deny-all, and only the service role (edge functions) reaches them.
- **Live locations** still match `docs/PRIVACY-LOCATION.md`. Only ride members can read `live_positions` and `live_checkins`. An active SOS is visible to signed-in riders only and closes after 24 h (0 stale today). `push_devices` and `push_subscriptions` can be read by their owner only.
- **Anonymous writes** have only two policies: newsletter and testimonials. Both check length and format, and neither has a rate cap (that's R1.26 b6).
- **Anonymous-callable SECURITY DEFINER functions** (16) are read-only checks, token or slug lookups (`get_live_watch`, `get_shared_trip`), aggregate counts, or triggers. None returns private rows.
- **API row cap:** `max_rows = 1000`, so no single request can return more than 1,000 rows.

## Findings

| # | Severity | What | Why it matters | Fix |
|---|---|---|---|---|
| 1 | **Medium (bug)** | `direct_messages` (`hooks/useDirectMessages.ts:139`), `trip_invite_messages` (`hooks/useTripInviteChat.ts:26`) and `post_comments` (`hooks/useCommunityPosts.ts:366`) load the whole thread **oldest first, with no limit**. | When a thread passes 1,000 rows, the 1,000-row cap returns the oldest messages and the **newest ones silently go missing**. Before that, every open loads the full history. | Load the newest N in descending order, reverse them on the client, and add "load earlier" later. No migration. |
| 2 | **Medium** | `profiles` can be read by **anon**, every column including `last_seen_at`, `location`, `preferences` (the garage), `bio` and `hide_from_search`. `profiles` is also in the Realtime publication. | A signed-out scraper can list every rider and see when each one was last online. `hide_from_search` hides a rider from in-app search only, not from the table. | Migration: revoke anon `SELECT` on `last_seen_at`, `preferences` and `hide_from_search`, keeping name, avatar and bio for public pages. First check which signed-out pages read profiles. |
| 3 | Low–medium | `user_follows`, `ride_participants` and `group_trip_participants` can be read by anon (`true` policy). | The social graph and who joins which ride are visible to anyone signed out. | Change these to `authenticated`, unless a signed-out page needs them (check first). |
| 4 | Low | `vibe_ratings` shows `rater_id` and `comment` to every signed-in user. | Riders can see exactly who rated them, and how. | Expose only the aggregate (`get_user_vibe_score` already exists), or hide `rater_id`. |
| 5 | Low | Anon can call `count_story_view` and `record_listing_view` without a cap. | Guide view counts and hosts' listing view stats can be inflated with a loop. | Count only signed-in views, or one per user per day (like `post_views`). |
| 6 | Low | 119 non-DEFINER functions have no fixed `search_path` (this is the Supabase linter's `function_search_path_mutable` warning). | Low risk, because they run with the caller's rights. | One sweep migration: `ALTER FUNCTION … SET search_path = public`. |
| 7 | Info | `stories` loads every active story (`hooks/useStories.ts:28`). | Bounded by the 24 h expiry. Fine for the beta. | Revisit after the beta. |

`user_follows` and `friend_requests` reads are per user and small, so I left them alone.

## Fixes

1. **#1:** fixed in the app (newest 200 first, with "Show earlier"). No migration.
2. **#2–#4:** migration `20261225120000_anon_read_limits.sql`, plus app changes that must be live first.
3. **#5:** fixed in R1.26 b6, migration `20261226120000_spam_guard.sql`: daily caps on newsletter sign-ups, no public testimonial writes, and view counters count each person once per item per day (300 a day at most).
4. **#6:** the sweep migration. Left for after the beta (low risk).
