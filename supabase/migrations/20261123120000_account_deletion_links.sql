-- P8.4: deleting an account deletes the person's data.
--
-- An audit on 2026-11-15 (pg_constraint, production) found that `profiles.user_id`
-- and 43 other person columns had no foreign key at all, so removing a login left
-- the profile, trips, posts, messages, SOS requests, permit documents and more
-- behind. This adds the missing links. Deleting the auth user (the delete-account
-- edge function does that) now cascades through everything, in line with the
-- privacy page:
--   * personal data is deleted;
--   * contributions other riders rely on stay without the name (SET NULL):
--     road reports, enquiry records for hosts, moderation records, SOS responder;
--   * listings a host owns were already SET NULL, so they become claimable again.
--
-- NOT VALID: the links apply to every new row and to every delete from now on,
-- without first checking old rows (a few may point at long-deleted test users).
-- ON DELETE actions fire whether or not a constraint is validated.
-- Checked first: no existing foreign key in public is NO ACTION or RESTRICT, so
-- nothing blocks the cascade.

-- ─── The profile itself ──────────────────────────────────────────────────────
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_user_id_auth_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;

-- ─── Personal data: deleted with the person ─────────────────────────────────
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('community_posts', 'user_id'),
    ('conversations', 'participant_1'),
    ('conversations', 'participant_2'),
    ('direct_messages', 'sender_id'),
    ('friend_requests', 'sender_id'),
    ('friend_requests', 'receiver_id'),
    ('group_trip_participants', 'user_id'),
    ('group_trips', 'organizer_id'),
    ('notifications', 'user_id'),
    ('notifications', 'actor_id'),
    ('permit_documents', 'user_id'),
    ('permit_status', 'user_id'),
    ('post_bookmarks', 'user_id'),
    ('post_comments', 'user_id'),
    ('post_likes', 'user_id'),
    ('post_poll_votes', 'user_id'),
    ('post_reactions', 'user_id'),
    ('post_views', 'user_id'),
    ('push_subscriptions', 'user_id'),
    ('ride_participants', 'user_id'),
    ('ride_plans', 'creator_id'),
    ('road_report_votes', 'user_id'),
    ('sos_chat_messages', 'user_id'),
    ('sos_push_log', 'user_id'),
    ('sos_requests', 'user_id'),
    ('stories', 'user_id'),
    ('story_views', 'viewer_id'),
    ('trip_diary_entries', 'user_id'),
    ('trip_diary_photos', 'user_id'),
    ('trip_invite_messages', 'sender_id'),
    ('trip_join_requests', 'requester_id'),
    ('trip_reviews', 'user_id'),
    ('trips', 'user_id'),
    ('user_follows', 'follower_id'),
    ('user_follows', 'following_id'),
    ('vibe_ratings', 'rater_id'),
    ('vibe_ratings', 'rated_user_id')
  ) AS t(tbl, col)
  LOOP
    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID',
      r.tbl, r.tbl || '_' || r.col || '_auth_fkey', r.col);
  END LOOP;
END $$;

-- ─── Kept without the name ───────────────────────────────────────────────────
-- Road reports keep helping other riders after the reporter leaves.
ALTER TABLE public.road_reports ALTER COLUMN user_id DROP NOT NULL;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('road_reports', 'user_id'),
    ('enquiries', 'user_id'),            -- hosts keep their enquiry history
    ('content_reports', 'target_user_id'), -- moderation record
    ('content_reports', 'resolved_by'),
    ('sos_requests', 'responder_id')
  ) AS t(tbl, col)
  LOOP
    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE SET NULL NOT VALID',
      r.tbl, r.tbl || '_' || r.col || '_auth_fkey', r.col);
  END LOOP;
END $$;

-- ─── Post parts that weren't tied to their post ──────────────────────────────
-- Found in the same audit: deleting a post left its reactions and poll behind.
ALTER TABLE public.post_reactions
  ADD CONSTRAINT post_reactions_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.community_posts(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE public.post_polls
  ADD CONSTRAINT post_polls_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.community_posts(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE public.communities
  ADD CONSTRAINT communities_pinned_post_id_fkey FOREIGN KEY (pinned_post_id) REFERENCES public.community_posts(id) ON DELETE SET NULL NOT VALID;

-- ─── A record that an account was deleted (no personal data) ────────────────
CREATE TABLE IF NOT EXISTS public.account_deletions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  deleted_at timestamptz NOT NULL DEFAULT now(),
  files_removed integer NOT NULL DEFAULT 0,
  via text NOT NULL DEFAULT 'app' CHECK (via IN ('app', 'admin'))
);
ALTER TABLE public.account_deletions ENABLE ROW LEVEL SECURITY;
-- No policies: only the service role (the edge function) writes or reads it.
REVOKE ALL ON public.account_deletions FROM anon, authenticated;
