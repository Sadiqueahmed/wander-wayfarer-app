-- RR1 Minimum app version and kill switches.
--
--   - app_config: one row (id = 1) that anyone can read and only the owner
--     changes (service role / SQL editor). The app reads it when it opens.
--   - min_android_build: the lowest Android versionCode that still works with
--     the server. An older build gets an "Update Ridgeloom" screen (never over
--     Ride Mode, SOS or road help). 0 = no minimum.
--   - update_note: an optional line on that screen ("Group rides changed").
--   - flags: features the owner can pause without a release, e.g.
--     {"community": false}. A missing key means on. Known keys: community,
--     messages, convoys, stays, cafes, stories, live_sharing. SOS has none.
--
-- To pause a feature:   UPDATE public.app_config SET flags = flags || '{"cafes": false}' WHERE id = 1;
-- To turn it back on:   UPDATE public.app_config SET flags = flags - 'cafes' WHERE id = 1;
-- To force an update:   UPDATE public.app_config SET min_android_build = 2 WHERE id = 1;

BEGIN;

CREATE TABLE IF NOT EXISTS public.app_config (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  min_android_build integer NOT NULL DEFAULT 0 CHECK (min_android_build >= 0),
  update_note text CHECK (update_note IS NULL OR char_length(update_note) <= 200),
  flags jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(flags) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_config FROM anon, authenticated;
GRANT SELECT ON public.app_config TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone reads the app config" ON public.app_config;
CREATE POLICY "Anyone reads the app config" ON public.app_config
  FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.app_config_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS app_config_touch ON public.app_config;
CREATE TRIGGER app_config_touch
  BEFORE UPDATE ON public.app_config
  FOR EACH ROW EXECUTE FUNCTION public.app_config_touch();

COMMIT;
