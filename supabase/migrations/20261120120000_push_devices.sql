-- ============ App push (P11.3) ============
-- push_devices: the Android app's Firebase (FCM) tokens, one row per phone.
--   Written only through register_push_device / unregister_push_device, so a phone
--   that changes hands (sign out, someone else signs in) moves to the new account.
--   lat/lng are rounded to ~1 km and used only for "SOS nearby" (50 km), like
--   push_subscriptions for the website.
-- ride_alert_log: one push per alert per ride (gap, stopped, no signal, regroup),
--   however many phones in the group spot it. Service role only.

CREATE TABLE public.push_devices (
  token text PRIMARY KEY CHECK (char_length(token) BETWEEN 20 AND 4096),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'android' CHECK (platform IN ('android', 'ios')),
  lat double precision CHECK (lat BETWEEN -90 AND 90),
  lng double precision CHECK (lng BETWEEN -180 AND 180),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX push_devices_user_idx ON public.push_devices (user_id);

ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_devices FROM anon, authenticated;

-- Saves this phone's token for the signed-in user. Location is optional; when it's
-- left out, the last known one is kept. At most 5 phones per account (oldest go).
CREATE OR REPLACE FUNCTION public.register_push_device(
  p_token text, p_platform text DEFAULT 'android',
  p_lat double precision DEFAULT NULL, p_lng double precision DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_lat double precision := round(p_lat::numeric, 2)::double precision;
  v_lng double precision := round(p_lng::numeric, 2)::double precision;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in first' USING ERRCODE = '42501';
  END IF;
  IF p_lat IS NULL OR p_lng IS NULL OR p_lat NOT BETWEEN -90 AND 90 OR p_lng NOT BETWEEN -180 AND 180 THEN
    v_lat := NULL;
    v_lng := NULL;
  END IF;

  INSERT INTO public.push_devices (token, user_id, platform, lat, lng)
  VALUES (p_token, uid, coalesce(p_platform, 'android'), v_lat, v_lng)
  ON CONFLICT (token) DO UPDATE
     SET user_id = EXCLUDED.user_id,
         platform = EXCLUDED.platform,
         lat = CASE WHEN push_devices.user_id = EXCLUDED.user_id THEN coalesce(EXCLUDED.lat, push_devices.lat) ELSE EXCLUDED.lat END,
         lng = CASE WHEN push_devices.user_id = EXCLUDED.user_id THEN coalesce(EXCLUDED.lng, push_devices.lng) ELSE EXCLUDED.lng END,
         updated_at = now();

  DELETE FROM public.push_devices
   WHERE user_id = uid
     AND token NOT IN (
       SELECT token FROM public.push_devices WHERE user_id = uid ORDER BY updated_at DESC LIMIT 5
     );
END;
$$;

-- Forgets this phone (on sign-out). Only the account it belongs to can remove it.
CREATE OR REPLACE FUNCTION public.unregister_push_device(p_token text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.push_devices WHERE token = p_token AND user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.register_push_device(text, text, double precision, double precision),
  public.unregister_push_device(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_device(text, text, double precision, double precision),
  public.unregister_push_device(text) TO authenticated;

/* ─── ride alerts: one push per alert ─── */

CREATE TABLE public.ride_alert_log (
  ride_id uuid NOT NULL REFERENCES public.live_rides(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('gap', 'stopped', 'no_signal', 'regroup')),
  -- The rider it's about (a user id), or the regroup stop's index.
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 64),
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ride_id, kind, subject)
);

ALTER TABLE public.ride_alert_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ride_alert_log FROM anon, authenticated;

-- True when this alert may go out now (none sent within the cooldown), and records it.
-- Atomic, so two phones spotting the same gap at once send one push.
CREATE OR REPLACE FUNCTION public.claim_ride_alert(p_ride uuid, p_kind text, p_subject text, p_cooldown interval)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH claimed AS (
    INSERT INTO public.ride_alert_log (ride_id, kind, subject, sent_at)
    VALUES (p_ride, p_kind, p_subject, now())
    ON CONFLICT (ride_id, kind, subject) DO UPDATE
       SET sent_at = now()
     WHERE ride_alert_log.sent_at < now() - p_cooldown
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM claimed);
$$;

REVOKE ALL ON FUNCTION public.claim_ride_alert(uuid, text, text, interval) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ride_alert(uuid, text, text, interval) TO service_role;
