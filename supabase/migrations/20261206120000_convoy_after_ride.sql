-- Ride to the festival, step 4: after the ride.
--
-- * Ride posts: a community post can belong to a convoy (`community_posts.event_id`).
--   The convoy page shows them as "From the ride", and the feed card links back.
--   Only the convoy's riders (its managers and going riders) can post one, from
--   when the ride opens (6 hours before departure) until 30 days after it ends.
--   A ride post on a private club's convoy is posted inside that club, so it
--   is only seen where the convoy is. A post can't be moved to another convoy.
-- * Ride stories: a story can come from a convoy (`guides.event_id`). Only the
--   convoy's riders can tie a story to it, once the ride has opened. Festival
--   pages list published stories from convoys that rode there (the client
--   joins through community_events, so a private club's convoy stays hidden).
-- * Both links are cleared (not deleted) when the convoy is deleted.
--
-- Depends on 20261204120000_convoy_live.sql (is_convoy_rider).
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

/* ─── ride posts ─── */

ALTER TABLE public.community_posts
  ADD COLUMN event_id uuid REFERENCES public.community_events(id) ON DELETE SET NULL;

CREATE INDEX community_posts_event_idx ON public.community_posts (event_id, created_at DESC)
  WHERE event_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.community_posts_ride_link()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  e community_events%ROWTYPE;
  v_private boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Clearing is fine (the convoy was deleted); moving to another convoy isn't.
    IF NEW.event_id IS NOT NULL AND NEW.event_id IS DISTINCT FROM OLD.event_id THEN
      NEW.event_id := OLD.event_id;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.event_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO e FROM community_events WHERE id = NEW.event_id;
  IF NOT FOUND OR e.event_type <> 'convoy' THEN
    RAISE EXCEPTION 'ride_post_not_allowed' USING ERRCODE = 'P0001',
      HINT = 'That isn''t a convoy, or it''s gone.';
  END IF;
  IF NOT public.is_convoy_rider(e.id) THEN
    RAISE EXCEPTION 'ride_post_not_allowed' USING ERRCODE = '42501',
      HINT = 'Only riders going on this convoy can share from the ride.';
  END IF;
  IF now() < e.event_date - interval '6 hours'
     OR now() > coalesce(e.end_date, e.event_date) + interval '30 days' THEN
    RAISE EXCEPTION 'ride_post_not_allowed' USING ERRCODE = 'P0001',
      HINT = 'You can share from the ride once it starts, and up to 30 days after.';
  END IF;

  -- A private club's convoy: the post lives in the club, so outsiders never see it.
  IF e.community_id IS NOT NULL THEN
    SELECT c.is_private INTO v_private FROM communities c WHERE c.id = e.community_id;
    IF v_private THEN
      NEW.community_id := e.community_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.community_posts_ride_link() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_community_posts_ride_link ON public.community_posts;
CREATE TRIGGER trg_community_posts_ride_link BEFORE INSERT OR UPDATE OF event_id ON public.community_posts
  FOR EACH ROW EXECUTE FUNCTION public.community_posts_ride_link();

/* ─── ride stories ─── */

ALTER TABLE public.guides
  ADD COLUMN event_id uuid REFERENCES public.community_events(id) ON DELETE SET NULL;

CREATE INDEX guides_event_idx ON public.guides (event_id) WHERE event_id IS NOT NULL;

GRANT INSERT (event_id) ON public.guides TO authenticated;

-- guard_story from 20261114120000_stories.sql, plus the convoy check on insert.
CREATE OR REPLACE FUNCTION public.guard_story()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_admin boolean := public.has_role(auth.uid(), 'admin'::app_role);
  v_words integer;
  v_base text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL THEN
      RAISE EXCEPTION 'Sign in to write a story.' USING ERRCODE = '42501';
    END IF;
    NEW.author_id := auth.uid();
    NEW.is_featured := false;
    NEW.views_count := 0;
    NEW.likes_count := 0;
    NEW.rating := 0;
    NEW.author_badge := NULL;
    NEW.route_data := NULL;
    NEW.created_at := now();
    IF (SELECT count(*) FROM guides WHERE author_id = NEW.author_id AND created_at > now() - interval '1 day') >= 5 THEN
      RAISE EXCEPTION 'You''ve started a lot of stories today. Try again tomorrow.' USING ERRCODE = 'P0001';
    END IF;
    -- Slug from the title, made unique with a short suffix.
    v_base := left(trim(both '-' from regexp_replace(lower(NEW.title), '[^a-z0-9]+', '-', 'g')), 70);
    IF v_base = '' THEN v_base := 'story'; END IF;
    NEW.slug := v_base || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
    -- The diary must be the author's own.
    IF NEW.source_diary_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM trip_diary_entries d WHERE d.id = NEW.source_diary_id AND d.user_id = NEW.author_id
    ) THEN
      NEW.source_diary_id := NULL;
    END IF;
    -- A story from a convoy: the author rode it, and the ride has opened.
    IF NEW.event_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM community_events e
      WHERE e.id = NEW.event_id AND e.event_type = 'convoy'
        AND now() >= e.event_date - interval '6 hours'
        AND public.is_convoy_rider(e.id)
    ) THEN
      RAISE EXCEPTION 'Only riders on this convoy can write its story, once the ride has started.' USING ERRCODE = '42501';
    END IF;
  ELSE
    -- Column grants already keep authors off the author, slug, convoy and counters.
    -- Only admins feature. Counter-only updates (views, likes) pass untouched.
    IF NOT v_admin THEN
      NEW.is_featured := OLD.is_featured;
    END IF;
    IF ROW(NEW.title, NEW.excerpt, NEW.content, NEW.cover_image, NEW.category, NEW.tags, NEW.state,
           NEW.difficulty, NEW.destination_preload, NEW.is_published, NEW.is_featured)
       IS NOT DISTINCT FROM
       ROW(OLD.title, OLD.excerpt, OLD.content, OLD.cover_image, OLD.category, OLD.tags, OLD.state,
           OLD.difficulty, OLD.destination_preload, OLD.is_published, OLD.is_featured) THEN
      RETURN NEW;
    END IF;
  END IF;

  NEW.title := btrim(NEW.title);
  NEW.excerpt := NULLIF(btrim(NEW.excerpt), '');
  NEW.cover_image := NULLIF(btrim(NEW.cover_image), '');
  NEW.tags := ARRAY(SELECT DISTINCT lower(btrim(t)) FROM unnest(COALESCE(NEW.tags, '{}'::text[])) t WHERE btrim(t) <> '' LIMIT 8);
  v_words := cardinality(regexp_split_to_array(btrim(NEW.content), '\s+'));
  NEW.read_time_min := GREATEST(1, ceil(v_words / 200.0))::integer;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_story() FROM PUBLIC, anon, authenticated;

COMMIT;
