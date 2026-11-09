-- P7.6b: "Tell home". Family watch links and check-ins, on the P7.6a live-ride engine.
--
-- A rider makes a private watch link for family (e.g. "Mum"). It belongs to
-- the rider, not to one ride: it keeps working for every ride and can be
-- revoked at any time. The watch page (/watch/<token>, no sign-in) shows only:
-- the rider's first name, whether they're on a live ride, the ride's route,
-- their latest position and its age, and the ride's check-ins. Between rides
-- it says they're not on a ride. Nothing else about the rider or their group.
--
-- Check-ins ("Reached Bomdila", "Stopping for the night") belong to a ride
-- and are deleted with it, like positions (P7.6a's privacy rules).
-- A watch link is a secret: anyone holding it can see the above while a ride
-- is on, so riders are told to share it only with people they trust.

/* ─── watch links ─── */

CREATE TABLE public.live_watch_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE CHECK (token ~ '^[0-9a-f]{40}$'),
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE INDEX live_watch_links_user_idx ON public.live_watch_links (user_id) WHERE revoked_at IS NULL;

ALTER TABLE public.live_watch_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.live_watch_links FROM anon, authenticated;
GRANT SELECT ON public.live_watch_links TO authenticated;

CREATE POLICY "Riders see their own watch links" ON public.live_watch_links
  FOR SELECT TO authenticated USING (user_id = auth.uid());

/* ─── check-ins ─── */

CREATE TABLE public.live_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL REFERENCES public.live_rides(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  text text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 120),
  lat double precision CHECK (lat BETWEEN -90 AND 90),
  lng double precision CHECK (lng BETWEEN -180 AND 180),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX live_checkins_ride_idx ON public.live_checkins (ride_id, created_at DESC);

ALTER TABLE public.live_checkins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.live_checkins FROM anon, authenticated;
GRANT SELECT ON public.live_checkins TO authenticated;

CREATE POLICY "Members see the ride's check-ins" ON public.live_checkins
  FOR SELECT TO authenticated USING (public.is_live_ride_member(ride_id));

/* ─── functions ─── */

-- A new watch link. At most 5 live links per rider.
CREATE OR REPLACE FUNCTION public.create_watch_link(p_label text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_token text;
  v_label text := left(trim(coalesce(p_label, '')), 40);
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to share with family' USING ERRCODE = '42501';
  END IF;
  IF v_label = '' THEN
    RAISE EXCEPTION 'Say who the link is for, e.g. "Mum"' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM public.live_watch_links WHERE user_id = uid AND revoked_at IS NULL) >= 5 THEN
    RAISE EXCEPTION 'You can have 5 family links. Stop one first.' USING ERRCODE = '54000';
  END IF;
  -- 40 hex characters (160 random bits from two v4 UUIDs).
  v_token := left(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 40);
  INSERT INTO public.live_watch_links (user_id, token, label) VALUES (uid, v_token, v_label);
  RETURN v_token;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_watch_link(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.live_watch_links SET revoked_at = now()
   WHERE id = p_id AND user_id = auth.uid() AND revoked_at IS NULL;
END;
$$;

-- A check-in on the rider's active ride. 30 a day per rider.
CREATE OR REPLACE FUNCTION public.add_live_checkin(p_ride uuid, p_text text, p_lat double precision DEFAULT NULL, p_lng double precision DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_text text := left(trim(coalesce(p_text, '')), 120);
  v_id uuid;
BEGIN
  IF uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.live_rides r
      JOIN public.live_ride_members m ON m.ride_id = r.id AND m.user_id = uid
     WHERE r.id = p_ride AND r.status = 'active'
  ) THEN
    RAISE EXCEPTION 'You''re not in this live ride' USING ERRCODE = '42501';
  END IF;
  IF v_text = '' THEN
    RAISE EXCEPTION 'Write a short check-in' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM public.live_checkins WHERE user_id = uid AND created_at > now() - interval '1 day') >= 30 THEN
    RAISE EXCEPTION 'You can send 30 check-ins a day' USING ERRCODE = '54000';
  END IF;
  INSERT INTO public.live_checkins (ride_id, user_id, text, lat, lng)
  VALUES (p_ride, uid, v_text,
          CASE WHEN p_lat BETWEEN -90 AND 90 AND p_lng BETWEEN -180 AND 180 THEN p_lat END,
          CASE WHEN p_lat BETWEEN -90 AND 90 AND p_lng BETWEEN -180 AND 180 THEN p_lng END)
  RETURNING id INTO v_id;
  UPDATE public.live_rides SET last_activity_at = now() WHERE id = p_ride;
  RETURN v_id;
END;
$$;

-- The watch page. No sign-in: the token is the key. NULL for an unknown or
-- revoked link. Only this rider's own position and check-ins, never the group's.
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

  SELECT r.* INTO v_ride
    FROM public.live_rides r
    JOIN public.live_ride_members m ON m.ride_id = r.id AND m.user_id = v_link.user_id
   WHERE r.status = 'active' AND r.last_activity_at > now() - interval '12 hours'
   ORDER BY r.started_at DESC
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('name', coalesce(v_name, 'Your rider'), 'label', v_link.label, 'riding', false);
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
    'name', coalesce(v_name, 'Your rider'),
    'label', v_link.label,
    'riding', true,
    'ride', jsonb_build_object('title', v_ride.title, 'route', v_ride.route, 'started_at', v_ride.started_at),
    'position', v_pos,
    'checkins', v_checkins
  );
END;
$$;

/* ─── check-ins go with the ride (P7.6a functions, now also clearing check-ins) ─── */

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
  ), gone_positions AS (
    DELETE FROM public.live_positions WHERE ride_id IN (SELECT id FROM ended)
  )
  DELETE FROM public.live_checkins WHERE ride_id IN (SELECT id FROM ended);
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
  DELETE FROM public.live_checkins WHERE ride_id = p_ride;
END;
$$;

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
END;
$$;

REVOKE ALL ON FUNCTION public.create_watch_link(text), public.revoke_watch_link(uuid),
  public.add_live_checkin(uuid, text, double precision, double precision), public.get_live_watch(text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_watch_link(text), public.revoke_watch_link(uuid),
  public.add_live_checkin(uuid, text, double precision, double precision)
  TO authenticated;
-- The watch page is opened by family without an account.
GRANT EXECUTE ON FUNCTION public.get_live_watch(text) TO anon, authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.live_checkins;
