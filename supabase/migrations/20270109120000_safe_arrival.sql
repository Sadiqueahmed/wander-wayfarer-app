-- R1.57c Safe arrival: "I've arrived safe" tells family and the group.
--
-- Before: ending a ride deleted the rider's positions and check-ins at once,
-- so the family watch page just went back to "isn't on a live ride right now".
-- Family couldn't tell "arrived" from "phone died". Nothing used the ride's
-- "arrive by" time (R1.57a).
--
-- Now:
--   - live_arrivals: one small row per rider per ride (the place name, if any,
--     and the time). No coordinates. Kept 24 hours, then deleted by a cron job,
--     so the watch page can say "Arrived safe at Shillong, 6:42 pm" after the
--     ride's positions are gone.
--   - arrive_safe(ride, place): records it, then
--       a rider who isn't the leader leaves the ride (as Leave did);
--       the leader stays in while others are still riding (they see the group
--       come in), and the ride ends by itself once everyone has arrived or left.
--   - get_live_watch also returns the arrival, and the ride's destination
--     name and "arrive by" time, so the page can say "arrived" or "expected by".
--
-- Needs 20270108120000 (live_rides.destination, expected_at) first.
-- Additive: a new table and function; get_live_watch only gains fields, so
-- older builds keep working. Safe to apply any time after 20270108120000.

BEGIN;

/* ─── arrivals ─── */

CREATE TABLE IF NOT EXISTS public.live_arrivals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL REFERENCES public.live_rides(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  place text CHECK (place IS NULL OR char_length(place) BETWEEN 1 AND 80),
  arrived_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ride_id, user_id)
);

CREATE INDEX IF NOT EXISTS live_arrivals_user_idx ON public.live_arrivals (user_id, arrived_at DESC);

ALTER TABLE public.live_arrivals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.live_arrivals FROM anon, authenticated;
GRANT SELECT ON public.live_arrivals TO authenticated;

-- The ride's riders see who's in; a rider who has left still sees their own.
DROP POLICY IF EXISTS "Riders see the ride's arrivals" ON public.live_arrivals;
CREATE POLICY "Riders see the ride's arrivals" ON public.live_arrivals
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_live_ride_member(ride_id));

/* ─── ending a ride, without the owner check (internal) ─── */

CREATE OR REPLACE FUNCTION public.finish_live_ride(p_ride uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.live_rides SET status = 'ended', ended_at = now()
   WHERE id = p_ride AND status = 'active';
  DELETE FROM public.live_positions WHERE ride_id = p_ride;
  DELETE FROM public.live_checkins WHERE ride_id = p_ride;
END;
$$;

REVOKE ALL ON FUNCTION public.finish_live_ride(uuid) FROM PUBLIC, anon, authenticated;

/* ─── I've arrived safe ─── */

CREATE OR REPLACE FUNCTION public.arrive_safe(p_ride uuid, p_place text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_owner uuid;
  v_place text := nullif(left(trim(coalesce(p_place, '')), 80), '');
  v_at timestamptz;
  v_ended boolean := false;
BEGIN
  SELECT r.owner_id INTO v_owner
    FROM public.live_rides r
    JOIN public.live_ride_members m ON m.ride_id = r.id AND m.user_id = uid
   WHERE r.id = p_ride AND r.status = 'active';
  IF uid IS NULL OR NOT FOUND THEN
    RAISE EXCEPTION 'You''re not in this live ride' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.live_arrivals (ride_id, user_id, place)
  VALUES (p_ride, uid, v_place)
  ON CONFLICT (ride_id, user_id) DO UPDATE
    SET arrived_at = now(), place = coalesce(EXCLUDED.place, public.live_arrivals.place)
  RETURNING arrived_at INTO v_at;

  UPDATE public.live_rides SET last_activity_at = now() WHERE id = p_ride;

  -- A rider leaves, as Leave did (their position and check-ins go).
  IF v_owner <> uid THEN
    DELETE FROM public.live_positions WHERE ride_id = p_ride AND user_id = uid;
    DELETE FROM public.live_checkins WHERE ride_id = p_ride AND user_id = uid;
    DELETE FROM public.live_ride_members WHERE ride_id = p_ride AND user_id = uid;
    UPDATE public.live_rides SET sweep_user_id = NULL WHERE id = p_ride AND sweep_user_id = uid;
  END IF;

  -- Everyone still in has arrived (or the leader is alone): the ride is over.
  IF NOT EXISTS (
    SELECT 1 FROM public.live_ride_members m
     WHERE m.ride_id = p_ride
       AND NOT EXISTS (SELECT 1 FROM public.live_arrivals a WHERE a.ride_id = p_ride AND a.user_id = m.user_id)
  ) THEN
    PERFORM public.finish_live_ride(p_ride);
    v_ended := true;
  END IF;

  RETURN jsonb_build_object('arrived_at', v_at, 'ended', v_ended);
END;
$$;

REVOKE ALL ON FUNCTION public.arrive_safe(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arrive_safe(uuid, text) TO authenticated;

-- A rider who leaves without "arrived" can be the last one the leader waited for.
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
  DELETE FROM public.live_checkins WHERE ride_id = p_ride AND user_id = uid;
  DELETE FROM public.live_ride_members WHERE ride_id = p_ride AND user_id = uid;
  UPDATE public.live_rides SET sweep_user_id = NULL WHERE id = p_ride AND sweep_user_id = uid;
  -- Only riders who have arrived are left: the ride is over.
  IF EXISTS (SELECT 1 FROM public.live_rides WHERE id = p_ride AND status = 'active')
     AND EXISTS (SELECT 1 FROM public.live_ride_members WHERE ride_id = p_ride)
     AND NOT EXISTS (
       SELECT 1 FROM public.live_ride_members m
        WHERE m.ride_id = p_ride
          AND NOT EXISTS (SELECT 1 FROM public.live_arrivals a WHERE a.ride_id = p_ride AND a.user_id = m.user_id)
     ) THEN
    PERFORM public.finish_live_ride(p_ride);
  END IF;
END;
$$;

/* ─── the watch page ─── */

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

  SELECT jsonb_build_object('lat', lat, 'lng', lng, 'recorded_at', recorded_at, 'moved_at', moved_at)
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

/* ─── arrivals go after a day ─── */

CREATE OR REPLACE FUNCTION public.live_arrivals_cleanup()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.live_arrivals WHERE arrived_at < now() - interval '24 hours';
$$;

REVOKE ALL ON FUNCTION public.live_arrivals_cleanup() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule('live-arrivals-cleanup', '7 * * * *', 'SELECT public.live_arrivals_cleanup()');


COMMIT;
