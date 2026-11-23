-- R2.0: Ride Together, the route follows the leader.
--
-- On a test ride (2026-11-23) the leader took a different road and the group
-- map kept showing the old line, so everyone read as "off route" and the
-- distances were wrong. Now, when the leader has been off the line for a
-- minute, the leader's app plans a new route from where they are to the
-- destination and shares it here. Google Maps still does the navigating;
-- this only keeps the group's line truthful.
--
--  - route_version: bumped on every change, so a late or repeated send from
--    the leader's phone can't overwrite a newer route.
--  - route_changed_at / previous_route: followers see "The lead changed the
--    route at HH:MM" and the old line greyed out. Only the one previous route
--    is kept (same size limit as route, no trail of anyone's position).
--  - Only the owner can change it, at most once every 4 minutes (the app waits
--    5; the slack covers clock and signal delays).

ALTER TABLE public.live_rides
  ADD COLUMN route_version int NOT NULL DEFAULT 1,
  ADD COLUMN route_changed_at timestamptz,
  ADD COLUMN previous_route jsonb CHECK (previous_route IS NULL OR jsonb_typeof(previous_route) = 'array');

-- The push "The lead changed the route" goes through send-ride-alert, once per route version.
ALTER TABLE public.ride_alert_log DROP CONSTRAINT ride_alert_log_kind_check;
ALTER TABLE public.ride_alert_log ADD CONSTRAINT ride_alert_log_kind_check
  CHECK (kind IN ('gap', 'stopped', 'no_signal', 'regroup', 'convoy_start', 'route_changed'));

CREATE OR REPLACE FUNCTION public.update_live_ride_route(p_ride uuid, p_route jsonb, p_version int)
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
  IF r.route_version <> p_version THEN
    RAISE EXCEPTION 'The route has already changed. Reload the ride.' USING ERRCODE = '22023';
  END IF;
  IF r.route_changed_at > now() - interval '4 minutes' THEN
    RAISE EXCEPTION 'The route was changed a few minutes ago. Try again shortly.' USING ERRCODE = '54000';
  END IF;

  IF jsonb_typeof(p_route) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Bad route' USING ERRCODE = '22023';
  END IF;
  n := jsonb_array_length(p_route);
  IF n < 2 OR n > 400 OR EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_route) AS e(p)
     WHERE jsonb_typeof(p -> 'lat') IS DISTINCT FROM 'number'
        OR jsonb_typeof(p -> 'lng') IS DISTINCT FROM 'number'
        OR (p ->> 'lat')::float8 NOT BETWEEN -90 AND 90
        OR (p ->> 'lng')::float8 NOT BETWEEN -180 AND 180
  ) THEN
    RAISE EXCEPTION 'Bad route' USING ERRCODE = '22023';
  END IF;

  -- Keep only lat/lng, rounded like start_live_ride.
  SELECT jsonb_agg(jsonb_build_object('lat', round((p ->> 'lat')::numeric, 5), 'lng', round((p ->> 'lng')::numeric, 5)) ORDER BY i)
    INTO v_route
    FROM jsonb_array_elements(p_route) WITH ORDINALITY AS e(p, i);

  UPDATE public.live_rides
     SET previous_route = route,
         route = v_route,
         route_version = route_version + 1,
         route_changed_at = now(),
         last_activity_at = now()
   WHERE id = p_ride;

  RETURN r.route_version + 1;
END;
$$;

REVOKE ALL ON FUNCTION public.update_live_ride_route(uuid, jsonb, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_live_ride_route(uuid, jsonb, int) TO authenticated;
