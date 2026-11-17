-- Ride to the festival, step 2: the convoy plan.
--
-- * A meeting point pin (meeting_lat/lng, next to the existing `location`
--   text), a night stop or camp, vehicles (bike / car) and pillion seats on
--   offer. Departure and return already exist (event_date / end_date); spots
--   are max_attendees.
-- * An optional route copied from one of the creator's saved trips: a
--   snapshot made on the server by set_convoy_route(), so the trip itself
--   stays private. Same shape as live_rides.route/stops, so step 3 can start a
--   Ride Together ride from it.
-- * An optional WhatsApp group link in its own table (convoy_links). Only the
--   people managing the event and riders who are going can read it.
-- * Going riders are told when the time, meeting point, night stop, route or
--   name changes, and when an upcoming event is cancelled (deleted). This
--   covers club events too (the P6.2-P6.3 follow-up).
-- * Convoy links (reports, new-event notices) now open the convoy page,
--   /convoys/<id>.
--
-- Depends on 20261202120000_festival_convoys.sql (prepare_content_report and
-- notify_club_event below are copied from it with only the links changed).
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

/* ─── the plan ─── */

ALTER TABLE public.community_events
  ADD COLUMN meeting_lat double precision,
  ADD COLUMN meeting_lng double precision,
  ADD COLUMN night_stop text,
  ADD COLUMN vehicles text[] NOT NULL DEFAULT '{}',
  ADD COLUMN pillion_seats integer,
  ADD COLUMN route jsonb;

ALTER TABLE public.community_events
  -- Both or neither; around the Northeast and the plains riders start from.
  ADD CONSTRAINT community_events_meeting_check CHECK (
    (meeting_lat IS NULL AND meeting_lng IS NULL)
    OR (meeting_lat IS NOT NULL AND meeting_lng IS NOT NULL
        AND meeting_lat BETWEEN 20 AND 30 AND meeting_lng BETWEEN 85 AND 98)
  ),
  ADD CONSTRAINT community_events_night_stop_check CHECK (night_stop IS NULL OR char_length(night_stop) <= 200),
  ADD CONSTRAINT community_events_vehicles_check CHECK (vehicles <@ ARRAY['bike','car']::text[]),
  ADD CONSTRAINT community_events_pillion_check CHECK (pillion_seats IS NULL OR pillion_seats BETWEEN 0 AND 100),
  ADD CONSTRAINT community_events_route_check CHECK (route IS NULL OR event_type = 'convoy');

-- `route` has no grant: only set_convoy_route() writes it.
GRANT INSERT (meeting_lat, meeting_lng, night_stop, vehicles, pillion_seats) ON public.community_events TO authenticated;
GRANT UPDATE (meeting_lat, meeting_lng, night_stop, vehicles, pillion_seats) ON public.community_events TO authenticated;

-- Who may change an event: its creator, its club's admins, or a site admin for an open convoy.
CREATE OR REPLACE FUNCTION public.can_manage_event(_event_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM community_events e
    WHERE e.id = _event_id
      AND (
        e.creator_id = auth.uid()
        OR (e.community_id IS NOT NULL AND public.is_club_admin(auth.uid(), e.community_id))
        OR (e.community_id IS NULL AND public.has_role(auth.uid(), 'admin'::app_role))
      )
  )
$$;
REVOKE ALL ON FUNCTION public.can_manage_event(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_event(uuid) TO authenticated;

/* ─── route snapshot from a saved trip ─── */

-- p_trip_id NULL clears the route. The trip must be the caller's own.
CREATE OR REPLACE FUNCTION public.set_convoy_route(p_event_id uuid, p_trip_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  t public.trips%ROWTYPE;
  coords jsonb;
  n int;
  step int;
  v_path jsonb;
  v_stops jsonb;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in first.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_manage_event(p_event_id) THEN
    RAISE EXCEPTION 'You can''t change this convoy.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM community_events WHERE id = p_event_id AND event_type = 'convoy') THEN
    RAISE EXCEPTION 'Only a convoy has a route.' USING ERRCODE = '22023';
  END IF;

  IF p_trip_id IS NULL THEN
    UPDATE community_events SET route = NULL WHERE id = p_event_id;
    RETURN;
  END IF;

  SELECT * INTO t FROM public.trips WHERE id = p_trip_id AND user_id = uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip not found' USING ERRCODE = '22023';
  END IF;

  coords := t.trip_data -> 'routeData' -> 'coordinates';
  IF jsonb_typeof(coords) IS DISTINCT FROM 'array' OR jsonb_array_length(coords) < 2 THEN
    RAISE EXCEPTION 'This trip has no route yet. Open it in the planner and save the route first.' USING ERRCODE = '22023';
  END IF;

  -- Same thinning as start_live_ride: every step-th point plus the last, at most 400.
  n := jsonb_array_length(coords);
  step := greatest(1, ceil(n / 399.0)::int);
  SELECT jsonb_agg(jsonb_build_object('lat', round((p ->> 'lat')::numeric, 5), 'lng', round((p ->> 'lng')::numeric, 5)) ORDER BY i)
    INTO v_path
    FROM jsonb_array_elements(coords) WITH ORDINALITY AS e(p, i)
   WHERE ((i - 1) % step = 0 OR i = n)
     AND jsonb_typeof(p -> 'lat') = 'number' AND jsonb_typeof(p -> 'lng') = 'number';

  SELECT coalesce(jsonb_agg(jsonb_build_object('name', left(w ->> 'name', 80), 'lat', (w ->> 'lat')::float8, 'lng', (w ->> 'lng')::float8) ORDER BY i), '[]'::jsonb)
    INTO v_stops
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(t.trip_data -> 'waypoints') = 'array' THEN t.trip_data -> 'waypoints' ELSE '[]'::jsonb END)
         WITH ORDINALITY AS s(w, i)
   WHERE coalesce(trim(w ->> 'name'), '') <> ''
     AND jsonb_typeof(w -> 'lat') = 'number' AND jsonb_typeof(w -> 'lng') = 'number'
     AND NOT ((w ->> 'lat')::float8 = 0 AND (w ->> 'lng')::float8 = 0);

  IF v_path IS NULL OR jsonb_array_length(v_path) < 2 THEN
    RAISE EXCEPTION 'This trip has no route yet. Open it in the planner and save the route first.' USING ERRCODE = '22023';
  END IF;

  UPDATE community_events SET route = jsonb_build_object(
    'from', left(t.start_location, 120),
    'to', left(t.end_location, 120),
    'distance_km', CASE WHEN jsonb_typeof(t.trip_data -> 'routeData' -> 'distance') = 'number'
                        THEN round((t.trip_data -> 'routeData' ->> 'distance')::numeric, 1) END,
    'duration_min', CASE WHEN jsonb_typeof(t.trip_data -> 'routeData' -> 'duration') = 'number'
                         THEN round((t.trip_data -> 'routeData' ->> 'duration')::numeric) END,
    'summary', left(t.trip_data -> 'routeData' ->> 'summary', 120),
    'path', v_path,
    'stops', v_stops
  )
  WHERE id = p_event_id;
END $$;
REVOKE ALL ON FUNCTION public.set_convoy_route(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_convoy_route(uuid, uuid) TO authenticated;

/* ─── WhatsApp group link: managers and going riders only ─── */

CREATE TABLE public.convoy_links (
  event_id uuid PRIMARY KEY REFERENCES public.community_events(id) ON DELETE CASCADE,
  whatsapp_url text NOT NULL CHECK (whatsapp_url ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,40}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.convoy_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.convoy_links FROM anon, authenticated;
GRANT SELECT, DELETE ON public.convoy_links TO authenticated;
GRANT INSERT (event_id, whatsapp_url), UPDATE (whatsapp_url) ON public.convoy_links TO authenticated;

CREATE POLICY "Managers and going riders read the group link" ON public.convoy_links
  FOR SELECT TO authenticated
  USING (
    public.can_manage_event(event_id)
    OR EXISTS (SELECT 1 FROM event_rsvps r WHERE r.event_id = convoy_links.event_id AND r.user_id = auth.uid() AND r.status = 'going')
  );
CREATE POLICY "Managers add the group link" ON public.convoy_links
  FOR INSERT TO authenticated WITH CHECK (public.can_manage_event(event_id));
CREATE POLICY "Managers change the group link" ON public.convoy_links
  FOR UPDATE TO authenticated USING (public.can_manage_event(event_id)) WITH CHECK (public.can_manage_event(event_id));
CREATE POLICY "Managers remove the group link" ON public.convoy_links
  FOR DELETE TO authenticated USING (public.can_manage_event(event_id));

CREATE TRIGGER update_convoy_links_updated_at BEFORE UPDATE ON public.convoy_links
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

/* ─── tell going riders about changes and cancellations ─── */

CREATE OR REPLACE FUNCTION public.event_page_link(e public.community_events)
RETURNS text LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE WHEN e.event_type = 'convoy' THEN '/convoys/' || e.id
              ELSE '/community/' || e.community_id || '?tab=events' END
$$;
REVOKE ALL ON FUNCTION public.event_page_link(public.community_events) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_event_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_what text[] := '{}';
  v_actor uuid := coalesce(auth.uid(), NEW.creator_id);
BEGIN
  IF coalesce(NEW.end_date, NEW.event_date) <= now() THEN
    RETURN NEW;
  END IF;
  IF NEW.event_date IS DISTINCT FROM OLD.event_date OR NEW.end_date IS DISTINCT FROM OLD.end_date THEN
    v_what := v_what || 'the time'::text;
  END IF;
  IF NEW.location IS DISTINCT FROM OLD.location OR NEW.meeting_lat IS DISTINCT FROM OLD.meeting_lat
     OR NEW.meeting_lng IS DISTINCT FROM OLD.meeting_lng THEN
    v_what := v_what || 'the meeting point'::text;
  END IF;
  IF NEW.night_stop IS DISTINCT FROM OLD.night_stop THEN
    v_what := v_what || 'the night stop'::text;
  END IF;
  IF NEW.route IS DISTINCT FROM OLD.route THEN
    v_what := v_what || 'the route'::text;
  END IF;
  IF NEW.title IS DISTINCT FROM OLD.title THEN
    v_what := v_what || 'the name'::text;
  END IF;
  IF cardinality(v_what) = 0 THEN
    RETURN NEW;
  END IF;

  INSERT INTO notifications (user_id, type, title, body, actor_id, link)
  SELECT r.user_id, 'event-changed',
    'Changed: ' || left(NEW.title, 80),
    'Updated ' || array_to_string(v_what, ', ') || '. Now '
      || to_char(NEW.event_date AT TIME ZONE 'Asia/Kolkata', 'FMDy FMDD Mon, FMHH12:MI AM')
      || coalesce(' · ' || nullif(btrim(NEW.location), ''), '') || '.',
    v_actor,
    public.event_page_link(NEW)
  FROM event_rsvps r
  WHERE r.event_id = NEW.id AND r.status = 'going' AND r.user_id <> v_actor;
  RETURN NEW;
END $$;
CREATE TRIGGER community_events_notify_changed
  AFTER UPDATE OF title, event_date, end_date, location, meeting_lat, meeting_lng, night_stop, route
  ON public.community_events
  FOR EACH ROW EXECUTE FUNCTION public.notify_event_changed();

-- BEFORE DELETE: the RSVPs are still there (they go with the event).
CREATE OR REPLACE FUNCTION public.notify_event_cancelled()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor uuid := coalesce(auth.uid(), OLD.creator_id);
  v_link text;
BEGIN
  IF coalesce(OLD.end_date, OLD.event_date) <= now() THEN
    RETURN OLD;
  END IF;
  -- The event page is going away: point at its festival or its club instead.
  SELECT CASE WHEN OLD.community_id IS NOT NULL THEN '/community/' || OLD.community_id || '?tab=events'
              ELSE '/festivals/' || f.slug || '#convoys' END
    INTO v_link
    FROM (SELECT 1) one LEFT JOIN northeast_events f ON f.id = OLD.festival_id;

  INSERT INTO notifications (user_id, type, title, body, actor_id, link)
  SELECT r.user_id, 'event-cancelled',
    'Cancelled: ' || left(OLD.title, 80),
    'It was on ' || to_char(OLD.event_date AT TIME ZONE 'Asia/Kolkata', 'FMDy FMDD Mon, FMHH12:MI AM') || '.',
    v_actor,
    v_link
  FROM event_rsvps r
  WHERE r.event_id = OLD.id AND r.status = 'going' AND r.user_id <> v_actor;
  RETURN OLD;
END $$;
CREATE TRIGGER community_events_notify_cancelled
  BEFORE DELETE ON public.community_events
  FOR EACH ROW EXECUTE FUNCTION public.notify_event_cancelled();

REVOKE ALL ON FUNCTION public.notify_event_changed(), public.notify_event_cancelled() FROM PUBLIC, anon, authenticated;

/* ─── convoy links open the convoy page ─── */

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
    public.event_page_link(NEW)
  FROM community_members m
  WHERE m.community_id = NEW.community_id AND m.status = 'approved' AND m.user_id <> NEW.creator_id;
  RETURN NEW;
END $$;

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
             CASE WHEN e.event_type = 'convoy' THEN '/convoys/' || e.id
                  ELSE '/community/' || e.community_id || '?tab=events' END
        INTO v_owner, v_excerpt, v_link
        FROM community_events e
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
