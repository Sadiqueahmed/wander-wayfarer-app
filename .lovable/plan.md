# Facebook-Style Community Overhaul

Transform `/community` from a tabbed layout into a 3-column, scroll-first social hub modeled on Facebook Pages, while preserving all existing features (Match, Bikerhood, Group Trips, Photos, Badges, Challenges, Rankings, Stories, Polls, Reactions, Streaks).

## Layout

```text
┌────────────────────────────────────────────────────────────────────┐
│  Header (existing)                                                 │
├────────────┬─────────────────────────────────┬─────────────────────┤
│ LEFT RAIL  │        CENTER FEED              │   RIGHT SIDEBAR     │
│ (sticky)   │                                 │   (sticky)          │
│            │  • Stories ring                 │                     │
│ • Feed     │  • Rich Composer                │  • Friend Requests  │
│ • Friends  │  • "See N new posts" pill       │  • Online Now       │
│ • Groups   │  • Posts (chronological)        │  • People you may   │
│ • Saved    │    – hover reactions            │    know             │
│ • Events   │    – social-proof line          │  • Trending tags    │
│ • Match    │    – share / comment / react    │  • Upcoming events  │
│ • Bikerhood│  • Infinite scroll              │  • Birthdays        │
│ • Photos   │                                 │                     │
│ • Badges   │                                 │                     │
│ • Rankings │                                 │                     │
│ • Challenges                                 │                     │
│ Shortcuts: │                                 │                     │
│ joined     │                                 │                     │
│ communities│                                 │                     │
└────────────┴─────────────────────────────────┴─────────────────────┘
```

- Left rail and right sidebar are sticky (`top-16`), hidden below `lg`. Mobile keeps a single column with a hamburger sheet exposing the rail (matches existing mobile-up-to-1024 pattern).
- Existing sub-pages (Match, Bikerhood, Trips, Photos, Badges, Challenges, Rankings) become routes inside Community via in-page section switching (URL hash like `#match`) — preserves all current components, drops only the giant `TabsList`.

## Center Feed

1. **Stories ring** — keep existing `StoriesRing`.
2. **Rich composer** (`PostComposer` enhancements):
   - Avatar + "What's on your mind, {name}?" pill that expands into full composer dialog.
   - Quick-action row: 📷 Photo/Video · 📊 Poll · 📍 Location · 😊 Feeling/Activity · 🧗 Group Trip · 🆘 SOS.
3. **"See N new posts" pill** — sticky at top of feed; appears via Supabase Realtime on `community_posts` INSERT; clicking refetches first page.
4. **PostCard upgrades**:
   - Hover-to-pick reaction bar (already exists — improve visibility).
   - Social-proof caption: "Liked by **Alex** and 12 others" / "**Priya** and 2 friends commented" (uses follow graph).
   - Inline Share button → copies link / posts to a community.
   - Comment composer always visible (one-line input), expands on focus.
5. **Chronological order** kept (per user choice).

## Left Rail (`CommunityLeftRail.tsx`)

- Primary nav: Feed, Friends, Saved, Events, Match, Bikerhood, Group Trips, Photos, Badges, Rankings, Challenges.
- "Your Communities" section — lists joined communities from `community_members` with unread dots.
- "See more" toggle.

## Right Sidebar (`CommunityRightSidebar.tsx`)

- **Friend Requests** card — top 3 pending from `friend_requests` with Accept/Decline (reuse `useFriendRequests`).
- **Online Now** — friends with `last_seen_at` within 5 min (new column, see Tech).
- **People You May Know** — uses existing `useSuggestions` / Match data.
- **Trending in Northeast** — top hashtags from `community_posts.tags` last 7 days.
- **Upcoming Events** — `group_trips` starting in next 14 days.
- **Birthdays today** (optional — only if `profiles.date_of_birth` exists; skip otherwise).

## Live Presence

- New `profiles.last_seen_at timestamptz`.
- `usePresence` hook: on mount + every 60s while tab visible, `UPDATE profiles SET last_seen_at = now()` for current user.
- "Online" = `last_seen_at > now() - 5 min`. Green dot on avatars in Right Sidebar and PostCard headers for friends.
- "See N new posts" pill via Supabase Realtime subscription to `community_posts` INSERT (filtered: not self).
- Typing indicator in comments: ephemeral broadcast channel `post-typing:{postId}` (Realtime broadcast, no DB).

## Notifications + Friends Panel

- Reuse existing `NotificationBell` in Header — no change needed unless user wants grouped UI later.
- Friend Requests surface inline in right sidebar (above).

## Tech Section

### New files
- `src/components/community/CommunityLeftRail.tsx`
- `src/components/community/CommunityRightSidebar.tsx`
- `src/components/community/NewPostsPill.tsx`
- `src/components/community/RichComposerTrigger.tsx` (pill that opens existing PostComposer in dialog)
- `src/components/community/SocialProofLine.tsx`
- `src/components/community/PresenceDot.tsx`
- `src/hooks/usePresence.ts` — heartbeat updater
- `src/hooks/useOnlineFriends.ts`
- `src/hooks/useTrendingTags.ts`
- `src/hooks/useNewPostsListener.ts` — realtime INSERT counter

### Modified
- `src/components/CommunityEnhanced.tsx` — replace `Tabs` with 3-column grid; section switching via local state / URL hash; keep all existing sub-views.
- `src/components/community/PostCard.tsx` — add SocialProofLine, PresenceDot on author, always-visible comment input, Share button.
- `src/components/community/PostComposer.tsx` — expose triggers for Photo/Poll/Location/Feeling/Group Trip/SOS as quick-action row.

### Database migration
- `ALTER TABLE profiles ADD COLUMN last_seen_at timestamptz`.
- Index `idx_profiles_last_seen_at` on `last_seen_at DESC`.
- RLS: existing `profiles` policies already allow self-update; verify and add policy if needed.
- Add `community_posts` to `supabase_realtime` publication if not already (for new-posts pill).

### Behavior
- Section routing via URL hash `#feed`, `#match`, etc. (no React Router changes).
- Right/left rails hidden `< lg` (1024px); on mobile, rail items collapse into a `Sheet` toggled from Header.
- Presence heartbeat throttled to 60s, skipped when `document.hidden`.
- Trending tags: simple client aggregation from last 100 posts; cache 5 min in React Query.

## Out of scope (this pass)
- Algorithmic feed ranking (user chose chronological).
- Notification grouping rebuild (existing NotificationBell stays).
- Birthdays widget if `date_of_birth` column doesn't exist.
- Saved/Events as standalone pages — left-rail links scroll to or filter existing sections; full pages can be a follow-up.
