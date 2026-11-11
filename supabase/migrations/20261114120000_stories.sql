-- P6.6: Guides become Stories.
--
-- Stories stay in `guides` (the app calls them stories now).
-- * Authors write only their own words: title, excerpt, content, cover,
--   category, tags, state, difficulty, destination, published (column
--   grants). A trigger sets the author, the slug (once), the read time and
--   timestamps. Featured, views, likes, rating and badge can't be set by
--   authors any more (they could before). Site admins can feature or
--   unpublish any story.
-- * Views count through count_story_view() (the app called a function that
--   didn't exist, so views never moved).
-- * Stories by people you've blocked (either way) are hidden.
-- * Stories can be reported (content_reports target 'story'); removing one
--   from the moderation queue deletes it.
--
-- Trip diaries become private again. Publishing a diary entry made the
-- whole trip row (budget, places, full plan) and its diary photos readable by
-- anyone, with nowhere to show them. Now a diary is turned into a story the
-- author edits and publishes; the trip itself is never exposed.
--
-- Data: the "ILP & Permit Guide" lost its cover (it showed the Taj Mahal).

/* ─── stories: who writes what ─── */

REVOKE ALL ON public.guides FROM anon;
GRANT SELECT ON public.guides TO anon;
REVOKE INSERT, UPDATE ON public.guides FROM authenticated;
GRANT SELECT, DELETE ON public.guides TO authenticated;
GRANT INSERT (title, excerpt, content, cover_image, category, tags, state, difficulty, destination_preload, is_published, source_diary_id)
  ON public.guides TO authenticated;
GRANT UPDATE (title, excerpt, content, cover_image, category, tags, state, difficulty, destination_preload, is_published, is_featured)
  ON public.guides TO authenticated;

ALTER TABLE public.guides
  ADD CONSTRAINT guides_title_len CHECK (char_length(title) BETWEEN 5 AND 140) NOT VALID,
  ADD CONSTRAINT guides_excerpt_len CHECK (excerpt IS NULL OR char_length(excerpt) <= 300) NOT VALID,
  ADD CONSTRAINT guides_content_len CHECK (char_length(content) BETWEEN 100 AND 60000) NOT VALID,
  ADD CONSTRAINT guides_cover_https CHECK (cover_image IS NULL OR cover_image ~ '^https://') NOT VALID,
  ADD CONSTRAINT guides_tags_max CHECK (tags IS NULL OR cardinality(tags) <= 8) NOT VALID;

CREATE UNIQUE INDEX IF NOT EXISTS guides_slug_key ON public.guides (slug);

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
  ELSE
    -- Column grants already keep authors off the author, slug and counters.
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
DROP TRIGGER IF EXISTS trg_guard_story ON public.guides;
CREATE TRIGGER trg_guard_story BEFORE INSERT OR UPDATE ON public.guides
  FOR EACH ROW EXECUTE FUNCTION public.guard_story();

-- Policies: anyone reads published stories (minus blocked authors); authors
-- see, edit and delete their own; admins edit and delete any.
DROP POLICY IF EXISTS "Anyone can view published guides" ON public.guides;
DROP POLICY IF EXISTS "Authors can manage own guides" ON public.guides;

CREATE POLICY "Published stories are public unless blocked" ON public.guides
  FOR SELECT TO anon, authenticated
  USING (is_published AND NOT public.is_blocked_between(auth.uid(), author_id));
CREATE POLICY "Authors see their own stories" ON public.guides
  FOR SELECT TO authenticated USING (auth.uid() = author_id);
CREATE POLICY "Admins see all stories" ON public.guides
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Signed-in people write stories" ON public.guides
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Authors or admins edit stories" ON public.guides
  FOR UPDATE TO authenticated
  USING (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authors or admins delete stories" ON public.guides
  FOR DELETE TO authenticated
  USING (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::app_role));

-- Likes: only on stories you can see.
DROP POLICY IF EXISTS "Auth users can like" ON public.guide_likes;
CREATE POLICY "People like stories they can see" ON public.guide_likes
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.guides g WHERE g.id = guide_likes.guide_id AND g.is_published));
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.guide_likes FROM anon;

-- One view per call; the count is all anyone sees.
CREATE OR REPLACE FUNCTION public.count_story_view(p_story uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE guides SET views_count = COALESCE(views_count, 0) + 1 WHERE id = p_story AND is_published
$$;
REVOKE ALL ON FUNCTION public.count_story_view(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.count_story_view(uuid) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_story() FROM PUBLIC, anon, authenticated;

/* ─── diaries are private again ─── */

DROP POLICY IF EXISTS "Trips with published diary entries are viewable" ON public.trips;
DROP POLICY IF EXISTS "Published diary entries are viewable by everyone" ON public.trip_diary_entries;
DROP POLICY IF EXISTS "Published diary photos are viewable" ON public.trip_diary_photos;
DROP POLICY IF EXISTS "Owner or published diary images are viewable" ON storage.objects;
CREATE POLICY "Owners view their diary images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'trip-diary' AND (storage.foldername(name))[1] = (auth.uid())::text);
UPDATE public.trip_diary_entries SET is_published = false WHERE is_published;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.trip_diary_entries, public.trip_diary_photos FROM anon;

/* ─── reporting stories ─── */

ALTER TABLE public.content_reports DROP CONSTRAINT content_reports_target_type_check;
ALTER TABLE public.content_reports ADD CONSTRAINT content_reports_target_type_check
  CHECK (target_type IN ('post', 'comment', 'user', 'club', 'event', 'review', 'place', 'message', 'story'));

CREATE OR REPLACE FUNCTION public.prepare_content_report()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_excerpt text;
  v_link text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to report.' USING ERRCODE = '42501';
  END IF;

  NEW.reporter_id := v_uid;
  NEW.status := 'open';
  NEW.action := NULL;
  NEW.resolution_note := NULL;
  NEW.resolved_by := NULL;
  NEW.resolved_at := NULL;
  NEW.created_at := now();
  NEW.details := NULLIF(btrim(NEW.details), '');

  IF (SELECT count(*) FROM content_reports
      WHERE reporter_id = v_uid AND created_at > now() - interval '1 day') >= 20 THEN
    RAISE EXCEPTION 'You''ve sent a lot of reports today. Try again tomorrow.' USING ERRCODE = 'P0001';
  END IF;

  CASE NEW.target_type
    WHEN 'post' THEN
      SELECT p.user_id, p.content, '/community/post/' || p.id
        INTO v_owner, v_excerpt, v_link FROM community_posts p WHERE p.id = NEW.target_id;
    WHEN 'comment' THEN
      SELECT c.user_id, c.content, '/community/post/' || c.post_id
        INTO v_owner, v_excerpt, v_link FROM post_comments c WHERE c.id = NEW.target_id;
    WHEN 'user' THEN
      SELECT p.user_id, concat_ws(' · ', p.full_name, p.bio), '/user/' || p.user_id
        INTO v_owner, v_excerpt, v_link FROM profiles p WHERE p.user_id = NEW.target_id;
    WHEN 'club' THEN
      SELECT c.creator_id, concat_ws(' · ', c.name, c.description), '/community/' || c.id
        INTO v_owner, v_excerpt, v_link FROM communities c WHERE c.id = NEW.target_id;
    WHEN 'event' THEN
      SELECT e.creator_id, concat_ws(' · ', e.title, e.description), '/community/' || e.community_id || '?tab=events'
        INTO v_owner, v_excerpt, v_link FROM community_events e WHERE e.id = NEW.target_id;
    WHEN 'review' THEN
      SELECT r.user_id, r.body, '/stays/' || r.listing_id
        INTO v_owner, v_excerpt, v_link FROM listing_reviews r WHERE r.id = NEW.target_id;
    WHEN 'place' THEN
      SELECT d.added_by, concat_ws(' · ', d.name, d.description), '/explore/' || COALESCE(d.slug, d.id::text)
        INTO v_owner, v_excerpt, v_link FROM destinations d WHERE d.id = NEW.target_id;
    WHEN 'message' THEN
      SELECT m.sender_id, m.content, NULL
        INTO v_owner, v_excerpt, v_link FROM direct_messages m WHERE m.id = NEW.target_id;
    WHEN 'story' THEN
      SELECT g.author_id, concat_ws(' · ', g.title, COALESCE(g.excerpt, left(g.content, 300))), '/stories/' || g.slug
        INTO v_owner, v_excerpt, v_link FROM guides g WHERE g.id = NEW.target_id AND g.is_published;
  END CASE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'We couldn''t find that. It may already be gone.' USING ERRCODE = 'P0002';
  END IF;
  IF v_owner = v_uid THEN
    RAISE EXCEPTION 'You can''t report your own.' USING ERRCODE = 'P0001';
  END IF;

  NEW.target_user_id := v_owner;
  NEW.excerpt := left(v_excerpt, 500);
  NEW.target_link := v_link;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_report(p_report uuid, p_action text, p_note text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r content_reports%ROWTYPE;
  v_closed integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can do this.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM content_reports WHERE id = p_report;
  IF NOT FOUND THEN RAISE EXCEPTION 'Report not found.' USING ERRCODE = 'P0002'; END IF;
  IF r.status <> 'open' THEN RAISE EXCEPTION 'This report was already handled.' USING ERRCODE = 'P0001'; END IF;

  IF p_action = 'remove' THEN
    CASE r.target_type
      WHEN 'post' THEN DELETE FROM community_posts WHERE id = r.target_id;
      WHEN 'comment' THEN DELETE FROM post_comments WHERE id = r.target_id;
      WHEN 'club' THEN DELETE FROM communities WHERE id = r.target_id;
      WHEN 'event' THEN DELETE FROM community_events WHERE id = r.target_id;
      WHEN 'review' THEN DELETE FROM listing_reviews WHERE id = r.target_id;
      WHEN 'place' THEN DELETE FROM destinations WHERE id = r.target_id;
      WHEN 'message' THEN DELETE FROM direct_messages WHERE id = r.target_id;
      WHEN 'story' THEN DELETE FROM guides WHERE id = r.target_id;
      WHEN 'user' THEN RAISE EXCEPTION 'A person can''t be removed. Suspend the account instead.' USING ERRCODE = 'P0001';
    END CASE;
  ELSIF p_action <> 'dismiss' THEN
    RAISE EXCEPTION 'Unknown action.' USING ERRCODE = '22023';
  END IF;

  WITH closed AS (
    UPDATE content_reports SET
      status = CASE WHEN p_action = 'remove' THEN 'actioned' ELSE 'dismissed' END,
      action = CASE WHEN p_action = 'remove' THEN 'removed' ELSE 'dismissed' END,
      resolution_note = left(NULLIF(btrim(p_note), ''), 500),
      resolved_by = auth.uid(),
      resolved_at = now()
    WHERE target_type = r.target_type AND target_id = r.target_id AND status = 'open'
    RETURNING reporter_id
  ), told AS (
    INSERT INTO notifications (user_id, type, title, body)
    SELECT reporter_id, 'report-actioned', 'We took down something you reported',
      'Thanks for helping keep TripWeave safe.'
    FROM closed WHERE p_action = 'remove'
    RETURNING 1
  )
  SELECT count(*) INTO v_closed FROM closed;
  RETURN v_closed;
END;
$$;

/* ─── data ─── */

UPDATE public.guides SET cover_image = NULL
WHERE slug = 'ilp-permit-guide-northeast' AND cover_image LIKE '%photo-1524492412937-b28074a5d7da%';
