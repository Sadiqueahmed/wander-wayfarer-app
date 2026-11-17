-- Community redesign slice (c): Road update posts, and "Still true / Changed".
--
-- A road update is a community post (post_type 'road_update') about one stretch
-- of road: the place, whether it's open, and what riders should know (black ice,
-- carry chains...). Other riders keep it honest: "Still true" or "Changed".
-- The card shows how fresh it is from the newest of the post and its "Still
-- true" votes, and warns when a newer vote says it changed.
--
-- * community_posts gains road_place, road_status and road_flags. A check keeps
--   them on road updates only, from a fixed list of statuses and flags.
-- * road_update_votes: one vote per rider per road update, which they can change
--   or take back. Not on your own update. Votes are readable wherever the post
--   is (the post's own read rules apply inside the check), and the time is
--   always the server's, so nobody can backdate a confirmation.
-- * A vote is deleted with the post or with the voter's account.

BEGIN;

ALTER TABLE public.community_posts
  ADD COLUMN IF NOT EXISTS road_place text,
  ADD COLUMN IF NOT EXISTS road_status text,
  ADD COLUMN IF NOT EXISTS road_flags text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.community_posts
  ADD CONSTRAINT community_posts_road_update_check CHECK (
    CASE
      WHEN post_type = 'road_update' THEN
        road_place IS NOT NULL
        AND char_length(btrim(road_place)) BETWEEN 2 AND 80
        AND road_status IN ('open', 'caution', 'closed')
        AND cardinality(road_flags) <= 6
        AND road_flags <@ ARRAY[
          'black_ice', 'snow', 'landslide', 'carry_chains', 'slow_traffic',
          'roadwork', 'river_crossing', 'fuel_ok', 'no_fuel', 'no_signal'
        ]::text[]
      ELSE road_place IS NULL AND road_status IS NULL AND cardinality(road_flags) = 0
    END
  );

CREATE TABLE public.road_update_votes (
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  vote text NOT NULL CHECK (vote IN ('still_true', 'changed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX road_update_votes_user_idx ON public.road_update_votes (user_id);

-- The server's clock, on every insert and every change of mind.
CREATE OR REPLACE FUNCTION public.road_vote_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER road_update_votes_stamp
  BEFORE INSERT OR UPDATE ON public.road_update_votes
  FOR EACH ROW EXECUTE FUNCTION public.road_vote_stamp();

ALTER TABLE public.road_update_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Votes show wherever the road update does" ON public.road_update_votes
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.community_posts p WHERE p.id = post_id));

CREATE POLICY "Riders vote on others' road updates" ON public.road_update_votes
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.community_posts p
      WHERE p.id = post_id AND p.post_type = 'road_update' AND p.user_id <> auth.uid()
    )
  );

CREATE POLICY "Riders change their vote" ON public.road_update_votes
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Riders take back their vote" ON public.road_update_votes
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

REVOKE ALL ON public.road_update_votes FROM anon, authenticated;
GRANT SELECT ON public.road_update_votes TO anon, authenticated;
GRANT INSERT (post_id, vote) ON public.road_update_votes TO authenticated;
GRANT UPDATE (vote) ON public.road_update_votes TO authenticated;
GRANT DELETE ON public.road_update_votes TO authenticated;

COMMIT;
