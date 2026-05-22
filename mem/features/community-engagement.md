---
name: Community Engagement Features
description: Stories (24h), 6 reactions, polls, following/discover feed split, daily streaks
type: feature
---
- **Stories**: 24h ephemeral posts in `stories` table; storage bucket `community-images` (path: `<uid>/stories/`); auto-expires via `expires_at` filter. `story_views` tracks seen ring.
- **Reactions**: `post_reactions` table, 6 types (heart/fire/wow/pray/laugh/mind), unique per (post,user). UPSERT on change. Legacy `post_likes` kept for back-compat but UI uses reactions only.
- **Polls**: Posts tagged `poll`; `post_polls` (1:1 with post), `post_poll_options`, `post_poll_votes` (unique per poll+user, UPSERT for vote change).
- **Feed split**: `useCommunityPosts(feedType)` where feedType ∈ {"discover","following"}; following uses `user_follows` table.
- **Streaks**: `user_streaks` + `checkin_streak()` SECURITY DEFINER RPC. Auto-called once per day per session via `useStreak` hook (sessionStorage key `tw_streak_checkin_YYYY-MM-DD`).
- **Realtime**: stories, post_reactions, post_poll_votes added to `supabase_realtime` publication.