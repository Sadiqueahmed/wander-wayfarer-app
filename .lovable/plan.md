

# Community Page Full Overhaul

## Overview
Transform the community page from a static mockup into a fully functional social platform with real data, image uploads, user interactions, and improved visual design.

## Phase 1: Database Schema

Create new tables to support community features:

- **community_posts** - User-created posts with content, location, tags
- **post_images** - References to uploaded images (stored in Supabase Storage)
- **post_likes** - Track likes per user/post (unique constraint)
- **post_comments** - Threaded comments on posts
- **post_bookmarks** - Saved/bookmarked posts per user
- **user_follows** - Follow relationships between users
- **group_trips** - Community-organized group trips (separate from personal trips)
- **group_trip_participants** - Join table for trip participants

All tables will have RLS policies ensuring users can only modify their own data while allowing public reads for community content.

Create a **community-images** storage bucket (public) for post image uploads.

## Phase 2: Component Architecture

Break the monolithic 755-line `CommunityEnhanced.tsx` into focused components:

```text
src/components/community/
  CommunityHero.tsx        - Hero section with live stats from DB
  CommunityFeed.tsx        - Main feed with real posts
  PostCard.tsx             - Individual post with like/comment/share
  PostComposer.tsx         - Create post with image upload
  CommentSection.tsx       - Comments thread per post
  GroupTripCard.tsx         - Group trip listing card
  GroupTripsList.tsx        - Grid of group trips
  ChallengesPanel.tsx      - Sidebar challenges widget
  LeaderboardTab.tsx       - Top contributors from real data
  PhotoGallery.tsx         - Community photo grid from storage
  TrendingSidebar.tsx      - Trending destinations + stats
```

## Phase 3: Hooks for Data Fetching

Create custom hooks using TanStack Query:

- **useCommunityPosts** - Fetch, create, paginate posts
- **usePostInteractions** - Like, bookmark, comment actions
- **useGroupTrips** - Fetch and join group trips
- **useUserFollows** - Follow/unfollow users
- **useCommunityStats** - Aggregate stats for hero section

## Phase 4: Key Features

1. **Post Creation with Image Upload** - Upload images to Supabase Storage, attach to posts with location tagging
2. **Real-time Like/Comment/Bookmark** - Optimistic updates with TanStack Query mutations
3. **User Following** - Follow button on post cards and leaderboard
4. **Photo Gallery** - Real community photos from storage bucket with masonry-style layout
5. **Group Trips** - Create and join community trips with participant tracking
6. **Leaderboard** - Calculated from real post counts, likes received, and follower counts
7. **Infinite Scroll** - Paginated feed loading for performance
8. **Community Stats** - Live counts from database aggregates

## Phase 5: Visual Improvements

- Add a Footer component (currently missing)
- Smoother card animations and hover states
- Better mobile responsiveness on the tab bar (horizontal scroll on small screens)
- Skeleton loading states while data fetches
- Empty states with illustrations for each tab
- Image lightbox for photo viewing

## Technical Details

### Migration SQL (summary)
- 6 new tables with appropriate foreign keys to `profiles.user_id`
- RLS policies: public SELECT on posts/comments/likes, authenticated INSERT/UPDATE/DELETE on own data
- Storage bucket creation with upload policies for authenticated users
- Indexes on frequently queried columns (post `created_at`, `user_id`)

### Authentication Requirement
Since all write operations (posting, liking, commenting, following) require authentication, the UI will show login prompts for unauthenticated users attempting these actions, while still allowing browsing.

### Sequencing
1. Run database migration (tables + storage + RLS)
2. Create hooks for data access
3. Build individual components
4. Assemble in updated `CommunityEnhanced.tsx`
5. Test end-to-end

