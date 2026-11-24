-- R2.3: a ride's route follows the road, never a straight line.
--
-- Owner's test ride (2026-11-24): "Zemithang" drew a straight line from
-- Guwahati to Zemithang on every rider's map. The trip was saved in March by
-- the old planner with only its start and end in routeData.coordinates, and
-- start_live_ride / set_convoy_route copied those 2 points as they were.
--
--  - Both now refuse a route with fewer than 10 points. The app repairs an
--    old trip (plans the road through its stops and saves it) before calling
--    them, so riders only see this from an old app build or with no signal.
--  - repair_live_ride_route(): for a ride already running with such a line.
--    The leader's app sends the road once; it isn't a route change, so no
--    "The lead changed the route", no greyed old line and no 4-minute wait.
--    It only works while the ride's route is still a sketch (< 10 points).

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
  IF jsonb_typeof(coords) IS DISTINCT FROM 'array' OR jsonb_array_length(coords) < 10 THEN
    RAISE EXCEPTION 'This trip''s route needs refreshing. Open it in the planner with signal, then try again.' USING ERRCODE = '22023';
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
  IF jsonb_typeof(coords) IS DISTINCT FROM 'array' OR jsonb_array_length(coords) < 10 THEN
    RAISE EXCEPTION 'This trip''s route needs refreshing. Open it in the planner with signal, then try again.' USING ERRCODE = '22023';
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

CREATE OR REPLACE FUNCTION public.repair_live_ride_route(p_ride uuid, p_route jsonb)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.live_rides%ROWTYPE;
  v_route jsonb;
  n int;
BEGIN
  SELECT * INTO r FROM public.live_rides
   WHERE id = p_ride AND owner_id = auth.uid() AND status = 'active'
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the rider who started this ride can change its route' USING ERRCODE = '42501';
  END IF;
  IF jsonb_array_length(r.route) >= 10 THEN
    RAISE EXCEPTION 'This ride''s route already follows the road.' USING ERRCODE = '22023';
  END IF;

  IF jsonb_typeof(p_route) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Bad route' USING ERRCODE = '22023';
  END IF;
  n := jsonb_array_length(p_route);
  IF n < 10 OR n > 400 OR EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_route) AS e(p)
     WHERE jsonb_typeof(p -> 'lat') IS DISTINCT FROM 'number'
        OR jsonb_typeof(p -> 'lng') IS DISTINCT FROM 'number'
        OR (p ->> 'lat')::float8 NOT BETWEEN -90 AND 90
        OR (p ->> 'lng')::float8 NOT BETWEEN -180 AND 180
  ) THEN
    RAISE EXCEPTION 'Bad route' USING ERRCODE = '22023';
  END IF;

  SELECT jsonb_agg(jsonb_build_object('lat', round((p ->> 'lat')::numeric, 5), 'lng', round((p ->> 'lng')::numeric, 5)) ORDER BY i)
    INTO v_route
    FROM jsonb_array_elements(p_route) WITH ORDINALITY AS e(p, i);

  -- A new version so every phone refetches, but no route_changed_at / previous_route.
  UPDATE public.live_rides
     SET route = v_route,
         route_version = route_version + 1,
         last_activity_at = now()
   WHERE id = p_ride;

  RETURN r.route_version + 1;
END;
$$;

REVOKE ALL ON FUNCTION public.repair_live_ride_route(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.repair_live_ride_route(uuid, jsonb) TO authenticated;
