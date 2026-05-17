## Goal

Every signed-in/signed-up user gets a profile picture by default and can change it from their profile. Their current name + avatar appears on every community surface, and posts stay publicly viewable.

## Current state (already good — no changes needed)

- `profiles` RLS: viewable by everyone — name/avatar visible to all visitors.
- `community_posts` RLS: viewable by everyone (including logged-out visitors). ✓
- `handle_new_user` trigger auto-creates a profile row on signup (with OAuth avatar if provided).
- `ProfileSettings` and `ProfileHeader` already upload avatars and invalidate `community-posts` / `post-comments` query caches on save.

## What's missing

1. Email signups have no avatar → `profiles.avatar_url` is null → community shows generic `/placeholder.svg`.
2. `PostCard`, `CommentSection`, `GroupTripsList`, `PhotoGallery`, `ReachLeaderboard`, `MatchTab`, `BikerhoodTab` fall back to `/placeholder.svg` or initials instead of a nice Gravatar / UI-Avatars default.
3. No single shared helper for the default-avatar URL — duplicated in `ProfileHeader` and `ProfileSettings`.

## Changes

### 1. New shared helper: `src/utils/defaultAvatar.ts`
Export `getDefaultAvatar(opts: { email?: string; name?: string; userId?: string; size?: number })` that returns:
- Gravatar URL when email is known (with UI-Avatars fallback `d=` based on name).
- UI-Avatars URL when only name is known.
- Generic UI-Avatars with the user's first initial otherwise.

Replace the local helpers in `ProfileHeader.tsx` and `ProfileSettings.tsx` with this util.

### 2. Community surfaces use the helper
Update these components so `<AvatarImage src=…>` uses `profile.avatar_url ?? getDefaultAvatar({ name: profile.full_name, userId })` instead of `/placeholder.svg`:
- `src/components/community/PostCard.tsx`
- `src/components/community/CommentSection.tsx`
- `src/components/community/GroupTripsList.tsx`
- `src/components/community/PhotoGallery.tsx`
- `src/components/community/ReachLeaderboard.tsx`
- `src/components/community/MatchTab.tsx`
- `src/components/community/bikerhood/RideCard.tsx`
- `src/components/community/TrendingSidebar.tsx` (if it shows avatars)
- `src/components/community/DiaryFeed.tsx`
- `src/pages/UserProfile.tsx` (public profile page)
- `src/components/profile/FriendRequests.tsx`

Initials remain as the `<AvatarFallback>` for the brief moment before the image loads or if the network blocks it.

### 3. Signup hardening
In `AuthPage.handleSignup`, also pass the trimmed name into `options.data.full_name` (already done) and add `avatar_url: null` so the trigger record is consistent. No DB migration needed — the existing `handle_new_user` trigger already inserts a profile row, and the new frontend default-avatar helper covers display until the user uploads one.

### 4. Verify post visibility for guests
No code change needed — `community_posts`, `post_images`, `post_likes`, `post_comments`, and `profiles` already have public `SELECT` policies. Confirm `CommunityFeed` does not gate rendering on `user` being present (quick read-through).

## Out of scope

- No database migration. RLS and the signup trigger are already correct.
- No changes to OAuth/Google config (separate "disabled_client" issue already explained).
- No new storage bucket — `profile-images` already exists and is public.

## Files touched

- new: `src/utils/defaultAvatar.ts`
- edit: `src/components/profile/ProfileHeader.tsx`, `src/components/profile/ProfileSettings.tsx`
- edit: community + profile components listed in §2
- edit: `src/pages/AuthPage.tsx` (minor)
