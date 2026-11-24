-- R2.4: Fuel and Dhaba inside Ride Mode, and "Add to route".
--
-- Owner's test ride (2026-11-24): Fuel and Dhaba opened Google Maps in a new
-- tab. Now Ride Mode lists the pumps and dhabas ahead on the route, shows them
-- on the group map, and the leader can add one as a stop: the route is planned
-- again through it and the group is told "The lead added a stop".
--
--  - add_live_ride_stop(): the leader's app sends the new stops (with the
--    place inserted where it falls on the route), the regroup points shifted
--    to match, and the road planned through them. Like a reroute it bumps the
--    version and keeps the old line greyed out, but there's no 4-minute wait:
--    adding a stop is a deliberate tap, not GPS drift.
--  - Two alert kinds for send-ride-alert: stop_added (to the group) and
--    stop_suggested (a rider asks the leader to add a place).
--
-- The CASE expressions inside IF conditions are in parentheses: PL/pgSQL reads
-- an IF condition up to the first THEN, so a bare CASE WHEN ... THEN breaks it.

CREATE OR REPLACE FUNCTION public.add_live_ride_stop(
  p_ride uuid,
  p_version int,
  p_route jsonb,
  p_stops jsonb,
  p_regroup int[]
)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.live_rides%ROWTYPE;
  v_route jsonb;
  v_stops jsonb;
  n int;
BEGIN
  SELECT * INTO r FROM public.live_rides
   WHERE id = p_ride AND owner_id = auth.uid() AND status = 'active'
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the rider who started this ride can add a stop' USING ERRCODE = '42501';
  END IF;
  IF r.route_version <> p_version THEN
    RAISE EXCEPTION 'The route has just changed. Try again.' USING ERRCODE = '22023';
  END IF;

  -- The route: the same checks as update_live_ride_route, and it must follow a road.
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

  -- The stops: one more than before (a ride with no stops gets start, the place
  -- and the destination), each a named point.
  IF jsonb_typeof(p_stops) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_stops) <> (CASE WHEN jsonb_array_length(r.stops) < 2 THEN 3 ELSE jsonb_array_length(r.stops) + 1 END)
     OR jsonb_array_length(p_stops) > 25
     OR EXISTS (
       SELECT 1 FROM jsonb_array_elements(p_stops) AS e(s)
        WHERE coalesce(trim(s ->> 'name'), '') = ''
           OR jsonb_typeof(s -> 'lat') IS DISTINCT FROM 'number'
           OR jsonb_typeof(s -> 'lng') IS DISTINCT FROM 'number'
           OR (s ->> 'lat')::float8 NOT BETWEEN -90 AND 90
           OR (s ->> 'lng')::float8 NOT BETWEEN -180 AND 180
     ) THEN
    RAISE EXCEPTION 'Bad stops' USING ERRCODE = '22023';
  END IF;
  -- Checked again by the live_rides trigger (regroup points must be real stops).
  IF p_regroup IS NULL
     OR cardinality(p_regroup) <> (CASE WHEN jsonb_array_length(r.stops) < 2 THEN 0 ELSE cardinality(r.regroup_stops) END) THEN
    RAISE EXCEPTION 'Bad regroup points' USING ERRCODE = '22023';
  END IF;

  SELECT jsonb_agg(jsonb_build_object('lat', round((p ->> 'lat')::numeric, 5), 'lng', round((p ->> 'lng')::numeric, 5)) ORDER BY i)
    INTO v_route
    FROM jsonb_array_elements(p_route) WITH ORDINALITY AS e(p, i);
  SELECT jsonb_agg(jsonb_build_object('name', left(trim(s ->> 'name'), 80), 'lat', (s ->> 'lat')::float8, 'lng', (s ->> 'lng')::float8) ORDER BY i)
    INTO v_stops
    FROM jsonb_array_elements(p_stops) WITH ORDINALITY AS e(s, i);

  UPDATE public.live_rides
     SET previous_route = route,
         route = v_route,
         stops = v_stops,
         regroup_stops = p_regroup,
         route_version = route_version + 1,
         route_changed_at = now(),
         last_activity_at = now()
   WHERE id = p_ride;

  RETURN r.route_version + 1;
END;
$$;

REVOKE ALL ON FUNCTION public.add_live_ride_stop(uuid, int, jsonb, jsonb, int[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_live_ride_stop(uuid, int, jsonb, jsonb, int[]) TO authenticated;

ALTER TABLE public.ride_alert_log DROP CONSTRAINT ride_alert_log_kind_check;
ALTER TABLE public.ride_alert_log ADD CONSTRAINT ride_alert_log_kind_check
  CHECK (kind IN ('gap', 'stopped', 'no_signal', 'regroup', 'convoy_start', 'route_changed', 'stop_added', 'stop_suggested'));
