-- P1.3: drop tables no code reads or writes (streaks, challenges, comment
-- reactions, bookmark collections), plus the objects that depend on them.
-- Checked on production 2026-11-07: user_streaks 1 row, challenges 4 seed
-- rows, the rest empty; post_bookmarks.collection_id has no values set.

DROP FUNCTION IF EXISTS public.checkin_streak();

ALTER TABLE public.post_bookmarks DROP COLUMN IF EXISTS collection_id;

-- Dropping a table also removes it from the supabase_realtime publication.
DROP TABLE IF EXISTS public.challenge_participants;
DROP TABLE IF EXISTS public.challenges;
DROP TABLE IF EXISTS public.comment_reactions;
DROP TABLE IF EXISTS public.bookmark_collections;
DROP TABLE IF EXISTS public.user_streaks;
