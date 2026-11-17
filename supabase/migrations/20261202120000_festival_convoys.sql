-- Ride to the festival, step 1: convoys tied to festivals, and open convoys.
--
-- * An event can be a "convoy": a ride to a festival. A convoy always links to
--   one festival edition (`festival_id` → northeast_events), and only convoys
--   link to festivals.
-- * Open convoys: any signed-in rider can start a convoy without a club
--   (`community_id` NULL). Only convoys may be club-less. Open convoys are
--   public; a club's convoy follows the club's privacy as before.
-- * The creator edits or deletes an open convoy; site admins can too (there is
--   no club admin). At most 3 open convoys per person per day.
-- * A convoy can only be tied to a festival that is published and not over.
-- * Reports on an open convoy link to the festival page; new open convoys
--   notify nobody (there are no club members to tell).
--
-- Depends on 20261201120000_moderation_gaps.sql (prepare_content_report below
-- is copied from it with only the event case changed).
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

/* ─── columns and what a row may hold ─── */

ALTER TABLE public.community_events
  ADD COLUMN festival_id uuid REFERENCES public.northeast_events(id),
  ALTER COLUMN community_id DROP NOT NULL;

ALTER TABLE public.community_events DROP CONSTRAINT community_events_type_check;
ALTER TABLE public.community_events
  ADD CONSTRAINT community_events_type_check CHECK (event_type IN ('ride','meetup','trek','cleanup','other','convoy')),
  -- A convoy rides to a festival; nothing else links to one.
  ADD CONSTRAINT community_events_convoy_festival_check CHECK ((event_type = 'convoy') = (festival_id IS NOT NULL)),
  -- Only a convoy can be open (no club).
  ADD CONSTRAINT community_events_open_convoy_check CHECK (community_id IS NOT NULL OR event_type = 'convoy');

CREATE INDEX IF NOT EXISTS community_events_festival_date_idx
  ON public.community_events (festival_id, event_date) WHERE festival_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS community_events_open_creator_idx
  ON public.community_events (creator_id, created_at DESC) WHERE community_id IS NULL;

GRANT INSERT (festival_id) ON public.community_events TO authenticated;
GRANT UPDATE (festival_id) ON public.community_events TO authenticated;

/* ─── who sees and answers an event ─── */

CREATE OR REPLACE FUNCTION public.can_see_event(_event_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM community_events e
    WHERE e.id = _event_id
      AND (e.community_id IS NULL OR public.can_see_club(e.community_id))
  )
$$;

CREATE OR REPLACE FUNCTION public.can_rsvp_event(_event_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM community_events e
    WHERE e.id = _event_id
      AND coalesce(e.end_date, e.event_date) > now()
      AND (e.community_id IS NULL OR public.can_see_club(e.community_id))
  )
$$;

DROP POLICY "Events are visible where the club is" ON public.community_events;
DROP POLICY "Members create future events" ON public.community_events;
DROP POLICY "Creators or club admins edit events" ON public.community_events;
DROP POLICY "Creators or club admins delete events" ON public.community_events;

CREATE POLICY "Open convoys are public; club events follow the club" ON public.community_events
  FOR SELECT TO anon, authenticated
  USING (community_id IS NULL OR public.can_see_club(community_id));
CREATE POLICY "Members create club events; anyone starts an open convoy" ON public.community_events
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = creator_id
    AND event_date > now()
    AND (community_id IS NULL OR public.is_club_member(auth.uid(), community_id))
  );
CREATE POLICY "Creators, club admins or site admins edit events" ON public.community_events
  FOR UPDATE TO authenticated
  USING (
    auth.uid() = creator_id
    OR (community_id IS NOT NULL AND public.is_club_admin(auth.uid(), community_id))
    OR (community_id IS NULL AND public.has_role(auth.uid(), 'admin'::app_role))
  )
  WITH CHECK (
    auth.uid() = creator_id
    OR (community_id IS NOT NULL AND public.is_club_admin(auth.uid(), community_id))
    OR (community_id IS NULL AND public.has_role(auth.uid(), 'admin'::app_role))
  );
CREATE POLICY "Creators, club admins or site admins delete events" ON public.community_events
  FOR DELETE TO authenticated
  USING (
    auth.uid() = creator_id
    OR (community_id IS NOT NULL AND public.is_club_admin(auth.uid(), community_id))
    OR (community_id IS NULL AND public.has_role(auth.uid(), 'admin'::app_role))
  );

/* ─── checks on write ─── */

CREATE OR REPLACE FUNCTION public.community_events_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.community_id IS NULL THEN
    IF (SELECT count(*) FROM community_events
        WHERE creator_id = NEW.creator_id AND community_id IS NULL
          AND created_at > now() - interval '1 day') >= 3 THEN
      RAISE EXCEPTION 'convoy_limit' USING ERRCODE = 'P0001',
        HINT = 'You can start up to 3 open convoys a day.';
    END IF;
  END IF;

  IF NEW.festival_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.festival_id IS DISTINCT FROM OLD.festival_id) THEN
    IF NOT EXISTS (
      SELECT 1 FROM northeast_events f
      WHERE f.id = NEW.festival_id AND f.is_published
        AND f.end_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date
    ) THEN
      RAISE EXCEPTION 'festival_over' USING ERRCODE = 'P0001',
        HINT = 'Pick a festival that is still coming up.';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER community_events_before_write BEFORE INSERT OR UPDATE OF festival_id ON public.community_events
  FOR EACH ROW EXECUTE FUNCTION public.community_events_before_write();

/* ─── notifications: an open convoy has no club to tell ─── */

CREATE OR REPLACE FUNCTION public.notify_club_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_club text;
  v_kind text;
BEGIN
  IF NEW.community_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT name INTO v_club FROM communities WHERE id = NEW.community_id;
  v_kind := CASE NEW.event_type
    WHEN 'ride' THEN 'ride' WHEN 'meetup' THEN 'meetup' WHEN 'trek' THEN 'trek'
    WHEN 'cleanup' THEN 'clean-up' WHEN 'convoy' THEN 'convoy' ELSE 'event' END;
  INSERT INTO notifications (user_id, type, title, body, actor_id, link)
  SELECT m.user_id, 'club-event',
    'New ' || v_kind || ' in ' || coalesce(v_club, 'your club') || ': ' || left(NEW.title, 80),
    to_char(NEW.event_date AT TIME ZONE 'Asia/Kolkata', 'FMDy FMDD Mon, FMHH12:MI AM')
      || coalesce(' · ' || nullif(btrim(NEW.location), ''), ''),
    NEW.creator_id,
    '/community/' || NEW.community_id || '?tab=events'
  FROM community_members m
  WHERE m.community_id = NEW.community_id AND m.status = 'approved' AND m.user_id <> NEW.creator_id;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.community_events_before_write(), public.notify_club_event()
  FROM PUBLIC, anon, authenticated;

/* ─── reports on an open convoy link to its festival ─── */

CREATE OR REPLACE FUNCTION public.prepare_content_report()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_excerpt text;
  v_link text;
  v_media text;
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
      SELECT e.creator_id, concat_ws(' · ', e.title, e.description),
             COALESCE('/community/' || e.community_id || '?tab=events', '/festivals/' || f.slug || '#convoys')
        INTO v_owner, v_excerpt, v_link
        FROM community_events e LEFT JOIN northeast_events f ON f.id = e.festival_id
        WHERE e.id = NEW.target_id;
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
    WHEN 'trip_message' THEN
      -- Runs as the reporter: only chat participants can see the message.
      SELECT m.sender_id, m.content, '/community/post/' || ti.post_id
        INTO v_owner, v_excerpt, v_link
        FROM trip_invite_messages m JOIN trip_invites ti ON ti.id = m.trip_invite_id
        WHERE m.id = NEW.target_id;
    WHEN 'sos_message' THEN
      SELECT m.user_id, m.content, NULL
        INTO v_owner, v_excerpt, v_link FROM sos_chat_messages m WHERE m.id = NEW.target_id;
    WHEN 'moment' THEN
      SELECT s.user_id, s.caption, NULL, CASE WHEN s.media_url ~ '^https://' THEN s.media_url END
        INTO v_owner, v_excerpt, v_link, v_media FROM stories s WHERE s.id = NEW.target_id;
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
  NEW.media_url := v_media;
  RETURN NEW;
END;
$$;

COMMIT;
