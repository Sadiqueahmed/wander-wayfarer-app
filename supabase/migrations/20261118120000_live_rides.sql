-- P7.6a: Live ride, "Ride together".
--
-- A rider starts a live ride from one of their saved trips; friends join with
-- a 6-character code. While the ride is on, each member's latest position is
-- shared with the other members only, so the group can see who is where on
-- the route, who has fallen behind and who has lost signal.
--
-- Privacy rules (agreed 2026-11-09):
--  - Only the LATEST position per rider is kept (one row, overwritten). No trail.
--  - Positions are visible to members of that ride only; never public.
--  - Ending the ride deletes every position. A ride with no updates for 12 h
--    reads as ended; rides idle for 24 h are ended (and their positions
--    deleted) whenever anyone starts a ride. There is no cron in this project.
--  - The route and stops are copied onto the ride (simplified to <= 400
--    points), so members never read the owner's trip.
--
-- Writes go through SECURITY DEFINER functions (start, join, leave, end,
-- update position); members can read, and the owner can set the sweep rider
-- and regroup points directly.

/* ─── tables ─── */

CREATE TABLE public.live_rides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL,
  -- [{lat, lng}], <= 400 points.
  route jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(route) = 'array'),
  -- [{name, lat, lng}] from the trip's waypoints.
  stops jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(stops) = 'array'),
  -- Indexes into stops that the owner marked as regroup points.
  regroup_stops int[] NOT NULL DEFAULT '{}',
  sweep_user_id uuid REFERENCES public.profiles(user_id) ON DELETE SET NULL,
  join_code text NOT NULL CHECK (join_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  last_activity_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX live_rides_active_code_key ON public.live_rides (join_code) WHERE status = 'active';
CREATE INDEX live_rides_active_idx ON public.live_rides (last_activity_at) WHERE status = 'active';

CREATE TABLE public.live_ride_members (
  ride_id uuid NOT NULL REFERENCES public.live_rides(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ride_id, user_id)
);

CREATE INDEX live_ride_members_user_idx ON public.live_ride_members (user_id);

CREATE TABLE public.live_positions (
  ride_id uuid NOT NULL REFERENCES public.live_rides(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  accuracy_m real CHECK (accuracy_m >= 0),
  recorded_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- When the rider last moved more than 150 m, and from where. Lets the group
  -- see "stopped 12 min ago" without keeping a trail.
  moved_at timestamptz NOT NULL,
  moved_lat double precision NOT NULL,
  moved_lng double precision NOT NULL,
  PRIMARY KEY (ride_id, user_id)
);

/* ─── who can read ─── */

-- SECURITY DEFINER so policies on live_ride_members can use it without recursing.
CREATE OR REPLACE FUNCTION public.is_live_ride_member(p_ride uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.live_ride_members WHERE ride_id = p_ride AND user_id = auth.uid());
$$;

ALTER TABLE public.live_rides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_ride_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_positions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.live_rides, public.live_ride_members, public.live_positions FROM anon, authenticated;
GRANT SELECT ON public.live_rides, public.live_ride_members, public.live_positions TO authenticated;
GRANT UPDATE (sweep_user_id, regroup_stops) ON public.live_rides TO authenticated;

CREATE POLICY "Members see their live ride" ON public.live_rides
  FOR SELECT TO authenticated USING (public.is_live_ride_member(id));

CREATE POLICY "The owner sets the sweep rider and regroup points" ON public.live_rides
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() AND status = 'active')
  WITH CHECK (owner_id = auth.uid() AND status = 'active');

CREATE POLICY "Members see who is riding" ON public.live_ride_members
  FOR SELECT TO authenticated USING (public.is_live_ride_member(ride_id));

CREATE POLICY "Members see each other's latest position" ON public.live_positions
  FOR SELECT TO authenticated USING (public.is_live_ride_member(ride_id));

-- The sweep rider must be a member; regroup points must be real stops.
CREATE OR REPLACE FUNCTION public.guard_live_ride_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.sweep_user_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.live_ride_members WHERE ride_id = NEW.id AND user_id = NEW.sweep_user_id
  ) THEN
    RAISE EXCEPTION 'The sweep rider has to be in the ride' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(NEW.regroup_stops) AS i
    WHERE i < 0 OR i >= jsonb_array_length(NEW.stops)
  ) OR cardinality(NEW.regroup_stops) > 20 THEN
    RAISE EXCEPTION 'Regroup points must be stops on this ride' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER live_rides_guard_update
  BEFORE UPDATE ON public.live_rides
  FOR EACH ROW EXECUTE FUNCTION public.guard_live_ride_update();

/* ─── housekeeping ─── */

-- Ends rides idle for 24 h and deletes their positions.
CREATE OR REPLACE FUNCTION public.end_idle_live_rides()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH ended AS (
    UPDATE public.live_rides
       SET status = 'ended', ended_at = now()
     WHERE status = 'active' AND last_activity_at < now() - interval '24 hours'
    RETURNING id
  )
  DELETE FROM public.live_positions WHERE ride_id IN (SELECT id FROM ended);
$$;

-- The rider's current active (not stale) ride, if any.
CREATE OR REPLACE FUNCTION public.my_active_live_ride()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.id
    FROM public.live_rides r
    JOIN public.live_ride_members m ON m.ride_id = r.id AND m.user_id = auth.uid()
   WHERE r.status = 'active' AND r.last_activity_at > now() - interval '12 hours'
   ORDER BY r.started_at DESC
   LIMIT 1;
$$;

/* ─── start, join, leave, end ─── */

CREATE OR REPLACE FUNCTION public.start_live_ride(p_trip_id uuid, p_title text DEFAULT NULL)
RETURNS jsonb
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
  v_route jsonb;
  v_stops jsonb;
  v_code text;
  v_id uuid;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to start a ride' USING ERRCODE = '42501';
  END IF;
  PERFORM public.end_idle_live_rides();
  IF public.my_active_live_ride() IS NOT NULL THEN
    RAISE EXCEPTION 'You''re already in a live ride. Leave or end it first.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO t FROM public.trips WHERE id = p_trip_id AND user_id = uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip not found' USING ERRCODE = '22023';
  END IF;

  coords := t.trip_data -> 'routeData' -> 'coordinates';
  IF jsonb_typeof(coords) IS DISTINCT FROM 'array' OR jsonb_array_length(coords) < 2 THEN
    RAISE EXCEPTION 'This trip has no route yet. Open it in the planner and save the route first.' USING ERRCODE = '22023';
  END IF;

  -- Every step-th point, plus the last, so the route stays <= 400 points.
  n := jsonb_array_length(coords);
  step := greatest(1, ceil(n / 399.0)::int);
  SELECT jsonb_agg(jsonb_build_object('lat', round((p ->> 'lat')::numeric, 5), 'lng', round((p ->> 'lng')::numeric, 5)) ORDER BY i)
    INTO v_route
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

  LOOP
    SELECT string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '') INTO v_code FROM generate_series(1, 6);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.live_rides WHERE join_code = v_code AND status = 'active');
  END LOOP;

  INSERT INTO public.live_rides (owner_id, title, trip_id, route, stops, join_code)
  VALUES (uid, left(coalesce(nullif(trim(p_title), ''), t.title, 'Ride together'), 80), t.id, v_route, v_stops, v_code)
  RETURNING id INTO v_id;
  INSERT INTO public.live_ride_members (ride_id, user_id) VALUES (v_id, uid);

  RETURN jsonb_build_object('id', v_id, 'join_code', v_code);
END;
$$;

CREATE OR REPLACE FUNCTION public.join_live_ride(p_code text)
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
    RAISE EXCEPTION 'Sign in to join a ride' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_id FROM public.live_rides
   WHERE join_code = upper(trim(p_code)) AND status = 'active' AND last_activity_at > now() - interval '12 hours';
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'No live ride with that code. Check it with the rider who started it.' USING ERRCODE = '22023';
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

CREATE OR REPLACE FUNCTION public.end_live_ride(p_ride uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.live_rides SET status = 'ended', ended_at = now()
   WHERE id = p_ride AND owner_id = auth.uid() AND status = 'active';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the rider who started this ride can end it' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.live_positions WHERE ride_id = p_ride;
END;
$$;

-- Leaving takes you off the map at once. If the owner leaves, the ride ends.
CREATE OR REPLACE FUNCTION public.leave_live_ride(p_ride uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF EXISTS (SELECT 1 FROM public.live_rides WHERE id = p_ride AND owner_id = uid AND status = 'active') THEN
    PERFORM public.end_live_ride(p_ride);
    RETURN;
  END IF;
  DELETE FROM public.live_positions WHERE ride_id = p_ride AND user_id = uid;
  DELETE FROM public.live_ride_members WHERE ride_id = p_ride AND user_id = uid;
  UPDATE public.live_rides SET sweep_user_id = NULL WHERE id = p_ride AND sweep_user_id = uid;
END;
$$;

/* ─── positions ─── */

-- One row per rider, overwritten. Ignored if it's older than the stored one
-- (a queued fix arriving late) or comes within 10 s of the last.
CREATE OR REPLACE FUNCTION public.update_live_position(
  p_ride uuid, p_lat double precision, p_lng double precision, p_accuracy real, p_recorded_at timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_at timestamptz := least(now(), greatest(coalesce(p_recorded_at, now()), now() - interval '1 hour'));
  v_from_lat double precision;
  v_from_lng double precision;
  v_moved boolean;
BEGIN
  IF uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.live_rides r
      JOIN public.live_ride_members m ON m.ride_id = r.id AND m.user_id = uid
     WHERE r.id = p_ride AND r.status = 'active'
  ) THEN
    RAISE EXCEPTION 'You''re not in this live ride' USING ERRCODE = '42501';
  END IF;
  IF p_lat NOT BETWEEN -90 AND 90 OR p_lng NOT BETWEEN -180 AND 180 THEN
    RAISE EXCEPTION 'Bad position' USING ERRCODE = '22023';
  END IF;

  -- Moved more than ~150 m from where they last moved? (equirectangular km, fine at this scale)
  SELECT moved_lat, moved_lng INTO v_from_lat, v_from_lng
    FROM public.live_positions WHERE ride_id = p_ride AND user_id = uid;
  v_moved := v_from_lat IS NULL OR sqrt(
    power((p_lat - v_from_lat) * 110.574, 2) +
    power((p_lng - v_from_lng) * 111.32 * cos(radians(p_lat)), 2)
  ) > 0.15;

  INSERT INTO public.live_positions (ride_id, user_id, lat, lng, accuracy_m, recorded_at, updated_at, moved_at, moved_lat, moved_lng)
  VALUES (p_ride, uid, p_lat, p_lng, p_accuracy, v_at, now(), v_at, p_lat, p_lng)
  ON CONFLICT (ride_id, user_id) DO UPDATE
     SET lat = EXCLUDED.lat, lng = EXCLUDED.lng, accuracy_m = EXCLUDED.accuracy_m,
         recorded_at = EXCLUDED.recorded_at, updated_at = now(),
         moved_at = CASE WHEN v_moved THEN EXCLUDED.recorded_at ELSE live_positions.moved_at END,
         moved_lat = CASE WHEN v_moved THEN EXCLUDED.lat ELSE live_positions.moved_lat END,
         moved_lng = CASE WHEN v_moved THEN EXCLUDED.lng ELSE live_positions.moved_lng END
   WHERE live_positions.recorded_at < EXCLUDED.recorded_at
     AND live_positions.updated_at < now() - interval '10 seconds';

  UPDATE public.live_rides SET last_activity_at = now()
   WHERE id = p_ride AND last_activity_at < now() - interval '1 minute';
END;
$$;

REVOKE ALL ON FUNCTION public.is_live_ride_member(uuid), public.end_idle_live_rides(), public.my_active_live_ride(),
  public.start_live_ride(uuid, text), public.join_live_ride(text), public.end_live_ride(uuid), public.leave_live_ride(uuid),
  public.update_live_position(uuid, double precision, double precision, real, timestamptz)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_live_ride_member(uuid), public.my_active_live_ride(),
  public.start_live_ride(uuid, text), public.join_live_ride(text), public.end_live_ride(uuid), public.leave_live_ride(uuid),
  public.update_live_position(uuid, double precision, double precision, real, timestamptz)
  TO authenticated;

/* ─── realtime (RLS applies: members only) ─── */

ALTER PUBLICATION supabase_realtime ADD TABLE public.live_rides;
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_ride_members;
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_positions;
