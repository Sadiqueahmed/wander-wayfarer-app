-- RR5a Battery for each rider in a group.
--
-- A dead phone looks the same as a rider in trouble. Each rider's phone now
-- sends its battery level (and whether it's charging) with its position, so
-- the group card, the live ride card and the family watch page can say
-- "Battery 8% when last seen" instead of only "no signal".
--
--   - live_positions.battery_pct (0-100) and charging: the latest reading,
--     overwritten with each position, gone when the position goes (end of
--     ride, leaving, the 15 min privacy cleanup). NULL = the phone didn't say
--     (Safari/Firefox can't read it, or an older app build).
--   - update_live_position gets p_battery and p_charging, both optional, so
--     builds that don't send them keep working (they store NULL).
--   - get_live_watch adds battery and charging to the rider's position.
--
-- Additive: safe to apply before or after the app/web deploy.

BEGIN;

ALTER TABLE public.live_positions
  ADD COLUMN IF NOT EXISTS battery_pct smallint CHECK (battery_pct BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS charging boolean;

/* ─── positions, now with battery ─── */

-- Replaced, not overloaded: with both, a 5-argument call would be ambiguous.
DROP FUNCTION IF EXISTS public.update_live_position(uuid, double precision, double precision, real, timestamptz);

-- One row per rider, overwritten. Ignored if it's older than the stored one
-- (a queued fix arriving late) or comes within 10 s of the last.
CREATE OR REPLACE FUNCTION public.update_live_position(
  p_ride uuid, p_lat double precision, p_lng double precision, p_accuracy real, p_recorded_at timestamptz,
  p_battery smallint DEFAULT NULL, p_charging boolean DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_at timestamptz := least(now(), greatest(coalesce(p_recorded_at, now()), now() - interval '1 hour'));
  v_battery smallint := CASE WHEN p_battery BETWEEN 0 AND 100 THEN p_battery END;
  v_charging boolean := CASE WHEN v_battery IS NOT NULL THEN p_charging END;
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

  INSERT INTO public.live_positions (ride_id, user_id, lat, lng, accuracy_m, recorded_at, updated_at, moved_at, moved_lat, moved_lng, battery_pct, charging)
  VALUES (p_ride, uid, p_lat, p_lng, p_accuracy, v_at, now(), v_at, p_lat, p_lng, v_battery, v_charging)
  ON CONFLICT (ride_id, user_id) DO UPDATE
     SET lat = EXCLUDED.lat, lng = EXCLUDED.lng, accuracy_m = EXCLUDED.accuracy_m,
         recorded_at = EXCLUDED.recorded_at, updated_at = now(),
         moved_at = CASE WHEN v_moved THEN EXCLUDED.recorded_at ELSE live_positions.moved_at END,
         moved_lat = CASE WHEN v_moved THEN EXCLUDED.lat ELSE live_positions.moved_lat END,
         moved_lng = CASE WHEN v_moved THEN EXCLUDED.lng ELSE live_positions.moved_lng END,
         battery_pct = EXCLUDED.battery_pct, charging = EXCLUDED.charging
   WHERE live_positions.recorded_at < EXCLUDED.recorded_at
     AND live_positions.updated_at < now() - interval '10 seconds';

  UPDATE public.live_rides SET last_activity_at = now()
   WHERE id = p_ride AND last_activity_at < now() - interval '1 minute';
END;
$$;

REVOKE ALL ON FUNCTION public.update_live_position(uuid, double precision, double precision, real, timestamptz, smallint, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_live_position(uuid, double precision, double precision, real, timestamptz, smallint, boolean) TO authenticated;

/* ─── the watch page, now with battery (otherwise as in 20270109120000) ─── */

CREATE OR REPLACE FUNCTION public.get_live_watch(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.live_watch_links%ROWTYPE;
  v_name text;
  v_ride public.live_rides%ROWTYPE;
  v_has_ride boolean;
  v_arr record;
  v_pos jsonb;
  v_checkins jsonb;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{40}$' THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_link FROM public.live_watch_links WHERE token = p_token AND revoked_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT coalesce(nullif(split_part(trim(full_name), ' ', 1), ''), 'Your rider') INTO v_name
    FROM public.profiles WHERE user_id = v_link.user_id;
  v_name := coalesce(v_name, 'Your rider');

  SELECT r.* INTO v_ride
    FROM public.live_rides r
    JOIN public.live_ride_members m ON m.ride_id = r.id AND m.user_id = v_link.user_id
   WHERE r.status = 'active' AND r.last_activity_at > now() - interval '12 hours'
   ORDER BY r.started_at DESC
   LIMIT 1;
  v_has_ride := FOUND;

  -- The latest arrival in the last 12 hours.
  SELECT a.arrived_at, a.place, a.ride_id, r.title INTO v_arr
    FROM public.live_arrivals a
    JOIN public.live_rides r ON r.id = a.ride_id
   WHERE a.user_id = v_link.user_id AND a.arrived_at > now() - interval '12 hours'
   ORDER BY a.arrived_at DESC
   LIMIT 1;

  -- Arrived, and not on a newer ride since.
  IF v_arr.arrived_at IS NOT NULL AND (NOT v_has_ride OR v_arr.ride_id = v_ride.id) THEN
    RETURN jsonb_build_object(
      'name', v_name,
      'label', v_link.label,
      'riding', false,
      'arrived', jsonb_build_object('at', v_arr.arrived_at, 'place', v_arr.place, 'title', v_arr.title)
    );
  END IF;

  IF NOT v_has_ride THEN
    RETURN jsonb_build_object('name', v_name, 'label', v_link.label, 'riding', false);
  END IF;

  SELECT jsonb_build_object('lat', lat, 'lng', lng, 'recorded_at', recorded_at, 'moved_at', moved_at,
                            'battery', battery_pct, 'charging', charging)
    INTO v_pos
    FROM public.live_positions WHERE ride_id = v_ride.id AND user_id = v_link.user_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object('text', text, 'lat', lat, 'lng', lng, 'at', created_at) ORDER BY created_at DESC), '[]'::jsonb)
    INTO v_checkins
    FROM (SELECT * FROM public.live_checkins
           WHERE ride_id = v_ride.id AND user_id = v_link.user_id
           ORDER BY created_at DESC LIMIT 20) c;

  RETURN jsonb_build_object(
    'name', v_name,
    'label', v_link.label,
    'riding', true,
    'ride', jsonb_build_object(
      'title', v_ride.title,
      'route', v_ride.route,
      'started_at', v_ride.started_at,
      'destination', v_ride.destination ->> 'name',
      'expected_at', v_ride.expected_at
    ),
    'position', v_pos,
    'checkins', v_checkins
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_live_watch(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_live_watch(text) TO anon, authenticated;

COMMIT;
