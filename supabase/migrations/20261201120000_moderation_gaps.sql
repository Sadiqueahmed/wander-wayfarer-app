-- Moderation gaps before the closed beta (follow-ups from P6.5).
--
-- * Report three more things: a trip-invite chat message (`trip_message`),
--   an SOS chat message (`sos_message`) and a 24-hour moment (`moment`).
--   A moment's photo or video link is saved with the report (`media_url`), so
--   the admin can see what was reported after the moment expires.
-- * Auto-hide: once 3 different people have open reports on the same post,
--   comment, stay review, story or moment, it's hidden from everyone except
--   its author and admins until an admin removes it or dismisses the reports.
--   People, clubs, events, places and private messages are never auto-hidden:
--   an admin decides those.
-- * Blocking now also hides trip-invite chat messages between the two people
--   (each stops seeing the other's messages; the group chat carries on).
--   SOS chat is left alone on purpose: during an emergency nothing is hidden.
--
-- Function bodies of prepare_content_report and resolve_report are copied from
-- their latest versions (20261114120000_stories, 20261121120000_rename_ridgeloom)
-- with only the new cases added.
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

/* ─── new report targets ─── */

ALTER TABLE public.content_reports DROP CONSTRAINT content_reports_target_type_check;
ALTER TABLE public.content_reports ADD CONSTRAINT content_reports_target_type_check
  CHECK (target_type IN ('post', 'comment', 'user', 'club', 'event', 'review', 'place', 'message', 'story',
                         'trip_message', 'sos_message', 'moment'));

ALTER TABLE public.content_reports ADD COLUMN media_url text
  CHECK (media_url IS NULL OR media_url ~ '^https://');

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

/* ─── auto-hide ─── */

-- Things hidden after enough reports. Only the database writes here.
CREATE TABLE public.moderation_holds (
  target_type text NOT NULL CHECK (target_type IN ('post', 'comment', 'review', 'story', 'moment')),
  target_id uuid NOT NULL,
  held_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (target_type, target_id)
);
ALTER TABLE public.moderation_holds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins see held content" ON public.moderation_holds
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
REVOKE ALL ON public.moderation_holds FROM anon, authenticated;
GRANT SELECT ON public.moderation_holds TO authenticated;

-- How many different people must report a thing before it's hidden.
CREATE OR REPLACE FUNCTION public.report_hide_threshold()
RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT 3 $$;

-- True when this thing is held and the reader is neither its author nor an
-- admin. Cheap when nothing is held (one index probe).
CREATE OR REPLACE FUNCTION public.is_hidden_from_me(_type text, _id uuid, _owner uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM moderation_holds h WHERE h.target_type = _type AND h.target_id = _id)
    AND auth.uid() IS DISTINCT FROM _owner
    AND NOT COALESCE(public.has_role(auth.uid(), 'admin'::app_role), false)
$$;
REVOKE ALL ON FUNCTION public.is_hidden_from_me(text, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_hidden_from_me(text, uuid, uuid) TO anon, authenticated;

-- Restrictive: these add to the existing read rules, they don't replace them.
CREATE POLICY "Held posts are hidden" ON public.community_posts
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (NOT public.is_hidden_from_me('post', id, user_id));
CREATE POLICY "Held comments are hidden" ON public.post_comments
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (NOT public.is_hidden_from_me('comment', id, user_id));
CREATE POLICY "Held reviews are hidden" ON public.listing_reviews
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (NOT public.is_hidden_from_me('review', id, user_id));
CREATE POLICY "Held stories are hidden" ON public.guides
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (NOT public.is_hidden_from_me('story', id, author_id));
CREATE POLICY "Held moments are hidden" ON public.stories
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (NOT public.is_hidden_from_me('moment', id, user_id));

-- After a report: hide the thing once enough different people have open
-- reports on it.
CREATE OR REPLACE FUNCTION public.hold_after_reports()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.target_type IN ('post', 'comment', 'review', 'story', 'moment')
     AND (SELECT count(DISTINCT reporter_id) FROM content_reports
          WHERE target_type = NEW.target_type AND target_id = NEW.target_id AND status = 'open')
         >= public.report_hide_threshold() THEN
    INSERT INTO moderation_holds (target_type, target_id)
    VALUES (NEW.target_type, NEW.target_id)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_hold_after_reports AFTER INSERT ON public.content_reports
  FOR EACH ROW EXECUTE FUNCTION public.hold_after_reports();

/* ─── blocking hides trip-invite chat ─── */

CREATE POLICY "Blocked people's trip chat is hidden" ON public.trip_invite_messages
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT public.is_blocked_between(auth.uid(), sender_id));
-- Sending isn't refused: a trip chat is a group (the organiser and everyone
-- who asked to join), so one block shouldn't silence it for the rest.

/* ─── admin: remove the new targets; clear the hold either way ─── */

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
      WHEN 'trip_message' THEN DELETE FROM trip_invite_messages WHERE id = r.target_id;
      WHEN 'sos_message' THEN DELETE FROM sos_chat_messages WHERE id = r.target_id;
      WHEN 'moment' THEN DELETE FROM stories WHERE id = r.target_id;
      WHEN 'user' THEN RAISE EXCEPTION 'A person can''t be removed. Suspend the account instead.' USING ERRCODE = 'P0001';
    END CASE;
  ELSIF p_action <> 'dismiss' THEN
    RAISE EXCEPTION 'Unknown action.' USING ERRCODE = '22023';
  END IF;

  -- Removed: nothing left to hide. Dismissed: it's visible again.
  DELETE FROM moderation_holds WHERE target_type = r.target_type AND target_id = r.target_id;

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
      'Thanks for helping keep Ridgeloom safe.'
    FROM closed WHERE p_action = 'remove'
    RETURNING 1
  )
  SELECT count(*) INTO v_closed FROM closed;
  RETURN v_closed;
END;
$$;

/* ─── function access ─── */

REVOKE ALL ON FUNCTION public.prepare_content_report(), public.hold_after_reports(),
  public.report_hide_threshold() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resolve_report(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_report(uuid, text, text) TO authenticated;

COMMIT;
