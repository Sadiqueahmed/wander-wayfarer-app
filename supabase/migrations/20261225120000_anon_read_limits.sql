-- R1.26 b3 fix 2: what signed-out visitors can read (docs/DB-AUDIT.md #2–#4).
-- Apply only AFTER the matching app change is live: the old app asks for
-- profiles.* on /user/:id, which anon can no longer read in full.

BEGIN;

-- #2 profiles: anon loses last_seen_at (when a rider was last online),
-- preferences (the garage) and hide_from_search. Signed-in riders keep
-- every column, so the presence dot still works for them.
REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT (id, user_id, full_name, avatar_url, banner_url, bio, location,
              interest_tags, is_verified, completed_trips_count, eco_points,
              hidden_gems_visited, created_at, updated_at)
  ON public.profiles TO anon;

-- #3 the social graph and who joins which ride: signed-in only.
-- Public profiles still show follower counts, through follow_counts().
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.user_follows;
CREATE POLICY "Signed-in riders see follows" ON public.user_follows
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Ride participants are viewable by everyone" ON public.ride_participants;
CREATE POLICY "Signed-in riders see ride participants" ON public.ride_participants
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Participants are viewable by everyone" ON public.group_trip_participants;
CREATE POLICY "Signed-in riders see trip participants" ON public.group_trip_participants
  FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.follow_counts(p_user uuid)
RETURNS TABLE (followers integer, following integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (SELECT count(*)::int FROM user_follows WHERE following_id = p_user),
    (SELECT count(*)::int FROM user_follows WHERE follower_id = p_user);
$$;
REVOKE ALL ON FUNCTION public.follow_counts(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.follow_counts(uuid) TO anon, authenticated;

-- #4 vibe ratings: you see the ratings you gave (to edit them, and in your
-- data export). Who rated you, and how, stays private; the profile shows
-- only the aggregate from get_user_vibe_score() (SECURITY DEFINER).
DROP POLICY IF EXISTS "Vibe ratings are viewable by everyone" ON public.vibe_ratings;
CREATE POLICY "Raters see their own ratings" ON public.vibe_ratings
  FOR SELECT TO authenticated USING (auth.uid() = rater_id);

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261225120000', 'anon_read_limits')
ON CONFLICT (version) DO NOTHING;

COMMIT;
