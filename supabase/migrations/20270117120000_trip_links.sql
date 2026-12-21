-- Trip system T0.3 (2026-12-21): the trip's parts know their trip.
--
-- 1. permit_status.trip_id: a permit tracked from a trip belongs to that trip
--    (was: one row per state + trip_date, guessed by state). NULL = an old row
--    or one tracked from the Permits page without a trip; the app still uses
--    those for any trip through that state.
-- 2. community_events.route_trip_id: the leader's trip a convoy's route was
--    copied from (set_convoy_route). Only that function writes it; riders have
--    no UPDATE grant on the column.
-- Host nights already live inside the trip (trip_data.dayPlans lodging line)
-- and offline packs live on the phone, so neither needs a column.
-- Additive only: safe before or after the app update.

ALTER TABLE public.permit_status
  ADD COLUMN IF NOT EXISTS trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS permit_status_trip_idx ON public.permit_status (trip_id) WHERE trip_id IS NOT NULL;

-- A permit can only point at a trip the rider owns.
CREATE OR REPLACE FUNCTION public.can_link_trip(_trip_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _trip_id IS NULL
      OR EXISTS (SELECT 1 FROM trips WHERE id = _trip_id AND user_id = auth.uid())
$$;
REVOKE ALL ON FUNCTION public.can_link_trip(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_link_trip(uuid) TO authenticated;

DROP POLICY IF EXISTS "Users can insert their own permit status" ON public.permit_status;
CREATE POLICY "Users can insert their own permit status"
ON public.permit_status FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND public.can_link_trip(trip_id));

DROP POLICY IF EXISTS "Users can update their own permit status" ON public.permit_status;
CREATE POLICY "Users can update their own permit status"
ON public.permit_status FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id AND public.can_link_trip(trip_id));

ALTER TABLE public.community_events
  ADD COLUMN IF NOT EXISTS route_trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS community_events_route_trip_idx ON public.community_events (route_trip_id) WHERE route_trip_id IS NOT NULL;

-- set_convoy_route as in 20261219120000, now also keeping which trip the route came from.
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
    UPDATE community_events SET route = NULL, route_trip_id = NULL WHERE id = p_event_id;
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
  ),
  route_trip_id = t.id
  WHERE id = p_event_id;
END $$;
REVOKE ALL ON FUNCTION public.set_convoy_route(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_convoy_route(uuid, uuid) TO authenticated;

