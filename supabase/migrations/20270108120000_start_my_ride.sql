-- R1.57a Start my ride: a ride can start without a planned trip.
--
-- Before: start_live_ride needed a saved trip with a road route, so a quick
-- solo ride (and "Tell home" on one) was impossible. begin_ride takes the trip
-- as optional, plus an optional destination and "arrive by" time (the safe
-- arrival check, R1.57c, reads them).
--
-- Additive: two nullable columns and a new function. start_live_ride is
-- untouched, so older app builds keep working. Safe to apply any time.

ALTER TABLE public.live_rides
  ADD COLUMN IF NOT EXISTS destination jsonb
    CHECK (destination IS NULL OR jsonb_typeof(destination) = 'object'),
  ADD COLUMN IF NOT EXISTS expected_at timestamptz;

CREATE OR REPLACE FUNCTION public.begin_ride(
  p_trip_id uuid DEFAULT NULL,
  p_title text DEFAULT NULL,
  p_dest jsonb DEFAULT NULL,
  p_expected_at timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_dest jsonb;
  v_name text;
  v_lat float8;
  v_lng float8;
  v_title text;
  v_code text;
  v_id uuid;
  v_result jsonb;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to start a ride' USING ERRCODE = '42501';
  END IF;

  -- Destination: {name, lat, lng}, all three, or none.
  IF p_dest IS NOT NULL AND p_dest <> 'null'::jsonb THEN
    IF jsonb_typeof(p_dest) <> 'object'
       OR jsonb_typeof(p_dest -> 'lat') IS DISTINCT FROM 'number'
       OR jsonb_typeof(p_dest -> 'lng') IS DISTINCT FROM 'number' THEN
      RAISE EXCEPTION 'That destination isn''t a place on the map' USING ERRCODE = '22023';
    END IF;
    v_name := left(trim(coalesce(p_dest ->> 'name', '')), 80);
    v_lat := (p_dest ->> 'lat')::float8;
    v_lng := (p_dest ->> 'lng')::float8;
    IF v_name = '' OR v_lat NOT BETWEEN -90 AND 90 OR v_lng NOT BETWEEN -180 AND 180 OR (v_lat = 0 AND v_lng = 0) THEN
      RAISE EXCEPTION 'That destination isn''t a place on the map' USING ERRCODE = '22023';
    END IF;
    v_dest := jsonb_build_object('name', v_name, 'lat', round(v_lat::numeric, 5), 'lng', round(v_lng::numeric, 5));
  END IF;

  -- "Arrive by": from a few minutes ago (a slow tap) to 3 days ahead.
  IF p_expected_at IS NOT NULL AND (p_expected_at < now() - interval '10 minutes' OR p_expected_at > now() + interval '3 days') THEN
    RAISE EXCEPTION 'Pick an arrival time in the next 3 days' USING ERRCODE = '22023';
  END IF;

  -- With a trip: exactly what start_live_ride does (its checks, route and stops).
  IF p_trip_id IS NOT NULL THEN
    v_result := public.start_live_ride(p_trip_id, p_title);
    UPDATE public.live_rides
       SET destination = v_dest, expected_at = p_expected_at
     WHERE id = (v_result ->> 'id')::uuid;
    RETURN v_result;
  END IF;

  PERFORM public.end_idle_live_rides();
  IF public.my_active_live_ride() IS NOT NULL THEN
    RAISE EXCEPTION 'You''re already in a live ride. Leave or end it first.' USING ERRCODE = '22023';
  END IF;

  v_title := left(coalesce(nullif(trim(p_title), ''), CASE WHEN v_name IS NOT NULL THEN 'Riding to ' || v_name END, 'My ride'), 80);

  LOOP
    SELECT string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '') INTO v_code FROM generate_series(1, 6);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.live_rides WHERE join_code = v_code AND status = 'active');
  END LOOP;

  -- No route; the destination is the ride's one stop, so the group sees where it's going.
  INSERT INTO public.live_rides (owner_id, title, trip_id, route, stops, join_code, destination, expected_at)
  VALUES (
    uid, v_title, NULL, '[]'::jsonb,
    CASE WHEN v_dest IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(v_dest) END,
    v_code, v_dest, p_expected_at
  )
  RETURNING id INTO v_id;
  INSERT INTO public.live_ride_members (ride_id, user_id) VALUES (v_id, uid);

  RETURN jsonb_build_object('id', v_id, 'join_code', v_code);
END;
$$;

REVOKE ALL ON FUNCTION public.begin_ride(uuid, text, jsonb, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.begin_ride(uuid, text, jsonb, timestamptz) TO authenticated;
