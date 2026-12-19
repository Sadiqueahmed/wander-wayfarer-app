-- ============ N3: rich pushes ============
-- push_devices.rich: this phone's app builds its own notifications
-- (RidgeloomMessagingService: the sender's photo, a big picture, a group summary),
-- so send-notification-push sends it data-only messages. Older builds don't say
-- so and keep getting plain pushes, which Android shows by itself.
--
-- Order-independent: the app retries without p_rich while this isn't applied,
-- and _shared/fcm.ts reads `token` alone when the column isn't there.

ALTER TABLE public.push_devices ADD COLUMN IF NOT EXISTS rich boolean NOT NULL DEFAULT false;

DROP FUNCTION IF EXISTS public.register_push_device(text, text, double precision, double precision);

-- Saves this phone's token for the signed-in user. Location is optional; when it's
-- left out, the last known one is kept. At most 5 phones per account (oldest go).
-- Every start of the app calls this, so `rich` follows the build that's installed.
CREATE OR REPLACE FUNCTION public.register_push_device(
  p_token text, p_platform text DEFAULT 'android',
  p_lat double precision DEFAULT NULL, p_lng double precision DEFAULT NULL,
  p_rich boolean DEFAULT false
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

  INSERT INTO public.push_devices (token, user_id, platform, lat, lng, rich)
  VALUES (p_token, uid, coalesce(p_platform, 'android'), v_lat, v_lng, coalesce(p_rich, false))
  ON CONFLICT (token) DO UPDATE
     SET user_id = EXCLUDED.user_id,
         platform = EXCLUDED.platform,
         rich = EXCLUDED.rich,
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

REVOKE ALL ON FUNCTION public.register_push_device(text, text, double precision, double precision, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_device(text, text, double precision, double precision, boolean) TO authenticated;
