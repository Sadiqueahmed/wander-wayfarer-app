-- Ride to the festival, step 3: on the day, the convoy goes live.
--
-- * Whoever manages a convoy (can_manage_event) taps "Start the ride" on the
--   convoy page. start_convoy_ride() starts a Ride Together ride from the
--   convoy's route snapshot (step 2 stored it in the live-ride shape), links
--   it to the convoy (live_rides.event_id) and tells the going riders.
-- * Going riders join with one tap from the convoy page: join_convoy_ride()
--   takes the convoy, not a code. The 6-character code still works for anyone
--   the organiser shares it with, as before.
-- * convoy_live_ride() tells the convoy page whether a ride is on. Only the
--   managers and going riders get an answer, so nobody else learns a group
--   is on the road.
-- * Starting is open from 6 hours before departure until the convoy is over
--   (its "back by", or a day after departure when there's none). A convoy can
--   have one live ride at a time; a stale one (12 h with no updates) is ended
--   when the next one starts, so a multi-day convoy can go live each morning.
-- * Positions, the sweep rider, regroup points and the rest of Ride Together
--   are unchanged: members only, latest position only, deleted when it ends.
-- * ride_alert_log accepts 'convoy_start', so send-ride-alert can push "the
--   convoy is on the road" to going riders' app installs once.
--
-- Depends on 20261203120000_convoy_plan.sql (route, can_manage_event).
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

/* ─── a live ride can belong to a convoy ─── */

ALTER TABLE public.live_rides
  ADD COLUMN event_id uuid REFERENCES public.community_events(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX live_rides_active_event_key ON public.live_rides (event_id)
  WHERE status = 'active' AND event_id IS NOT NULL;

ALTER TABLE public.ride_alert_log DROP CONSTRAINT ride_alert_log_kind_check;
ALTER TABLE public.ride_alert_log ADD CONSTRAINT ride_alert_log_kind_check
  CHECK (kind IN ('gap', 'stopped', 'no_signal', 'regroup', 'convoy_start'));

/* ─── who may ride with a convoy: its managers and going riders ─── */

CREATE OR REPLACE FUNCTION public.is_convoy_rider(p_event_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.can_manage_event(p_event_id)
      OR EXISTS (SELECT 1 FROM event_rsvps r
                  WHERE r.event_id = p_event_id AND r.user_id = auth.uid() AND r.status = 'going')
$$;

-- The convoy's ride that is on now (active and updated in the last 12 hours).
CREATE OR REPLACE FUNCTION public.convoy_active_ride(p_event_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.live_rides
   WHERE event_id = p_event_id AND status = 'active' AND last_activity_at > now() - interval '12 hours'
$$;

/* ─── start ─── */

CREATE OR REPLACE FUNCTION public.start_convoy_ride(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  e public.community_events%ROWTYPE;
  v_id uuid;
  v_code text;
  v_current uuid;
  v_stale uuid;
  v_name text;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to start the ride.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO e FROM public.community_events WHERE id = p_event_id AND event_type = 'convoy';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convoy not found' USING ERRCODE = '22023';
  END IF;
  IF NOT public.can_manage_event(p_event_id) THEN
    RAISE EXCEPTION 'Only the convoy''s organisers can start the ride.' USING ERRCODE = '42501';
  END IF;
  IF e.route IS NULL OR jsonb_typeof(e.route -> 'path') IS DISTINCT FROM 'array'
     OR jsonb_array_length(e.route -> 'path') < 2 THEN
    RAISE EXCEPTION 'Add a route to the plan first (Edit the plan → copy a saved trip).' USING ERRCODE = '22023';
  END IF;
  IF now() < e.event_date - interval '6 hours' THEN
    RAISE EXCEPTION 'You can start the ride from 6 hours before departure.' USING ERRCODE = '22023';
  END IF;
  IF now() > coalesce(e.end_date, e.event_date + interval '1 day') THEN
    RAISE EXCEPTION 'This convoy is over.' USING ERRCODE = '22023';
  END IF;

  PERFORM public.end_idle_live_rides();

  -- Already on (another organiser started it): join it instead of starting a second.
  v_id := public.convoy_active_ride(p_event_id);
  v_current := public.my_active_live_ride();
  IF v_id IS NOT NULL THEN
    IF v_current IS NOT NULL AND v_current <> v_id THEN
      RAISE EXCEPTION 'You''re already in a live ride. Leave or end it first.' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.live_ride_members (ride_id, user_id) VALUES (v_id, uid) ON CONFLICT DO NOTHING;
    SELECT join_code INTO v_code FROM public.live_rides WHERE id = v_id;
    RETURN jsonb_build_object('id', v_id, 'join_code', v_code, 'started', false);
  END IF;
  IF v_current IS NOT NULL THEN
    RAISE EXCEPTION 'You''re already in a live ride. Leave or end it first.' USING ERRCODE = '22023';
  END IF;

  -- Yesterday's ride went quiet without being ended: end it so today's can start.
  FOR v_stale IN SELECT id FROM public.live_rides WHERE event_id = p_event_id AND status = 'active' LOOP
    UPDATE public.live_rides SET status = 'ended', ended_at = now() WHERE id = v_stale;
    DELETE FROM public.live_positions WHERE ride_id = v_stale;
    DELETE FROM public.live_checkins WHERE ride_id = v_stale;
  END LOOP;

  LOOP
    SELECT string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '') INTO v_code FROM generate_series(1, 6);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.live_rides WHERE join_code = v_code AND status = 'active');
  END LOOP;

  -- The route snapshot is already thinned to <= 400 points with clean stops (set_convoy_route).
  INSERT INTO public.live_rides (owner_id, title, event_id, route, stops, join_code)
  VALUES (uid, left(e.title, 80), e.id, e.route -> 'path',
          CASE WHEN jsonb_typeof(e.route -> 'stops') = 'array' THEN e.route -> 'stops' ELSE '[]'::jsonb END,
          v_code)
  RETURNING id INTO v_id;
  INSERT INTO public.live_ride_members (ride_id, user_id) VALUES (v_id, uid);

  SELECT coalesce(nullif(split_part(btrim(full_name), ' ', 1), ''), 'The organiser') INTO v_name
    FROM public.profiles WHERE user_id = uid;
  INSERT INTO public.notifications (user_id, type, title, body, actor_id, link)
  SELECT r.user_id, 'convoy-live',
    'On the road: ' || left(e.title, 80),
    coalesce(v_name, 'The organiser') || ' started the ride. Join from the convoy page to see each other on the route.',
    uid,
    '/convoys/' || e.id
  FROM public.event_rsvps r
  WHERE r.event_id = e.id AND r.status = 'going' AND r.user_id <> uid;

  RETURN jsonb_build_object('id', v_id, 'join_code', v_code, 'started', true);
END;
$$;

/* ─── join with one tap ─── */

CREATE OR REPLACE FUNCTION public.join_convoy_ride(p_event_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_id uuid;
  v_current uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to join the ride.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.is_convoy_rider(p_event_id) THEN
    RAISE EXCEPTION 'Say you''re going to join the convoy''s ride.' USING ERRCODE = '42501';
  END IF;
  v_id := public.convoy_active_ride(p_event_id);
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'The ride hasn''t started yet, or it has ended.' USING ERRCODE = '22023';
  END IF;
  v_current := public.my_active_live_ride();
  IF v_current = v_id THEN
    RETURN v_id;
  ELSIF v_current IS NOT NULL THEN
    RAISE EXCEPTION 'You''re already in another live ride. Leave it first.' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM public.live_ride_members WHERE ride_id = v_id) >= 30 THEN
    RAISE EXCEPTION 'This ride is full (30 riders)' USING ERRCODE = '54000';
  END IF;
  INSERT INTO public.live_ride_members (ride_id, user_id) VALUES (v_id, uid) ON CONFLICT DO NOTHING;
  UPDATE public.live_rides SET last_activity_at = now() WHERE id = v_id;
  RETURN v_id;
END;
$$;

/* ─── is it on? (managers and going riders only) ─── */

CREATE OR REPLACE FUNCTION public.convoy_live_ride(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  r public.live_rides%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_convoy_rider(p_event_id) THEN
    RETURN NULL;
  END IF;
  v_id := public.convoy_active_ride(p_event_id);
  IF v_id IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT * INTO r FROM public.live_rides WHERE id = v_id;
  RETURN jsonb_build_object(
    'id', r.id,
    'started_at', r.started_at,
    'riders', (SELECT count(*) FROM public.live_ride_members WHERE ride_id = r.id),
    'joined', EXISTS (SELECT 1 FROM public.live_ride_members WHERE ride_id = r.id AND user_id = auth.uid())
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_convoy_rider(uuid), public.convoy_active_ride(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.start_convoy_ride(uuid), public.join_convoy_ride(uuid), public.convoy_live_ride(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_convoy_ride(uuid), public.join_convoy_ride(uuid), public.convoy_live_ride(uuid) TO authenticated;

COMMIT;
